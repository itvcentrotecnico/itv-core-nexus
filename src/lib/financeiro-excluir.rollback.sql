-- Financeiro "Excluir" assertions; all fixture writes are rolled back. No users created.
BEGIN;
DO $$
DECLARE adm uuid; gestora uuid; vend uuid; cat uuid; d uuid; c uuid; c2 uuid; c3 uuid; m uuid; pg uuid; co uuid; r jsonb; n int;
BEGIN
 SELECT ur.user_id INTO adm FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.role='administrador' AND p.status='ativo' LIMIT 1;
 SELECT up.user_id INTO gestora FROM public.user_permissions up WHERE up.module_key='financeiro' AND up.action='excluir' AND up.allowed AND NOT EXISTS(SELECT 1 FROM public.user_roles x WHERE x.user_id=up.user_id AND x.role='administrador') LIMIT 1;
 SELECT ur.user_id INTO vend FROM public.user_roles ur WHERE ur.role='vendedor' AND NOT EXISTS(SELECT 1 FROM public.user_permissions x WHERE x.user_id=ur.user_id AND x.module_key='financeiro' AND x.allowed) AND NOT EXISTS(SELECT 1 FROM public.user_roles y WHERE y.user_id=ur.user_id AND y.role IN ('administrador','adm_financeiro')) LIMIT 1;
 IF adm IS NULL OR gestora IS NULL OR vend IS NULL THEN RAISE EXCEPTION 'Existing admin, gestora and vendedor needed'; END IF;
 IF EXISTS(SELECT 1 FROM public.role_permissions WHERE role='vendedor' AND module_key='financeiro' AND action IN ('visualizar','excluir')) THEN RAISE EXCEPTION 'Vendedor sees Financeiro (button would be visible)'; END IF;
 SELECT id INTO cat FROM public.categorias_financeiras LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',gestora::text,true);

 -- 1. Despesa sem pagamento, com custo de OS: exclui tudo e audita
 INSERT INTO public.custos_os(tipo_custo_id,data_lancamento,os,descricao,quantidade,custo_unitario,custo_total,created_by) VALUES ((SELECT id FROM public.tipos_custo LIMIT 1),current_date,'TESTE-EXCL','Peça teste',1,10,10,gestora) RETURNING id INTO co;
 INSERT INTO public.despesas(descricao,categoria_id,competencia,data_lancamento,valor,status,natureza,custo_os_id,comprovante_path,created_by,responsavel_id)
  VALUES ('TESTE excluir',cat,date '2026-12-01',current_date,10,'paga','variavel',co,'teste/x.pdf',gestora,gestora) RETURNING id INTO d;
 r:=public.fin_excluir_despesa(d,'');
 IF (r->>'ok')::boolean THEN RAISE EXCEPTION 'Motivo should be required'; END IF;
 r:=public.fin_excluir_despesa(d,'Lançada em duplicidade');
 IF NOT (r->>'ok')::boolean OR r->'comprovantes'->>0<>'teste/x.pdf' THEN RAISE EXCEPTION 'Delete failed: %',r; END IF;
 IF EXISTS(SELECT 1 FROM public.despesas WHERE id=d) OR EXISTS(SELECT 1 FROM public.custos_os WHERE id=co) THEN RAISE EXCEPTION 'Rows remain'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE action='despesa_excluir' AND old_value->'despesa'->>'id'=d::text AND old_value->'custo_os'->>'id'=co::text AND new_value->>'motivo'='Lançada em duplicidade' AND user_id=gestora) THEN RAISE EXCEPTION 'Audit missing'; END IF;

 -- 2. Conta com pagamento: bloqueada; após estorno pela gestora continua bloqueada (histórico)
 INSERT INTO public.contas_pagar(descricao,categoria_id,competencia,data_emissao,vencimento,valor_original,status,natureza,created_by,responsavel_id)
  VALUES ('TESTE paga',cat,date '2026-12-01',current_date,current_date,50,'pago','variavel',gestora,gestora) RETURNING id INTO c;
 INSERT INTO public.contas_pagar_pagamentos(conta_pagar_id,data_pagamento,valor,pago_por) VALUES (c,current_date,50,gestora) RETURNING id INTO pg;
 r:=public.fin_excluir_conta_pagar(c,'teste');
 IF (r->>'ok')::boolean OR r->>'message'<>'Esta conta já tem pagamento. Estorne o pagamento primeiro ou use Cancelar.' THEN RAISE EXCEPTION 'Paid account not blocked: %',r; END IF;
 r:=public.contas_pagar_estornar_pagamento(pg,'Lançado errado');
 IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Gestora could not reverse with estornar: %',r; END IF;
 r:=public.fin_excluir_conta_pagar(c,'teste');
 IF (r->>'ok')::boolean THEN RAISE EXCEPTION 'Reversed account must keep history'; END IF;

 -- 3. Conta sem pagamento: exclui
 INSERT INTO public.contas_pagar(descricao,categoria_id,competencia,data_emissao,vencimento,valor_original,status,natureza,created_by,responsavel_id)
  VALUES ('TESTE aberta',cat,date '2026-12-01',current_date,current_date,30,'pendente','variavel',gestora,gestora) RETURNING id INTO c2;
 -- 4. Usuário sem 'excluir' não exclui
 PERFORM set_config('request.jwt.claim.sub',vend::text,true);
 r:=public.fin_excluir_conta_pagar(c2,'teste');
 IF (r->>'ok')::boolean OR r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'Vendedor deleted: %',r; END IF;
 r:=public.fin_excluir_despesa(gen_random_uuid(),'x'); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'Vendedor reached despesa'; END IF;
 PERFORM set_config('request.jwt.claim.sub',gestora::text,true);
 r:=public.fin_excluir_conta_pagar(c2,'Conta inexistente');
 IF NOT (r->>'ok')::boolean OR EXISTS(SELECT 1 FROM public.contas_pagar WHERE id=c2) THEN RAISE EXCEPTION 'Open account not deleted: %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE action='conta_pagar_excluir' AND old_value->>'id'=c2::text) THEN RAISE EXCEPTION 'Audit missing conta'; END IF;

 -- 5. Modelo fixo: nunca gerou → exclui; com contas → pendentes apagadas, paga preservada como fixa
 INSERT INTO public.contas_fixas(descricao,categoria_id,valor_previsto,dia_vencimento,inicio,ativa,created_by,responsavel_id) VALUES ('TESTE modelo vazio',cat,100,10,date '2026-12-01',true,gestora,gestora) RETURNING id INTO m;
 r:=public.fin_excluir_conta_fixa(m,'teste'); IF NOT (r->>'ok')::boolean OR EXISTS(SELECT 1 FROM public.contas_fixas WHERE id=m) THEN RAISE EXCEPTION 'Empty model: %',r; END IF;
 INSERT INTO public.contas_fixas(descricao,categoria_id,valor_previsto,dia_vencimento,inicio,ativa,created_by,responsavel_id) VALUES ('TESTE modelo',cat,100,10,date '2026-11-01',true,gestora,gestora) RETURNING id INTO m;
 UPDATE public.contas_pagar SET conta_fixa_id=m, natureza='fixa', competencia=date '2026-11-01' WHERE id=c;
 INSERT INTO public.contas_pagar(descricao,categoria_id,competencia,data_emissao,vencimento,valor_original,status,natureza,conta_fixa_id,created_by,responsavel_id)
  VALUES ('TESTE fixa dez',cat,date '2026-12-01',current_date,current_date,100,'pendente','fixa',m,gestora,gestora) RETURNING id INTO c3;
 r:=public.fin_conta_fixa_exclusao_previa(m); IF (r->>'pendentes')::int<>1 OR (r->>'preservadas')::int<>1 THEN RAISE EXCEPTION 'Preview: %',r; END IF;
 r:=public.fin_excluir_conta_fixa(m,'Modelo errado',true);
 IF NOT (r->>'ok')::boolean OR (r->>'excluidas')::int<>1 OR (r->>'preservadas')::int<>1 THEN RAISE EXCEPTION 'Model delete: %',r; END IF;
 IF EXISTS(SELECT 1 FROM public.contas_pagar WHERE id=c3) THEN RAISE EXCEPTION 'Pending not deleted'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.contas_pagar WHERE id=c AND conta_fixa_id IS NULL AND natureza='fixa') THEN RAISE EXCEPTION 'Paid not preserved'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE action='conta_fixa_excluir' AND old_value->'modelo'->>'id'=m::text AND jsonb_array_length(old_value->'contas_excluidas')=1) THEN RAISE EXCEPTION 'Audit missing model'; END IF;
 RAISE EXCEPTION 'TODOS_OS_TESTES_PASSARAM (exceção proposital para desfazer tudo)';
END $$;
ROLLBACK;
