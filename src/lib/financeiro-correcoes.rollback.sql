-- Run through the privileged database query tool; no real rows are changed.
BEGIN;
DO $$
DECLARE u uuid; f uuid; l uuid; p uuid; d date; r jsonb; a text;
BEGIN
 SELECT ur.user_id INTO u FROM public.user_roles ur JOIN public.profiles pr ON pr.id=ur.user_id
 WHERE ur.role='adm_financeiro' AND pr.active AND pr.status='ativo' LIMIT 1;
 IF u IS NULL THEN RAISE EXCEPTION 'Active financial user required'; END IF;
 FOREACH a IN ARRAY ARRAY['editar','cancelar','estornar','excluir'] LOOP
   IF NOT public.has_permission(u,'financeiro',a::public.permission_action) THEN RAISE EXCEPTION 'Missing financeiro/%',a; END IF;
 END LOOP;
 FOREACH a IN ARRAY ARRAY['editar','cancelar','estornar','reabrir'] LOOP
   IF NOT public.has_permission(u,'caixa',a::public.permission_action) THEN RAISE EXCEPTION 'Missing caixa/%',a; END IF;
 END LOOP;
 IF public.has_role(u,'administrador') THEN RAISE EXCEPTION 'Test must not use general admin'; END IF;
 SELECT x::date INTO d FROM generate_series(date '2099-01-01',date '2099-12-31',interval '1 day') x
 WHERE NOT EXISTS(SELECT 1 FROM public.caixa_fechamentos WHERE data_referencia=x::date)
 AND NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE data_lancamento=x::date) LIMIT 1;
 IF d IS NULL THEN RAISE EXCEPTION 'Fixture date unavailable'; END IF;
 INSERT INTO public.caixa_fechamentos(data_referencia,responsavel_id) VALUES(d,u) RETURNING id INTO f;
 INSERT INTO public.caixa_lancamentos(data_lancamento,tipo_receita_id,responsavel_id,valor_bruto,grupo_receita,descricao)
 VALUES(d,(SELECT id FROM public.tipos_receita WHERE grupo_receita='servicos' AND ativo LIMIT 1),u,10,'servicos','Teste temporário de correção') RETURNING id INTO l;
 INSERT INTO public.caixa_pagamentos(lancamento_id,forma_pagamento_id,valor)
 VALUES(l,(SELECT id FROM public.formas_pagamento WHERE ativo AND eh_dinheiro LIMIT 1),10) RETURNING id INTO p;
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 r:=public.caixa_reabrir(f,'');
 IF r->>'code'<>'MOTIVO_OBRIGATORIO' THEN RAISE EXCEPTION 'Missing reason not rejected: %',r; END IF;
 r:=public.caixa_reabrir(f,'Corrigir lançamento de teste duplicado');
 IF NOT (r->>'ok')::boolean OR NOT EXISTS(SELECT 1 FROM public.caixa_fechamentos WHERE id=f AND status='reaberto' AND reaberto_por=u) THEN RAISE EXCEPTION 'Reopening failed: %',r; END IF;
 r:=public.fin_conferir(ARRAY[p],'conferido',p_itens_conferidos=>ARRAY['os','valor','metodo']);
 IF NOT (r->>'ok')::boolean OR (r->>'total')::int<>1 THEN RAISE EXCEPTION 'Conference failed: %',r; END IF;
 r:=public.fin_conferir(ARRAY[p],'pendente');
 IF NOT (r->>'ok')::boolean OR NOT EXISTS(SELECT 1 FROM public.recebimentos_conferencias WHERE caixa_pagamento_id=p AND status='pendente') THEN RAISE EXCEPTION 'Undo failed: %',r; END IF;
 r:=public.caixa_estornar_lancamento(l,'');
 IF r->>'code'<>'MOTIVO_OBRIGATORIO' THEN RAISE EXCEPTION 'Reversal reason not required: %',r; END IF;
 r:=public.caixa_estornar_lancamento(l,'Duplicado temporário de teste');
 IF NOT (r->>'ok')::boolean OR NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE id=l AND status='estornado') THEN RAISE EXCEPTION 'Reversal failed: %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.caixa_pagamentos WHERE id=p) THEN RAISE EXCEPTION 'Payment history erased'; END IF;
 INSERT INTO public.caixa_lancamentos(data_lancamento,tipo_receita_id,responsavel_id,valor_bruto,grupo_receita,descricao)
 VALUES(d,(SELECT id FROM public.tipos_receita WHERE grupo_receita='servicos' AND ativo LIMIT 1),u,5,'servicos','Teste temporário de cancelamento') RETURNING id INTO l;
 r:=public.caixa_cancelar_lancamento(l,'');
 IF r->>'code'<>'MOTIVO_OBRIGATORIO' THEN RAISE EXCEPTION 'Cancellation reason not required: %',r; END IF;
 r:=public.caixa_cancelar_lancamento(l,'Duplicado temporário');
 IF NOT (r->>'ok')::boolean OR NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE id=l AND status='cancelado') THEN RAISE EXCEPTION 'Cancellation failed: %',r; END IF;
 PERFORM set_config('request.jwt.claim.sub','',true);
 r:=public.caixa_reabrir(f,'Teste sem sessão');
 IF r->>'code'<>'NAO_AUTENTICADO' THEN RAISE EXCEPTION 'Unauthenticated reopening accepted'; END IF;
 r:=public.caixa_estornar_lancamento(l,'Teste sem sessão');
 IF r->>'code'<>'NAO_AUTENTICADO' THEN RAISE EXCEPTION 'Unauthenticated reversal accepted'; END IF;
END $$;
ROLLBACK;