-- Integration assertions. All fixture rows are rolled back; no users are created.
BEGIN;
DO $$
DECLARE
  uid uuid; col uuid; comp uuid; cx uuid; ce uuid; pending uuid; banco uuid;
  r jsonb; pg uuid; n int; base_dre numeric(12,2); pago numeric(12,2);
BEGIN
  SELECT ur.user_id INTO uid FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.role='administrador' AND p.active AND p.status='ativo' LIMIT 1;
  IF uid IS NULL THEN RAISE EXCEPTION 'Administrator required to run rollback test'; END IF;
  PERFORM set_config('request.jwt.claim.sub',uid::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
  SELECT id INTO banco FROM public.contas_bancarias WHERE ativo ORDER BY nome LIMIT 1;
  SELECT id INTO cx FROM public.caixa_lancamentos WHERE data_lancamento BETWEEN '2026-12-01' AND '2026-12-31' LIMIT 1;
  IF cx IS NULL OR banco IS NULL THEN RAISE EXCEPTION 'Existing December reference and bank required'; END IF;

  r:=public.folha_abrir_competencia('2026-12-01',NULL,true);
  IF r->>'code' IS DISTINCT FROM 'SALARIO_CLT_AUSENTE' THEN RAISE EXCEPTION 'CLT salary block failed: %',r; END IF;
  IF EXISTS(SELECT 1 FROM public.folha_competencias WHERE competencia='2026-12-01') THEN RAISE EXCEPTION 'Blocked opening created a competency'; END IF;

  INSERT INTO public.colaboradores(nome,status,tipo_vinculo,created_by)
  VALUES ('ROLLBACK FOLHA FIXTURE','ativo','CLT',uid) RETURNING id INTO col;
  PERFORM set_config('app.test_folha_colaborador',col::text,true);
  r:=public.colaboradores_alterar_salario(col,1000,'2026-12-01','Teste revertido');
  IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Salary RPC failed: %',r; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.colaborador_salarios WHERE colaborador_id=col AND valor=1000) THEN RAISE EXCEPTION 'Salary not stored'; END IF;

  INSERT INTO public.folha_competencias(competencia,created_by) VALUES('2026-12-01',uid) RETURNING id INTO comp;
  PERFORM set_config('app.test_folha_competencia',comp::text,true);
  INSERT INTO public.comissoes_entrega(caixa_lancamento_id,os,entregador_id,tipo,status,created_by)
  VALUES(cx,'ROLLBACK',col,'entrega','validada',uid) RETURNING id INTO ce;
  INSERT INTO public.comissoes_entrega(caixa_lancamento_id,os,entregador_id,tipo,status,created_by)
  VALUES(cx,'ROLLBACK',col,'entrega_avaliacao','pendente_validacao',uid) RETURNING id INTO pending;

  r:=public.folha_reimportar(comp);
  IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Import failed: %',r; END IF;
  SELECT count(*) INTO n FROM public.folha_lancamentos WHERE referencia_id=ce AND origem='comissao_entrega';
  IF n<>1 THEN RAISE EXCEPTION 'Validated delivery not imported exactly once'; END IF;
  IF EXISTS(SELECT 1 FROM public.folha_lancamentos WHERE referencia_id=pending) THEN RAISE EXCEPTION 'Pending delivery imported'; END IF;
  r:=public.folha_reimportar(comp);
  SELECT count(*) INTO n FROM public.folha_lancamentos WHERE referencia_id=ce AND origem='comissao_entrega';
  IF n<>1 THEN RAISE EXCEPTION 'Reimport duplicated delivery'; END IF;
  r:=public.folha_painel_gerencial('2026-12-01');
  IF (r->>'entregas_pendentes')::int<1 THEN RAISE EXCEPTION 'Pending delivery warning missing'; END IF;

  r:=public.folha_aprovar(comp);
  IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Approval failed: %',r; END IF;
  base_dre:=(public.dre_gerencial('2026-12-01','2026-12-31')->>'folha_gerencial')::numeric;
  IF base_dre<>0 THEN RAISE EXCEPTION 'Unpaid approval incorrectly recognized as paid payroll'; END IF;
  pago:=public.folha_item_total(comp,col);
  r:=public.folha_registrar_pagamento(comp,col,'2026-12-07',pago,NULL,'Teste revertido',NULL,banco);
  IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Payment failed: %',r; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.comissoes_entrega WHERE id=ce AND status='paga' AND pago_por=uid AND pago_em IS NOT NULL) THEN RAISE EXCEPTION 'Delivery payment synchronization failed'; END IF;
  SELECT id INTO pg FROM public.folha_pagamentos WHERE competencia_id=comp AND colaborador_id=col AND estorno_de_id IS NULL;
  IF NOT EXISTS(SELECT 1 FROM public.folha_pagamentos WHERE id=pg AND conta_bancaria_id=banco AND valor=pago) THEN RAISE EXCEPTION 'Payment bank or value missing'; END IF;
  IF (public.dre_gerencial('2026-12-01','2026-12-31')->>'folha_gerencial')::numeric<>pago THEN RAISE EXCEPTION 'DRE paid payroll incorrect'; END IF;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.financeiro_fluxo('2026-12-01','2026-12-31')->'folha_pagamentos') x WHERE x->>'id'=pg::text AND x->>'conta_bancaria_id'=banco::text AND (x->>'valor')::numeric=pago) THEN RAISE EXCEPTION 'Flow payment not linked to bank'; END IF;
  r:=public.folha_registrar_pagamento(comp,col,'2026-12-07',pago,NULL,'Duplicado',NULL,banco);
  IF (r->>'ok')::boolean THEN RAISE EXCEPTION 'Second payment allowed'; END IF;
  IF (SELECT count(*) FROM public.folha_pagamentos WHERE competencia_id=comp AND colaborador_id=col)<>1 THEN RAISE EXCEPTION 'Duplicate payroll movement'; END IF;

  r:=public.folha_estornar_pagamento(pg,'Teste de estorno revertido');
  IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Reversal failed: %',r; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.comissoes_entrega WHERE id=ce AND status='validada' AND pago_por IS NULL AND pago_em IS NULL) THEN RAISE EXCEPTION 'Delivery reversal failed'; END IF;
  IF (public.dre_gerencial('2026-12-01','2026-12-31')->>'folha_gerencial')::numeric<>0 THEN RAISE EXCEPTION 'DRE did not reverse payment'; END IF;
  r:=public.folha_estornar_pagamento(pg,'Duplicado');
  IF (r->>'ok')::boolean THEN RAISE EXCEPTION 'Duplicate reversal allowed'; END IF;

  r:=public.folha_adiantamento_registrar(col,'2026-12-07',150,'2026-12-01','Teste',banco,NULL);
  IF (r->>'ok')::boolean THEN RAISE EXCEPTION 'Advance allowed in current rather than next competency'; END IF;
  r:=public.folha_adiantamento_registrar(col,'2026-12-07',150,'2027-01-01','Teste',banco,NULL);
  IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Advance RPC failed: %',r; END IF;
  INSERT INTO public.folha_competencias(competencia,created_by) VALUES('2027-01-01',uid) RETURNING id INTO comp;
  r:=public.folha_reimportar(comp);
  IF NOT EXISTS(SELECT 1 FROM public.folha_lancamentos WHERE competencia_id=comp AND colaborador_id=col AND origem='adiantamento' AND natureza='desconto' AND valor=150) THEN RAISE EXCEPTION 'Next competency advance not deducted'; END IF;
  PERFORM set_config('app.test_folha_roles', (SELECT jsonb_object_agg(x.role,x.user_id)::text FROM (SELECT DISTINCT ON(ur.role) ur.role,ur.user_id FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.role IN ('vendedor','motorista','adm_operacional') AND p.active AND p.status='ativo' AND NOT EXISTS(SELECT 1 FROM public.user_roles f WHERE f.user_id=ur.user_id AND f.role IN ('administrador','adm_financeiro')) ORDER BY ur.role,ur.user_id)x),true);
END $$;
SET LOCAL ROLE authenticated;
DO $$ DECLARE u uuid; papel public.app_role; r jsonb; BEGIN
  FOREACH papel IN ARRAY ARRAY['vendedor','motorista','adm_operacional']::public.app_role[] LOOP
    u:=(current_setting('app.test_folha_roles')::jsonb->>papel::text)::uuid;
    IF u IS NULL THEN RAISE EXCEPTION 'Existing profile for role % required for access test',papel; END IF;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    IF EXISTS(SELECT 1 FROM public.folha_competencias) OR EXISTS(SELECT 1 FROM public.folha_lancamentos) OR EXISTS(SELECT 1 FROM public.folha_pagamentos) OR EXISTS(SELECT 1 FROM public.colaborador_salarios) THEN RAISE EXCEPTION 'Payroll leaked to %',papel; END IF;
    r:=public.folha_painel_gerencial('2026-12-01');
    IF (r->>'ok')::boolean THEN RAISE EXCEPTION 'Payroll RPC leaked to %',papel; END IF;
  END LOOP;
END $$;
ROLLBACK;
SELECT jsonb_build_object('rollback',true,'competencias',(SELECT count(*) FROM public.folha_competencias),'salarios',(SELECT count(*) FROM public.colaborador_salarios),'fixtures',(SELECT count(*) FROM public.colaboradores WHERE nome='ROLLBACK FOLHA FIXTURE')) AS resultado;