CREATE TABLE public.contas_bancarias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('banco','carteira','especie')),
  banco text, agencia text, numero_conta text,
  saldo_inicial numeric(12,2), data_saldo_inicial date,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.contas_bancarias TO authenticated;
GRANT ALL ON public.contas_bancarias TO service_role;
ALTER TABLE public.contas_bancarias ENABLE ROW LEVEL SECURITY;
CREATE POLICY contas_bancarias_select ON public.contas_bancarias FOR SELECT TO authenticated
  USING (public.has_permission((select auth.uid()),'financeiro','visualizar'));

ALTER TABLE public.formas_pagamento ADD COLUMN conta_bancaria_id uuid REFERENCES public.contas_bancarias(id);
CREATE INDEX formas_pagamento_conta_idx ON public.formas_pagamento(conta_bancaria_id);

CREATE TABLE public.recebimentos_conferencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  caixa_pagamento_id uuid NOT NULL UNIQUE REFERENCES public.caixa_pagamentos(id),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','conferido','divergente')),
  valor_liquido_real numeric(12,2),
  data_credito date,
  motivo text,
  conta_bancaria_id uuid REFERENCES public.contas_bancarias(id),
  conferido_por uuid,
  conferido_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX recebimentos_conferencias_conta_idx ON public.recebimentos_conferencias(conta_bancaria_id);
GRANT SELECT ON public.recebimentos_conferencias TO authenticated;
GRANT ALL ON public.recebimentos_conferencias TO service_role;
ALTER TABLE public.recebimentos_conferencias ENABLE ROW LEVEL SECURITY;
CREATE POLICY recebimentos_conferencias_select ON public.recebimentos_conferencias FOR SELECT TO authenticated
  USING (public.has_permission((select auth.uid()),'financeiro','visualizar'));

ALTER TABLE public.despesas ADD COLUMN os_numero text, ADD COLUMN custo_os_id uuid REFERENCES public.custos_os(id), ADD COLUMN conta_bancaria_id uuid REFERENCES public.contas_bancarias(id);
CREATE INDEX despesas_custo_os_idx ON public.despesas(custo_os_id);
CREATE INDEX despesas_conta_idx ON public.despesas(conta_bancaria_id);

INSERT INTO public.contas_bancarias (nome, tipo, banco) VALUES
 ('Sicredi','banco','Sicredi'),('Mercado Pago','carteira','Mercado Pago'),('Dinheiro em espécie','especie',NULL);
UPDATE public.formas_pagamento SET conta_bancaria_id=(SELECT id FROM public.contas_bancarias WHERE nome='Sicredi') WHERE nome IN ('PIX','Sicredi · Chave PIX','Sicredi·Chave PIX');
UPDATE public.formas_pagamento SET conta_bancaria_id=(SELECT id FROM public.contas_bancarias WHERE nome='Mercado Pago') WHERE nome IN ('Saldo Mercado Pago','Mercado Pago · Point','Mercado Pago · Link');
UPDATE public.formas_pagamento SET conta_bancaria_id=(SELECT id FROM public.contas_bancarias WHERE nome='Dinheiro em espécie') WHERE nome='Dinheiro';

-- Conta de destino de um pagamento: forma vinculada; para PIX via Sicredi/Mercado Pago, o adquirente decide
CREATE OR REPLACE FUNCTION public.fin_conta_do_pagamento(p_forma uuid, p_adquirente text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT CASE
    WHEN p_adquirente ILIKE '%mercado%' THEN (SELECT id FROM contas_bancarias WHERE nome='Mercado Pago')
    WHEN p_adquirente ILIKE '%sicredi%' THEN (SELECT id FROM contas_bancarias WHERE nome='Sicredi')
    ELSE (SELECT conta_bancaria_id FROM formas_pagamento WHERE id=p_forma) END
$$;
REVOKE EXECUTE ON FUNCTION public.fin_conta_do_pagamento(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fin_conta_do_pagamento(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fin_conta_bancaria_salvar(p_id uuid, p_nome text, p_tipo text, p_banco text, p_agencia text, p_numero text, p_saldo_inicial numeric, p_data_saldo date, p_ativo boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid := auth.uid(); v_old jsonb; v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT has_permission(v_uid,'financeiro','editar') THEN
    RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para editar contas bancárias.'); END IF;
  IF nullif(btrim(coalesce(p_nome,'')),'') IS NULL OR p_tipo NOT IN ('banco','carteira','especie') THEN
    RETURN jsonb_build_object('ok',false,'message','Informe nome e tipo da conta.'); END IF;
  IF (p_saldo_inicial IS NULL) <> (p_data_saldo IS NULL) THEN
    RETURN jsonb_build_object('ok',false,'message','Saldo inicial exige data de corte (e vice-versa).'); END IF;
  IF p_id IS NULL THEN
    INSERT INTO contas_bancarias(nome,tipo,banco,agencia,numero_conta,saldo_inicial,data_saldo_inicial,ativo,updated_by)
    VALUES (btrim(p_nome),p_tipo,p_banco,p_agencia,p_numero,round(p_saldo_inicial,2),p_data_saldo,coalesce(p_ativo,true),v_uid) RETURNING id INTO v_id;
  ELSE
    SELECT to_jsonb(c) INTO v_old FROM contas_bancarias c WHERE id=p_id;
    UPDATE contas_bancarias SET nome=btrim(p_nome),tipo=p_tipo,banco=p_banco,agencia=p_agencia,numero_conta=p_numero,
      saldo_inicial=round(p_saldo_inicial,2),data_saldo_inicial=p_data_saldo,ativo=coalesce(p_ativo,true),updated_at=now(),updated_by=v_uid
    WHERE id=p_id RETURNING id INTO v_id;
  END IF;
  PERFORM registrar_auditoria('financeiro','conta_bancaria_salvar',v_old,(SELECT to_jsonb(c) FROM contas_bancarias c WHERE id=v_id));
  RETURN jsonb_build_object('ok',true,'id',v_id);
END $$;

CREATE OR REPLACE FUNCTION public.fin_forma_vincular_conta(p_forma uuid, p_conta uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid := auth.uid(); v_old uuid;
BEGIN
  IF v_uid IS NULL OR NOT has_permission(v_uid,'financeiro','editar') THEN
    RETURN jsonb_build_object('ok',false,'message','Você não tem permissão.'); END IF;
  SELECT conta_bancaria_id INTO v_old FROM formas_pagamento WHERE id=p_forma;
  UPDATE formas_pagamento SET conta_bancaria_id=p_conta WHERE id=p_forma;
  PERFORM registrar_auditoria('financeiro','forma_vincular_conta',jsonb_build_object('forma',p_forma,'conta',v_old),jsonb_build_object('forma',p_forma,'conta',p_conta));
  RETURN jsonb_build_object('ok',true);
END $$;

CREATE OR REPLACE FUNCTION public.fin_conferencias_listar(p_inicio date, p_fim date, p_conta uuid DEFAULT NULL, p_status text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT has_permission(auth.uid(),'financeiro','visualizar') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY x.data, x.os) FROM (
    SELECT p.id pagamento_id, l.id lancamento_id, l.data_lancamento data, l.os, l.cliente, f.nome forma, p.adquirente, p.parcelas,
      p.valor bruto, p.taxa_valor taxa_prevista, p.taxa_percentual, p.valor_liquido liquido_previsto,
      (l.data_lancamento + coalesce(f.prazo_liquidacao_dias,0)) data_prevista_credito,
      coalesce(c.conta_bancaria_id, fin_conta_do_pagamento(p.forma_pagamento_id,p.adquirente)) conta_id,
      cb.nome conta, coalesce(c.status,'pendente') status, c.valor_liquido_real, c.data_credito, c.motivo,
      CASE WHEN c.valor_liquido_real IS NOT NULL THEN c.valor_liquido_real - p.valor_liquido END diferenca,
      c.conferido_em, pr.full_name conferido_por, f.eh_dinheiro,
      EXISTS (SELECT 1 FROM caixa_fechamentos fe WHERE fe.data_referencia=l.data_lancamento AND fe.status='fechado') dia_fechado
    FROM caixa_pagamentos p
    JOIN caixa_lancamentos l ON l.id=p.lancamento_id AND l.status='ativo' AND l.liquida_conta_receber_id IS NULL
    LEFT JOIN formas_pagamento f ON f.id=p.forma_pagamento_id
    LEFT JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id
    LEFT JOIN contas_bancarias cb ON cb.id=coalesce(c.conta_bancaria_id, fin_conta_do_pagamento(p.forma_pagamento_id,p.adquirente))
    LEFT JOIN profiles pr ON pr.id=c.conferido_por
    WHERE l.data_lancamento BETWEEN p_inicio AND p_fim
  ) x WHERE (p_conta IS NULL OR x.conta_id=p_conta) AND (p_status IS NULL OR x.status=p_status)), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION public.fin_conferir(p_ids uuid[], p_status text, p_valor_liquido numeric DEFAULT NULL, p_data_credito date DEFAULT NULL, p_motivo text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid := auth.uid(); v_id uuid; v_old jsonb; v_pag record; v_n int := 0;
BEGIN
  IF v_uid IS NULL OR NOT has_permission(v_uid,'financeiro','editar') THEN
    RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para conferir recebimentos.'); END IF;
  IF p_status NOT IN ('pendente','conferido','divergente') OR coalesce(array_length(p_ids,1),0)=0 THEN
    RETURN jsonb_build_object('ok',false,'message','Selecione recebimentos e uma situação válida.'); END IF;
  IF p_status='divergente' AND nullif(btrim(coalesce(p_motivo,'')),'') IS NULL THEN
    RETURN jsonb_build_object('ok',false,'message','Informe o motivo da divergência.'); END IF;
  IF p_valor_liquido IS NOT NULL AND array_length(p_ids,1)>1 THEN
    RETURN jsonb_build_object('ok',false,'message','Valor creditado informado só vale para um recebimento por vez.'); END IF;
  IF p_valor_liquido IS NOT NULL AND p_valor_liquido < 0 THEN
    RETURN jsonb_build_object('ok',false,'message','Valor creditado inválido.'); END IF;
  FOREACH v_id IN ARRAY p_ids LOOP
    SELECT p.*, l.data_lancamento, l.status lstatus INTO v_pag FROM caixa_pagamentos p JOIN caixa_lancamentos l ON l.id=p.lancamento_id WHERE p.id=v_id;
    IF NOT FOUND OR v_pag.lstatus<>'ativo' THEN CONTINUE; END IF;
    SELECT to_jsonb(c) INTO v_old FROM recebimentos_conferencias c WHERE caixa_pagamento_id=v_id;
    INSERT INTO recebimentos_conferencias(caixa_pagamento_id,status,valor_liquido_real,data_credito,motivo,conta_bancaria_id,conferido_por,conferido_em)
    VALUES (v_id,p_status,
      CASE WHEN p_status='pendente' THEN NULL ELSE round(coalesce(p_valor_liquido, CASE WHEN p_status='conferido' THEN v_pag.valor_liquido END),2) END,
      CASE WHEN p_status='pendente' THEN NULL ELSE coalesce(p_data_credito,(now() AT TIME ZONE 'America/Manaus')::date) END,
      nullif(btrim(coalesce(p_motivo,'')),''), fin_conta_do_pagamento(v_pag.forma_pagamento_id,v_pag.adquirente), v_uid, now())
    ON CONFLICT (caixa_pagamento_id) DO UPDATE SET status=EXCLUDED.status, valor_liquido_real=EXCLUDED.valor_liquido_real,
      data_credito=EXCLUDED.data_credito, motivo=EXCLUDED.motivo, conta_bancaria_id=EXCLUDED.conta_bancaria_id, conferido_por=v_uid, conferido_em=now();
    PERFORM registrar_auditoria('financeiro','conferir_recebimento',v_old,(SELECT to_jsonb(c) FROM recebimentos_conferencias c WHERE caixa_pagamento_id=v_id));
    v_n := v_n+1;
  END LOOP;
  RETURN jsonb_build_object('ok',true,'total',v_n);
END $$;

CREATE OR REPLACE FUNCTION public.fin_conferencia_indicadores(p_inicio date, p_fim date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v jsonb; v_ad jsonb;
BEGIN
  IF NOT has_permission(auth.uid(),'financeiro','visualizar') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  WITH b AS (SELECT p.*, coalesce(c.status,'pendente') st, c.valor_liquido_real FROM caixa_pagamentos p
    JOIN caixa_lancamentos l ON l.id=p.lancamento_id AND l.status='ativo' AND l.liquida_conta_receber_id IS NULL
    LEFT JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id WHERE l.data_lancamento BETWEEN p_inicio AND p_fim)
  SELECT jsonb_build_object('total',count(*),'conferidos',count(*) FILTER (WHERE st='conferido'),
    'valor_total',coalesce(sum(valor),0),'valor_conferido',coalesce(sum(valor) FILTER (WHERE st='conferido'),0),
    'valor_pendente',coalesce(sum(valor) FILTER (WHERE st='pendente'),0),
    'divergencias',count(*) FILTER (WHERE st='divergente'),'valor_divergente',coalesce(sum(valor) FILTER (WHERE st='divergente'),0)) INTO v FROM b;
  SELECT coalesce(jsonb_agg(a),'[]') INTO v_ad FROM (
    SELECT coalesce(p.adquirente,f.nome) adquirente, sum(p.valor) bruto,
      round(100*sum(p.taxa_valor)/nullif(sum(p.valor),0),2) taxa_prevista_pct,
      round(100*sum(p.valor - c.valor_liquido_real)/nullif(sum(p.valor),0),2) taxa_real_pct
    FROM caixa_pagamentos p JOIN caixa_lancamentos l ON l.id=p.lancamento_id AND l.status='ativo' AND l.liquida_conta_receber_id IS NULL
    LEFT JOIN formas_pagamento f ON f.id=p.forma_pagamento_id
    JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id AND c.status='conferido'
    WHERE l.data_lancamento BETWEEN p_inicio AND p_fim AND NOT coalesce(f.eh_dinheiro,false)
    GROUP BY 1 ORDER BY 2 DESC) a;
  RETURN v || jsonb_build_object('por_adquirente',v_ad);
END $$;

CREATE OR REPLACE FUNCTION public.fin_conferencia_especie(p_inicio date, p_fim date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT has_permission(auth.uid(),'financeiro','visualizar') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('data',f.data_referencia,'status',f.status,'saldo_inicial',f.saldo_inicial,
    'entradas_dinheiro',f.entradas_dinheiro,'suprimentos',f.suprimentos,'sangrias',f.sangrias,'esperado',f.dinheiro_esperado,
    'informado',f.dinheiro_informado,'diferenca',f.diferenca,'motivo_diferenca',f.motivo_diferenca) ORDER BY f.data_referencia DESC)
    FROM caixa_fechamentos f WHERE f.data_referencia BETWEEN p_inicio AND p_fim),'[]'::jsonb);
END $$;

-- Trava: dia fechado + pagamento conferido => só Administrador cancela com motivo
CREATE OR REPLACE FUNCTION public.fin_lancamento_travado(p_lancamento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM caixa_lancamentos l
    JOIN caixa_fechamentos f ON f.data_referencia=l.data_lancamento AND f.status='fechado'
    JOIN caixa_pagamentos p ON p.lancamento_id=l.id
    JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id AND c.status='conferido'
    WHERE l.id=p_lancamento)
$$;
REVOKE EXECUTE ON FUNCTION public.fin_lancamento_travado(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fin_lancamento_travado(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.fin_trava_lancamento_tg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT fin_lancamento_travado(OLD.id) THEN RETURN NEW; END IF;
  IF NEW.status='cancelado' AND OLD.status='ativo' AND has_role(auth.uid(),'administrador') AND nullif(btrim(coalesce(NEW.motivo_cancelamento,'')),'') IS NOT NULL THEN
    RETURN NEW; END IF;
  IF (NEW.data_lancamento, NEW.os, NEW.cliente, NEW.valor_bruto, NEW.desconto, NEW.valor_final, NEW.taxas_total, NEW.receita_liquida, NEW.status)
     IS DISTINCT FROM (OLD.data_lancamento, OLD.os, OLD.cliente, OLD.valor_bruto, OLD.desconto, OLD.valor_final, OLD.taxas_total, OLD.receita_liquida, OLD.status) THEN
    RAISE EXCEPTION 'Lançamento conferido pelo Financeiro em dia fechado: só o Administrador pode cancelar, com motivo.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fin_trava_lancamento BEFORE UPDATE ON public.caixa_lancamentos FOR EACH ROW EXECUTE FUNCTION public.fin_trava_lancamento_tg();

CREATE OR REPLACE FUNCTION public.fin_trava_pagamento_tg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF fin_lancamento_travado(coalesce(OLD.lancamento_id, NEW.lancamento_id)) THEN
    RAISE EXCEPTION 'Pagamento conferido pelo Financeiro em dia fechado: não pode ser alterado.';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER fin_trava_pagamento BEFORE UPDATE OR DELETE ON public.caixa_pagamentos FOR EACH ROW EXECUTE FUNCTION public.fin_trava_pagamento_tg();

-- Despesa rápida: reaproveita despesas_registrar e, com OS, gera custo da OS
CREATE OR REPLACE FUNCTION public.fin_despesa_rapida(p_descricao text, p_valor numeric, p_data date, p_categoria_id uuid, p_subcategoria_id uuid, p_centro_custo_id uuid, p_fornecedor_id uuid, p_paga boolean, p_forma_pagamento_id uuid, p_vencimento date, p_conta_bancaria_id uuid, p_comprovante_path text, p_os text, p_tipo_custo_id uuid, p_observacao text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid := auth.uid(); v_r jsonb; v_desp uuid; v_custo uuid; v_os text := nullif(btrim(coalesce(p_os,'')),''); v_data date := coalesce(p_data,(now() AT TIME ZONE 'America/Manaus')::date);
BEGIN
  IF v_uid IS NULL OR NOT has_permission(v_uid,'financeiro','criar') THEN
    RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para lançar despesas.'); END IF;
  IF p_comprovante_path IS NOT NULL AND p_comprovante_path NOT LIKE 'despesas/%' THEN
    RETURN jsonb_build_object('ok',false,'message','Comprovante inválido.'); END IF;
  IF v_os IS NOT NULL AND (p_tipo_custo_id IS NULL OR NOT EXISTS (SELECT 1 FROM tipos_custo WHERE id=p_tipo_custo_id AND ativo)) THEN
    RETURN jsonb_build_object('ok',false,'message','Com OS vinculada, escolha o tipo de custo (peça/insumo).'); END IF;
  IF NOT coalesce(p_paga,true) AND p_vencimento IS NULL THEN
    RETURN jsonb_build_object('ok',false,'message','Despesa a prazo precisa de vencimento.'); END IF;
  v_r := despesas_registrar(p_descricao,p_categoria_id,p_subcategoria_id,p_fornecedor_id,p_centro_custo_id,
    date_trunc('month',v_data)::date, v_data, CASE WHEN coalesce(p_paga,true) THEN v_data ELSE p_vencimento END, p_valor, false,
    p_observacao, p_comprovante_path, coalesce(p_paga,true), p_forma_pagamento_id, CASE WHEN coalesce(p_paga,true) THEN v_data END);
  IF NOT coalesce((v_r->>'ok')::boolean,false) THEN RETURN v_r; END IF;
  v_desp := coalesce((v_r->>'id')::uuid,(v_r->>'despesa_id')::uuid);
  IF v_os IS NOT NULL THEN
    INSERT INTO custos_os(data_lancamento,os,tipo_custo_id,descricao,fornecedor_id,quantidade,custo_unitario,custo_total,status,observacao,created_by,updated_by)
    VALUES (v_data,v_os,p_tipo_custo_id,btrim(p_descricao),p_fornecedor_id,1,round(p_valor,2),round(p_valor,2),'registrado','Gerado por despesa do Financeiro',v_uid,v_uid)
    RETURNING id INTO v_custo;
  END IF;
  UPDATE despesas SET os_numero=v_os, custo_os_id=v_custo, conta_bancaria_id=p_conta_bancaria_id WHERE id=v_desp;
  PERFORM registrar_auditoria('financeiro','despesa_rapida',NULL,jsonb_build_object('despesa_id',v_desp,'custo_os_id',v_custo,'os',v_os,'valor',p_valor));
  RETURN v_r || jsonb_build_object('custo_os_id',v_custo);
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['fin_conta_bancaria_salvar(uuid,text,text,text,text,text,numeric,date,boolean)','fin_forma_vincular_conta(uuid,uuid)',
    'fin_conferencias_listar(date,date,uuid,text)','fin_conferir(uuid[],text,numeric,date,text)','fin_conferencia_indicadores(date,date)',
    'fin_conferencia_especie(date,date)','fin_despesa_rapida(text,numeric,date,uuid,uuid,uuid,uuid,boolean,uuid,date,uuid,text,text,uuid,text)'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
  EXECUTE 'REVOKE EXECUTE ON FUNCTION public.fin_trava_lancamento_tg() FROM PUBLIC, anon, authenticated';
  EXECUTE 'REVOKE EXECUTE ON FUNCTION public.fin_trava_pagamento_tg() FROM PUBLIC, anon, authenticated';
END $$;

CREATE POLICY "Financeiro le comprovantes" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id='financeiro-comprovantes' AND public.has_permission((select auth.uid()),'financeiro','visualizar'));
CREATE POLICY "Financeiro envia comprovantes" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='financeiro-comprovantes' AND (storage.foldername(name))[1]='despesas' AND public.has_permission((select auth.uid()),'financeiro','criar'));