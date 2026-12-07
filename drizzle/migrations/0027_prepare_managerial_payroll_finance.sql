ALTER TABLE public.folha_pagamentos ADD COLUMN IF NOT EXISTS conta_bancaria_id uuid REFERENCES public.contas_bancarias(id);
ALTER TABLE public.colaborador_adiantamentos ADD COLUMN IF NOT EXISTS conta_bancaria_id uuid REFERENCES public.contas_bancarias(id), ADD COLUMN IF NOT EXISTS comprovante_path text;
ALTER TABLE public.folha_lancamentos ADD COLUMN IF NOT EXISTS comissao_quitada_pela_folha boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS folha_entrega_referencia_unica ON public.folha_lancamentos(referencia_id) WHERE origem='comissao_entrega' AND cancelado_em IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS folha_estorno_unico ON public.folha_pagamentos(estorno_de_id) WHERE estorno_de_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.folha_acesso() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_role(auth.uid(),'administrador') OR public.has_role(auth.uid(),'adm_financeiro') $$;
REVOKE ALL ON FUNCTION public.folha_acesso() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.folha_acesso() TO authenticated,service_role;
DO $$ DECLARE t text; d text; r record; BEGIN
 FOR t IN SELECT unnest(ARRAY['folha_competencias','folha_colaboradores','folha_lancamentos','folha_pagamentos','folha_tipos_lancamento','colaborador_salarios','colaborador_adiantamentos']) LOOP
 EXECUTE format('CREATE POLICY folha_perfil_restrito ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.folha_acesso()) WITH CHECK (public.folha_acesso())',t); END LOOP;
 FOR t IN SELECT unnest(ARRAY['folha_tipos_lancamento','colaborador_adiantamentos']) LOOP
 EXECUTE format('CREATE POLICY folha_sem_insert_direto ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(false)',t);
 EXECUTE format('CREATE POLICY folha_sem_update_direto ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING(false)',t);
 EXECUTE format('CREATE POLICY folha_sem_delete_direto ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING(false)',t); END LOOP;
 FOR r IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'folha_%' AND pg_get_functiondef(p.oid) LIKE '%if not public.has_permission(v_uid, ''folha''%' LOOP
 d:=pg_get_functiondef(r.oid); d:=replace(d,'if not public.has_permission(v_uid, ''folha''','if not public.folha_acesso() or not public.has_permission(v_uid, ''folha'''); EXECUTE d; END LOOP;
 d:=pg_get_functiondef('public.colaboradores_alterar_salario(uuid,numeric,date,text)'::regprocedure);
 d:=replace(d,$a$if not public.has_permission(v_uid, 'colaboradores', 'editar') then$a$,$a$if not public.folha_acesso() or not public.has_permission(v_uid, 'folha', 'editar') then$a$); EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.folha_salarios_pendentes(p_competencia date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('clt',count(*) FILTER(WHERE upper(coalesce(c.tipo_vinculo,''))='CLT'),'outros',count(*) FILTER(WHERE upper(coalesce(c.tipo_vinculo,''))<>'CLT')) FROM public.colaboradores c
 WHERE c.status IN ('ativo','ferias') AND (c.data_admissao IS NULL OR c.data_admissao < p_competencia+interval '1 month') AND NOT EXISTS (SELECT 1 FROM public.colaborador_salarios s WHERE s.colaborador_id=c.id AND s.valor>0 AND s.inicio_vigencia < p_competencia+interval '1 month' AND (s.fim_vigencia IS NULL OR s.fim_vigencia>=p_competencia)) $$;
REVOKE ALL ON FUNCTION public.folha_salarios_pendentes(date) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.folha_salarios_pendentes(date) TO service_role;
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.folha_abrir_competencia(date,text)'::regprocedure);
 d:=replace(d,'  insert into public.folha_competencias',$a$  if (public.folha_salarios_pendentes(p_competencia)->>'clt')::int > 0 then return jsonb_build_object('ok',false,'code','SALARIO_CLT_AUSENTE','message','Defina o salário de todos os CLT antes de abrir a competência.'); end if;
  if (public.folha_salarios_pendentes(p_competencia)->>'outros')::int > 0 and coalesce(current_setting('app.folha_confirmar_sem_salario',true),'')<>'1' then return jsonb_build_object('ok',false,'code','CONFIRMACAO_SALARIO','message','Confirme explicitamente os colaboradores não CLT sem salário.'); end if;
  insert into public.folha_competencias$a$); EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.folha_abrir_competencia(p_competencia date,p_observacao text,p_confirmar_sem_salario boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r jsonb; BEGIN
 IF NOT public.folha_acesso() OR NOT public.has_permission(auth.uid(),'folha','criar') THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para abrir a folha.'); END IF;
 PERFORM set_config('app.folha_confirmar_sem_salario',CASE WHEN p_confirmar_sem_salario THEN '1' ELSE '0' END,true);
 r:=public.folha_abrir_competencia(p_competencia,p_observacao); PERFORM set_config('app.folha_confirmar_sem_salario','0',true); RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.folha_abrir_competencia(date,text,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.folha_abrir_competencia(date,text,boolean) TO authenticated,service_role;
CREATE POLICY folha_envia_comprovante ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='financeiro-comprovantes' AND (storage.foldername(name))[1]='folha' AND public.folha_acesso() AND (public.has_permission(auth.uid(),'folha','pagar') OR public.has_permission(auth.uid(),'folha','criar')));