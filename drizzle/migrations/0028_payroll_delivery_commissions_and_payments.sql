DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.folha_importar_automaticos(uuid)'::regprocedure);
 d:=replace(d,'begin
  select * into v_comp',$a$begin
  if not public.folha_acesso() or not (public.has_permission(auth.uid(),'folha','criar') or public.has_permission(auth.uid(),'folha','editar')) then return jsonb_build_object('ok',false,'message','Acesso restrito à folha.'); end if;
  select * into v_comp$a$);
 d:=replace(d,'where id = p_competencia_id;','where id = p_competencia_id for update;');
 d:=replace(d,$a$cm.status in ('aprovada', 'paga')$a$,$a$cm.status = 'aprovada'$a$);
 d:=replace(d,$a$  return jsonb_build_object('ok', true, 'importados', v_importados);$a$,$b$  insert into public.folha_tipos_lancamento(nome,natureza,ativo,ordem) select 'Comissão de entrega','provento',true,35 where not exists(select 1 from public.folha_tipos_lancamento where nome='Comissão de entrega');
  insert into public.folha_colaboradores(competencia_id,colaborador_id)
  select distinct p_competencia_id,ce.entregador_id from public.comissoes_entrega ce join public.caixa_lancamentos cx on cx.id=ce.caixa_lancamento_id join public.colaboradores c on c.id=ce.entregador_id
  where ce.status='validada' and ce.avaliacao_status<>'aguardando' and cx.data_lancamento between v_comp.competencia and v_fim_mes on conflict(competencia_id,colaborador_id) do nothing;
  insert into public.folha_lancamentos(competencia_id,colaborador_id,tipo_lancamento_id,natureza,descricao,valor,origem,referencia_id,created_by)
  select p_competencia_id,ce.entregador_id,(select id from public.folha_tipos_lancamento where nome='Comissão de entrega' limit 1),'provento','Comissão de entrega · OS '||ce.os,ce.valor,'comissao_entrega',ce.id,auth.uid()
  from public.comissoes_entrega ce join public.caixa_lancamentos cx on cx.id=ce.caixa_lancamento_id
  where ce.status='validada' and ce.avaliacao_status<>'aguardando' and cx.data_lancamento between v_comp.competencia and v_fim_mes
  and not exists(select 1 from public.folha_lancamentos l where l.origem='comissao_entrega' and l.referencia_id=ce.id and l.cancelado_em is null);
  get diagnostics v_salario = row_count;
  v_importados:=v_importados+v_salario::int;
  perform public.registrar_auditoria('folha','importar_automaticos',null,jsonb_build_object('competencia_id',p_competencia_id,'importados',v_importados));
  return jsonb_build_object('ok', true, 'importados', v_importados);$b$);
 EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.folha_comissoes_sincronizar() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE l record; BEGIN
 IF new.status IS NOT DISTINCT FROM old.status THEN RETURN new; END IF;
 IF new.status='pago' THEN
 FOR l IN SELECT * FROM public.folha_lancamentos WHERE competencia_id=new.competencia_id AND colaborador_id=new.colaborador_id AND cancelado_em IS NULL AND origem IN ('comissao_entrega','comissao_tecnica') FOR UPDATE LOOP
 IF l.origem='comissao_entrega' THEN UPDATE public.comissoes_entrega SET status='paga',pago_em=now(),pago_por=auth.uid() WHERE id=l.referencia_id AND status='validada' AND avaliacao_status<>'aguardando';
 ELSE UPDATE public.comissoes SET status='paga',updated_by=auth.uid(),updated_at=now() WHERE id=l.referencia_id AND status='aprovada'; END IF;
 IF FOUND THEN UPDATE public.folha_lancamentos SET comissao_quitada_pela_folha=true WHERE id=l.id; END IF;
 END LOOP;
 ELSIF old.status='pago' THEN
 FOR l IN SELECT * FROM public.folha_lancamentos WHERE competencia_id=new.competencia_id AND colaborador_id=new.colaborador_id AND comissao_quitada_pela_folha FOR UPDATE LOOP
 IF l.origem='comissao_entrega' THEN UPDATE public.comissoes_entrega SET status='validada',pago_em=NULL,pago_por=NULL WHERE id=l.referencia_id AND status='paga';
 ELSIF l.origem='comissao_tecnica' THEN UPDATE public.comissoes SET status='aprovada',updated_by=auth.uid(),updated_at=now() WHERE id=l.referencia_id AND status='paga'; END IF;
 UPDATE public.folha_lancamentos SET comissao_quitada_pela_folha=false WHERE id=l.id;
 END LOOP;
 END IF;
 RETURN new;
END $$;
REVOKE ALL ON FUNCTION public.folha_comissoes_sincronizar() FROM public,anon,authenticated;
CREATE TRIGGER folha_comissoes_pagamento AFTER UPDATE OF status ON public.folha_colaboradores FOR EACH ROW EXECUTE FUNCTION public.folha_comissoes_sincronizar();
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.folha_registrar_pagamento(uuid,uuid,date,numeric,uuid,text,text)'::regprocedure);
 d:=replace(d,'where id = p_competencia_id;','where id = p_competencia_id for update;');
 d:=replace(d,'where competencia_id = p_competencia_id and colaborador_id = p_colaborador_id;
  if not found','where competencia_id = p_competencia_id and colaborador_id = p_colaborador_id for update;
  if not found');
 d:=replace(d,'  v_total := public.folha_item_total',$a$  if not exists(select 1 from public.contas_bancarias where id=coalesce(nullif(current_setting('app.folha_conta',true),'')::uuid,(select conta_bancaria_id from public.formas_pagamento where id=p_forma_pagamento_id)) and ativo) then return jsonb_build_object('ok',false,'message','Selecione uma conta bancária de saída ativa.'); end if;
  perform 1 from public.comissoes_entrega ce join public.folha_lancamentos l on l.referencia_id=ce.id and l.origem='comissao_entrega' where l.competencia_id=p_competencia_id and l.colaborador_id=p_colaborador_id and l.cancelado_em is null for update of ce;
  perform 1 from public.comissoes ce join public.folha_lancamentos l on l.referencia_id=ce.id and l.origem='comissao_tecnica' where l.competencia_id=p_competencia_id and l.colaborador_id=p_colaborador_id and l.cancelado_em is null for update of ce;
  if exists(select 1 from public.folha_lancamentos l join public.comissoes_entrega ce on ce.id=l.referencia_id where l.origem='comissao_entrega' and l.competencia_id=p_competencia_id and l.colaborador_id=p_colaborador_id and l.cancelado_em is null and (ce.status<>'validada' or ce.avaliacao_status='aguardando' or ce.valor<>l.valor)) then return jsonb_build_object('ok',false,'message','Comissão de entrega alterada ou não validada. Revise a folha antes de pagar.'); end if;
  if exists(select 1 from public.folha_lancamentos l join public.comissoes ce on ce.id=l.referencia_id where l.origem='comissao_tecnica' and l.competencia_id=p_competencia_id and l.colaborador_id=p_colaborador_id and l.cancelado_em is null and (ce.status<>'aprovada' or coalesce(ce.valor_aprovado,ce.valor_final,0)<>l.valor)) then return jsonb_build_object('ok',false,'message','Comissão técnica alterada ou já paga. Revise a folha antes de pagar.'); end if;
  p_valor:=round(p_valor,2);
  v_total := public.folha_item_total$a$);
 d:=replace(d,'comprovante_path, created_by)','comprovante_path, created_by, conta_bancaria_id)');
 d:=replace(d,$a$''), v_uid);$a$,$b$''), v_uid, coalesce(nullif(current_setting('app.folha_conta',true),'')::uuid,(select conta_bancaria_id from public.formas_pagamento where id=p_forma_pagamento_id)));$b$);
 d:=replace(d,$a$'valor', p_valor));$a$,$b$'valor', p_valor,'conta_bancaria_id',coalesce(nullif(current_setting('app.folha_conta',true),'')::uuid,(select conta_bancaria_id from public.formas_pagamento where id=p_forma_pagamento_id))));$b$);
 EXECUTE d;
 d:=pg_get_functiondef('public.folha_estornar_pagamento(uuid,text)'::regprocedure);
 d:=replace(d,'where id = p_pagamento_id;','where id = p_pagamento_id for update;');
 d:=replace(d,'where id = v_pag.competencia_id;','where id = v_pag.competencia_id for update;');
 d:=replace(d,'motivo_estorno, created_by)','motivo_estorno, created_by, conta_bancaria_id)');
 d:=replace(d,'btrim(p_motivo), v_uid);','btrim(p_motivo), v_uid, v_pag.conta_bancaria_id);'); EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.folha_registrar_pagamento(p_competencia_id uuid,p_colaborador_id uuid,p_data_pagamento date,p_valor numeric,p_forma_pagamento_id uuid,p_observacao text,p_comprovante_path text,p_conta_bancaria_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE r jsonb; BEGIN
 IF NOT public.folha_acesso() OR NOT public.has_permission(auth.uid(),'folha','pagar') THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para pagar a folha.'); END IF;
 IF p_conta_bancaria_id IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Informe a conta bancária de saída.'); END IF;
 PERFORM set_config('app.folha_conta',p_conta_bancaria_id::text,true);
 r:=public.folha_registrar_pagamento(p_competencia_id,p_colaborador_id,p_data_pagamento,p_valor,p_forma_pagamento_id,p_observacao,p_comprovante_path);
 PERFORM set_config('app.folha_conta','',true); RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.folha_pagar_lote(p_competencia_id uuid,p_colaborador_ids uuid[],p_forma_pagamento_id uuid,p_data_pagamento date,p_observacao text,p_conta_bancaria_id uuid,p_comprovante_path text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c uuid; r jsonb; saldo numeric(12,2); n int:=0; BEGIN
 IF NOT public.folha_acesso() OR NOT public.has_permission(auth.uid(),'folha','pagar') THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para pagar a folha.'); END IF;
 PERFORM 1 FROM public.folha_competencias WHERE id=p_competencia_id FOR UPDATE;
 IF coalesce(array_length(p_colaborador_ids,1),0)=0 THEN RETURN jsonb_build_object('ok',false,'message','Selecione colaboradores.'); END IF;
 FOR c IN SELECT DISTINCT unnest(p_colaborador_ids) LOOP
 saldo:=public.folha_item_total(p_competencia_id,c)-coalesce((SELECT sum(valor) FROM public.folha_pagamentos WHERE competencia_id=p_competencia_id AND colaborador_id=c),0);
 IF saldo>0 THEN r:=public.folha_registrar_pagamento(p_competencia_id,c,p_data_pagamento,saldo,p_forma_pagamento_id,p_observacao,p_comprovante_path,p_conta_bancaria_id);
 IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION '%',r->>'message'; END IF; n:=n+1; END IF;
 END LOOP;
 RETURN jsonb_build_object('ok',n>0,'pagos',n,'message',CASE WHEN n=0 THEN 'Nenhum saldo a pagar.' ELSE NULL END);
END $$;
DO $$ DECLARE r record; BEGIN FOR r IN SELECT p.oid::regprocedure sig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('folha_registrar_pagamento','folha_pagar_lote') LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM public,anon',r.sig); EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated,service_role',r.sig); END LOOP; END $$;