-- Run through the privileged database query tool. The block always ends by raising
-- 'ROLLBACK_OK', so nothing it creates or changes is kept.
DO $$
DECLARE u uuid; l uuid; p uuid; p2 uuid; d date; r jsonb; t uuid; fd uuid; pg jsonb;
BEGIN
 SELECT ur.user_id INTO u FROM public.user_roles ur JOIN public.profiles pr ON pr.id=ur.user_id
 WHERE ur.role='adm_financeiro' AND pr.active AND pr.status='ativo' LIMIT 1;
 IF u IS NULL THEN RAISE EXCEPTION 'Active financial user required'; END IF;
 SELECT x::date INTO d FROM generate_series(date '2099-01-01',date '2099-12-31',interval '1 day') x
 WHERE NOT EXISTS(SELECT 1 FROM public.caixa_fechamentos WHERE data_referencia=x::date)
 AND NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE data_lancamento=x::date) LIMIT 1;
 SELECT id INTO t FROM public.tipos_receita WHERE grupo_receita='servicos' AND ativo LIMIT 1;
 SELECT id INTO fd FROM public.formas_pagamento WHERE ativo AND eh_dinheiro LIMIT 1;
 INSERT INTO public.caixa_lancamentos(data_lancamento,tipo_receita_id,responsavel_id,valor_bruto,grupo_receita,descricao,cliente)
 VALUES(d,t,u,10,'servicos','Teste temporário de correção','cliente errado') RETURNING id INTO l;
 INSERT INTO public.caixa_pagamentos(lancamento_id,forma_pagamento_id,valor) VALUES(l,fd,10) RETURNING id INTO p;
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 r:=public.fin_conferir(ARRAY[p],'conferido',p_itens_conferidos=>ARRAY['os','valor','metodo']);
 IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Conference failed: %',r; END IF;
 UPDATE public.caixa_lancamentos SET data_lancamento=(now() AT TIME ZONE 'America/Manaus')::date WHERE id=l;
 d:=(now() AT TIME ZONE 'America/Manaus')::date;
 IF public.caixa_periodo_fechado(d) THEN RAISE EXCEPTION 'ROLLBACK_SKIP: today is closed'; END IF;

 -- 1) Correcting the customer keeps the payment and its conference untouched.
 pg:=jsonb_build_array(jsonb_build_object('forma_pagamento_id',fd,'valor',10,'parcelas',1));
 r:=public.caixa_atualizar_lancamento(l,d,NULL,'cliente certo',t,'Teste temporário de correção',NULL,10,0,NULL,pg,false);
 IF NOT (r->>'ok')::boolean OR NOT (r->>'pagamentos_mantidos')::boolean OR (r->>'conferencias_desfeitas')::int<>0 THEN RAISE EXCEPTION 'Edit without payment change failed: %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.recebimentos_conferencias WHERE caixa_pagamento_id=p AND status='conferido') THEN RAISE EXCEPTION 'Conference lost on a non-payment edit'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE id=l AND cliente='cliente certo' AND receita_liquida=10) THEN RAISE EXCEPTION 'Customer not corrected'; END IF;

 -- 2) Correcting the amount saves, undoes the conference and keeps it in the audit trail.
 pg:=jsonb_build_array(jsonb_build_object('forma_pagamento_id',fd,'valor',20,'parcelas',1));
 r:=public.caixa_atualizar_lancamento(l,d,NULL,'cliente certo',t,'Teste temporário de correção',NULL,20,0,NULL,pg,false);
 IF NOT (r->>'ok')::boolean OR (r->>'pagamentos_mantidos')::boolean OR (r->>'conferencias_desfeitas')::int<>1 THEN RAISE EXCEPTION 'Edit with payment change failed: %',r; END IF;
 SELECT id INTO p2 FROM public.caixa_pagamentos WHERE lancamento_id=l;
 IF p2=p OR (SELECT valor FROM public.caixa_pagamentos WHERE id=p2)<>20 THEN RAISE EXCEPTION 'Payment not rewritten'; END IF;
 IF EXISTS(SELECT 1 FROM public.recebimentos_conferencias c JOIN public.caixa_pagamentos x ON x.id=c.caixa_pagamento_id WHERE x.lancamento_id=l) THEN RAISE EXCEPTION 'Stale conference kept'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE module_key='financeiro' AND action='conferencia_desfeita_edicao' AND old_value->>'caixa_pagamento_id'=p::text AND user_id=u) THEN RAISE EXCEPTION 'Undone conference not audited'; END IF;
 IF (SELECT valor_final FROM public.caixa_lancamentos WHERE id=l)<>20 THEN RAISE EXCEPTION 'Amount not corrected'; END IF;

 -- 3) A closed day still requires reopening first.
 UPDATE public.caixa_fechamentos SET status='fechado' WHERE data_referencia=d;
 IF NOT FOUND THEN INSERT INTO public.caixa_fechamentos(data_referencia,responsavel_id) VALUES(d,u); END IF;
 r:=public.caixa_atualizar_lancamento(l,d,NULL,'outro',t,'Teste temporário de correção',NULL,20,0,NULL,pg,false);
 IF r->>'code'<>'PERIODO_FECHADO' THEN RAISE EXCEPTION 'Closed day edit accepted: %',r; END IF;

 RAISE EXCEPTION 'ROLLBACK_OK';
END $$;
