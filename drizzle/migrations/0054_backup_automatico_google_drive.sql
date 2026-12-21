ALTER TABLE public.backup_registros
  ADD COLUMN IF NOT EXISTS automatico boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS escopo text,
  ADD COLUMN IF NOT EXISTS disparo text,
  ADD COLUMN IF NOT EXISTS tamanho_bytes bigint,
  ADD COLUMN IF NOT EXISTS tabelas integer,
  ADD COLUMN IF NOT EXISTS linhas bigint,
  ADD COLUMN IF NOT EXISTS arquivos integer,
  ADD COLUMN IF NOT EXISTS drive_arquivo_id text,
  ADD COLUMN IF NOT EXISTS drive_pasta_url text,
  ADD COLUMN IF NOT EXISTS drive_removido_em timestamptz,
  ADD COLUMN IF NOT EXISTS iniciado_em timestamptz,
  ADD COLUMN IF NOT EXISTS concluido_em timestamptz,
  ADD COLUMN IF NOT EXISTS erro text;

ALTER TABLE public.backup_registros ALTER COLUMN responsavel_id DROP NOT NULL;

ALTER TABLE public.backup_registros
  ADD CONSTRAINT backup_registros_escopo_chk CHECK (escopo IS NULL OR escopo IN ('banco','storage')),
  ADD CONSTRAINT backup_registros_disparo_chk CHECK (disparo IS NULL OR disparo IN ('cron','manual'));

CREATE INDEX IF NOT EXISTS backup_registros_automatico_idx
  ON public.backup_registros (escopo, created_at DESC) WHERE automatico;

GRANT ALL ON public.backup_registros TO service_role;

CREATE TABLE public.backup_drive_pastas (
  caminho text PRIMARY KEY,
  drive_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.backup_drive_pastas TO service_role;
ALTER TABLE public.backup_drive_pastas ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.backup_drive_pastas IS 'Controle interno do backup: pastas criadas no Google Drive. Acesso só pelo servidor.';

CREATE TABLE public.backup_storage_arquivos (
  bucket text NOT NULL,
  caminho text NOT NULL,
  versao text,
  tamanho bigint,
  drive_arquivo_id text,
  copiado_em timestamptz,
  tentativas integer NOT NULL DEFAULT 0,
  erro text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket, caminho)
);
GRANT ALL ON public.backup_storage_arquivos TO service_role;
ALTER TABLE public.backup_storage_arquivos ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.backup_storage_arquivos IS 'Controle incremental do backup de arquivos: o que já foi copiado para o Google Drive. Acesso só pelo servidor.';

CREATE OR REPLACE FUNCTION public._backup_csv_campo(v text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN v IS NULL THEN ''
    WHEN v = '' OR v ~ '[",\r\n]' THEN '"' || replace(v, '"', '""') || '"'
    ELSE v END;
$$;

CREATE OR REPLACE FUNCTION public.backup_tabelas_listar()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; v_n bigint; v_out jsonb := '[]'::jsonb;
BEGIN
  FOR r IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND NOT c.relispartition
    ORDER BY c.relname
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I', r.relname) INTO v_n;
    v_out := v_out || jsonb_build_object('tabela', r.relname, 'linhas', v_n);
  END LOOP;
  RETURN v_out;
END; $$;

CREATE OR REPLACE FUNCTION public.backup_tabelas_exportar(p_tabelas text[], p_offset integer DEFAULT 0, p_limite integer DEFAULT 5000)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tab text; v_rel oid; v_cols text; v_head text; v_ord text; v_csv text; v_n integer;
  v_out jsonb := '[]'::jsonb;
  v_off integer := greatest(coalesce(p_offset, 0), 0);
  v_lim integer := least(greatest(coalesce(p_limite, 5000), 1), 20000);
BEGIN
  FOREACH v_tab IN ARRAY coalesce(p_tabelas, ARRAY[]::text[]) LOOP
    SELECT c.oid INTO v_rel FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND NOT c.relispartition AND c.relname = v_tab;
    IF v_rel IS NULL THEN RAISE EXCEPTION 'TABELA_INVALIDA: %', v_tab; END IF;

    SELECT string_agg(format('public._backup_csv_campo(t.%I::text)', a.attname), ' || '','' || ' ORDER BY a.attnum),
           string_agg(public._backup_csv_campo(a.attname::text), ',' ORDER BY a.attnum)
      INTO v_cols, v_head
    FROM pg_attribute a WHERE a.attrelid = v_rel AND a.attnum > 0 AND NOT a.attisdropped;

    SELECT string_agg(format('t.%I', a.attname), ', ' ORDER BY k.ord) INTO v_ord
    FROM pg_index i
    CROSS JOIN LATERAL unnest(i.indkey::int2[]) WITH ORDINALITY AS k(attnum, ord)
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
    WHERE i.indrelid = v_rel AND i.indisprimary;
    v_ord := coalesce(v_ord, 't.ctid');

    EXECUTE format(
      'SELECT count(*)::int, coalesce(string_agg(x.l, E''\n'' ORDER BY x.o), '''') FROM ('
      || 'SELECT %s AS l, row_number() OVER (ORDER BY %s) AS o FROM public.%I t ORDER BY %s OFFSET %s LIMIT %s) x',
      v_cols, v_ord, v_tab, v_ord, v_off, v_lim) INTO v_n, v_csv;

    v_out := v_out || jsonb_build_object('tabela', v_tab, 'cabecalho', v_head, 'linhas', v_n, 'csv', v_csv);
  END LOOP;
  RETURN v_out;
END; $$;

CREATE OR REPLACE FUNCTION public.backup_storage_pendentes(p_limite integer DEFAULT 10)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH pend AS (
    SELECT o.bucket_id AS bucket, o.name AS caminho,
           coalesce(o.metadata->>'eTag', o.updated_at::text) AS versao,
           nullif(o.metadata->>'size','')::bigint AS tamanho,
           o.metadata->>'mimetype' AS mimetype,
           c.drive_arquivo_id, coalesce(c.tentativas, 0) AS tentativas, o.created_at
    FROM storage.objects o
    LEFT JOIN public.backup_storage_arquivos c ON c.bucket = o.bucket_id AND c.caminho = o.name
    WHERE o.bucket_id IN ('producao','financeiro-comprovantes','comissao-entrega-comprovantes','coletas')
      AND (c.caminho IS NULL OR c.versao IS DISTINCT FROM coalesce(o.metadata->>'eTag', o.updated_at::text))
  )
  SELECT jsonb_build_object(
    'pendentes', (SELECT count(*) FROM pend),
    'arquivos', coalesce((SELECT jsonb_agg(to_jsonb(p) - 'created_at') FROM (
        SELECT * FROM pend ORDER BY tentativas, created_at, bucket, caminho
        LIMIT least(greatest(coalesce(p_limite, 10), 1), 50)) p), '[]'::jsonb));
$$;

CREATE OR REPLACE FUNCTION public.backup_execucao_registrar(p jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
  v_data date := coalesce((p->>'data')::date, (now() AT TIME ZONE 'America/Manaus')::date);
  v_escopo text := p->>'escopo';
  v_status text := coalesce(p->>'status', 'concluido');
  v_resp uuid := nullif(p->>'responsavel_id','')::uuid;
BEGIN
  IF v_escopo NOT IN ('banco','storage') THEN RAISE EXCEPTION 'ESCOPO_INVALIDO'; END IF;
  IF v_status NOT IN ('concluido','parcial','falhou') THEN RAISE EXCEPTION 'STATUS_INVALIDO'; END IF;

  IF v_escopo = 'storage' THEN
    SELECT id INTO v_id FROM public.backup_registros
    WHERE automatico AND escopo = 'storage' AND data_backup = v_data
    ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  END IF;

  IF v_id IS NOT NULL THEN
    UPDATE public.backup_registros b SET
      arquivos = coalesce(b.arquivos, 0) + coalesce((p->>'arquivos')::int, 0),
      tamanho_bytes = coalesce(b.tamanho_bytes, 0) + coalesce((p->>'tamanho_bytes')::bigint, 0),
      status = CASE WHEN b.status = v_status THEN b.status ELSE 'parcial' END,
      erro = coalesce(nullif(p->>'erro',''), b.erro),
      drive_pasta_url = coalesce(nullif(p->>'drive_pasta_url',''), b.drive_pasta_url),
      concluido_em = now()
    WHERE b.id = v_id;
    UPDATE public.backup_registros b SET observacao =
      format('%s arquivo(s) copiado(s), %s', coalesce(b.arquivos,0), pg_size_pretty(coalesce(b.tamanho_bytes,0)))
      || CASE WHEN b.erro IS NOT NULL THEN ' · ' || left(b.erro, 300) ELSE '' END
    WHERE b.id = v_id;
  ELSE
    INSERT INTO public.backup_registros (
      data_backup, tipo, local_armazenamento, status, observacao, responsavel_id,
      automatico, escopo, disparo, tamanho_bytes, tabelas, linhas, arquivos,
      drive_arquivo_id, drive_pasta_url, iniciado_em, concluido_em, erro)
    VALUES (
      v_data, 'automatico', 'Google Drive', v_status, nullif(p->>'observacao',''), v_resp,
      true, v_escopo, coalesce(p->>'disparo','cron'),
      (p->>'tamanho_bytes')::bigint, (p->>'tabelas')::int, (p->>'linhas')::bigint, (p->>'arquivos')::int,
      nullif(p->>'drive_arquivo_id',''), nullif(p->>'drive_pasta_url',''),
      coalesce((p->>'iniciado_em')::timestamptz, now()), now(), nullif(p->>'erro',''))
    RETURNING id INTO v_id;
  END IF;

  INSERT INTO public.audit_logs (user_id, module_key, action, new_value)
  VALUES (v_resp, 'admin_backup',
          CASE WHEN v_status = 'falhou' THEN 'backup_automatico_falhou' ELSE 'backup_automatico' END,
          p || jsonb_build_object('registro_id', v_id));
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.backup_automatico_status()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_ult public.backup_registros; v_ok timestamptz; v_motivo text; v_pend bigint;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'administrador')
       OR public.has_permission(v_uid, 'admin_backup', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;
  SELECT * INTO v_ult FROM public.backup_registros
   WHERE automatico AND escopo = 'banco' ORDER BY created_at DESC LIMIT 1;
  SELECT max(concluido_em) INTO v_ok FROM public.backup_registros
   WHERE automatico AND escopo = 'banco' AND status = 'concluido';
  v_motivo := CASE
    WHEN v_ult.id IS NULL THEN 'nunca_rodou'
    WHEN v_ult.status = 'falhou' THEN 'falhou'
    WHEN v_ok IS NULL OR v_ok < now() - interval '26 hours' THEN 'atrasado'
    ELSE NULL END;
  v_pend := (public.backup_storage_pendentes(1)->>'pendentes')::bigint;
  RETURN jsonb_build_object(
    'ok', true, 'alerta', v_motivo IS NOT NULL, 'motivo', v_motivo,
    'ultimo_sucesso', v_ok, 'ultima_execucao', v_ult.created_at, 'ultimo_status', v_ult.status,
    'ultimo_erro', v_ult.erro, 'pasta_url', v_ult.drive_pasta_url,
    'arquivos_pendentes', v_pend,
    'arquivos_ultima_copia', (SELECT max(copiado_em) FROM public.backup_storage_arquivos));
END; $$;

REVOKE ALL ON FUNCTION public._backup_csv_campo(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backup_tabelas_listar() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backup_tabelas_exportar(text[], integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backup_storage_pendentes(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backup_execucao_registrar(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backup_automatico_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backup_tabelas_listar() TO service_role;
GRANT EXECUTE ON FUNCTION public.backup_tabelas_exportar(text[], integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.backup_storage_pendentes(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.backup_execucao_registrar(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.backup_automatico_status() TO authenticated;