-- Business-line integration assertions; all fixture writes are rolled back. No users created.
BEGIN;
DO $$
DECLARE uid uuid; s uuid; a uuid; tv uuid; dinheiro uuid; boleto uuid; banco uuid; entregador uuid; cr uuid; r jsonb; venda uuid; base numeric(12,2); total numeric(12,2); m text; k text; i int; pg record;
BEGIN
 SELECT ur.user_id INTO uid FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.role='administrador' AND p.active AND p.status='ativo' LIMIT 1;
 IF uid IS NULL THEN RAISE EXCEPTION 'Active administrator needed for rollback tests'; END IF;
 PERFORM set_config('request.jwt.claim.sub',uid::text,true);
 SELECT id INTO s FROM public.tipos_receita WHERE grupo_receita='servicos' AND ativo LIMIT 1;
 SELECT id INTO a FROM public.tipos_receita WHERE grupo_receita='acessorios' AND ativo LIMIT 1;
 SELECT id INTO tv FROM public.tipos_receita WHERE grupo_receita='venda_tv' AND ativo LIMIT 1;
 SELECT id INTO dinheiro FROM public.formas_pagamento WHERE nome='Dinheiro' AND ativo LIMIT 1;
 SELECT id INTO boleto FROM public.formas_pagamento WHERE nome='Boleto' AND ativo LIMIT 1;
 SELECT id INTO banco FROM public.contas_bancarias WHERE ativo LIMIT 1;
 IF s IS NULL OR a IS NULL OR tv IS NULL OR dinheiro IS NULL OR boleto IS NULL OR banco IS NULL THEN RAISE EXCEPTION 'Existing references required'; END IF;

 r:=public.dre_gerencial('2026-11-01','2026-11-30');
 IF (r->'linhas'->'servicos'->>'valor_final')::numeric<>109696.20 OR (r->'linhas'->'venda_tv'->>'valor_final')::numeric<>4600 OR (r->'linhas'->'acessorios'->>'valor_final')::numeric<>2472.10 OR (r->>'valor_final')::numeric<>116768.30 THEN RAISE EXCEPTION 'November line values differ: %',r; END IF;
 FOREACH m IN ARRAY ARRAY['2026-11','2026-12'] LOOP
  r:=public.dre_gerencial((m||'-01')::date,((m||'-01')::date+interval '1 month - 1 day')::date);
  FOREACH k IN ARRAY ARRAY['faturamento_bruto','descontos','valor_final','taxas_recebimento','receita_liquida','custos_diretos','comissoes','margem_contribuicao'] LOOP
   SELECT sum((x.value->>k)::numeric) INTO total FROM jsonb_each(r->'linhas')x;
   IF total IS DISTINCT FROM (r->'total'->>k)::numeric THEN RAISE EXCEPTION 'DRE % does not sum field %',m,k; END IF;
  END LOOP;
 END LOOP;
 r:=public.metas_por_linha('2026-12-07');
 IF (SELECT count(*) FROM jsonb_array_elements(r->'linhas') x WHERE (x->>'linha'='total' AND (x->>'meta')::numeric=125000) OR (x->>'linha'='servicos' AND (x->>'meta')::numeric=112000) OR (x->>'linha'='venda_tv' AND (x->>'meta')::numeric=8000) OR (x->>'linha'='acessorios' AND (x->>'meta')::numeric=5000))<>4 OR (r->>'piso')::numeric<>120000 OR (r->>'desafio')::numeric<>130000 THEN RAISE EXCEPTION 'RD-002 metas differ: %',r; END IF;
 IF public.metas_realizado('faturamento','2026-11-01','2026-11-30')<>116768.30 THEN RAISE EXCEPTION 'Total meta still uses Services only'; END IF;
 r:=public.modo_tv_indicadores('2026-12-07'); IF jsonb_array_length(r->'metas_linhas'->'linhas')<>4 THEN RAISE EXCEPTION 'TV missing four goals'; END IF;

 r:=public.caixa_registrar_venda(jsonb_build_object('data','2026-12-07','os','ROLLBACK-BUSINESS-LINES','itens',jsonb_build_array(jsonb_build_object('grupo_receita','servicos','tipo_receita_id',s,'valor_bruto',470,'descricao','Reparo'),jsonb_build_object('grupo_receita','acessorios','tipo_receita_id',a,'valor_bruto',70,'descricao','Controle','custo_mercadoria',20)),'pagamentos',jsonb_build_array(jsonb_build_object('forma_pagamento_id',dinheiro,'valor',200,'taxa_percentual_manual',2.99,'taxa_motivo','Rollback test'),jsonb_build_object('forma_pagamento_id',dinheiro,'valor',340,'taxa_percentual_manual',2.99,'taxa_motivo','Rollback test'))));
 IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'Combined sale failed: %',r; END IF;
 venda:=(r->>'venda_id')::uuid;
 IF (SELECT count(*) FROM public.caixa_lancamentos WHERE venda_id=venda)<>2 OR (SELECT sum(valor_final) FROM public.caixa_lancamentos WHERE venda_id=venda)<>540 THEN RAISE EXCEPTION 'Combined sale totals mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM public.caixa_lancamentos l WHERE l.venda_id=venda AND (l.valor_final<>(SELECT sum(p.valor) FROM public.caixa_pagamentos p WHERE p.lancamento_id=l.id) OR l.receita_liquida<>l.valor_final-l.taxas_total)) THEN RAISE EXCEPTION 'Item payment or net total mismatch'; END IF;
 IF (SELECT sum(p.taxa_valor) FROM public.caixa_pagamentos p JOIN public.caixa_lancamentos l ON l.id=p.lancamento_id WHERE l.venda_id=venda)<>16.15 THEN RAISE EXCEPTION 'Fee does not match original payments'; END IF;
 FOR pg IN SELECT p.venda_pagamento_ordem,sum(p.valor) valor,sum(p.taxa_valor) taxa FROM public.caixa_pagamentos p JOIN public.caixa_lancamentos l ON l.id=p.lancamento_id WHERE l.venda_id=venda GROUP BY 1 LOOP
  IF pg.valor<>(CASE WHEN pg.venda_pagamento_ordem=1 THEN 200 ELSE 340 END) OR pg.taxa<>round(pg.valor*2.99/100,2) THEN RAISE EXCEPTION 'Per payment rounding mismatch'; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE venda_id=venda AND grupo_receita='acessorios' AND custo_mercadoria=20) THEN RAISE EXCEPTION 'Merchandise cost not persisted'; END IF;

 r:=public.caixa_registrar_venda(jsonb_build_object('data','2026-12-07','itens',jsonb_build_array(jsonb_build_object('grupo_receita','servicos','tipo_receita_id',s,'valor_bruto',540,'descricao','reparo e controle')),'pagamentos',jsonb_build_array(jsonb_build_object('forma_pagamento_id',dinheiro,'valor',540))));
 IF coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'Mixed description accepted'; END IF;
 -- Second item fails: the first must not persist.
 r:=public.caixa_registrar_venda(jsonb_build_object('data','2026-12-07','os','ROLLBACK-ATOMIC-FAILURE','itens',jsonb_build_array(jsonb_build_object('grupo_receita','servicos','tipo_receita_id',s,'valor_bruto',470,'descricao','Reparo'),jsonb_build_object('grupo_receita','acessorios','tipo_receita_id',a,'valor_bruto',70,'descricao','Controle','estoque_item_id','00000000-0000-0000-0000-000000000001')),'pagamentos',jsonb_build_array(jsonb_build_object('forma_pagamento_id',dinheiro,'valor',540))));
 IF coalesce((r->>'ok')::boolean,false) OR EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE os='ROLLBACK-ATOMIC-FAILURE') THEN RAISE EXCEPTION 'Partial sale persisted'; END IF;

 r:=public.caixa_registrar_venda(jsonb_build_object('data','2026-12-07','os','ROLLBACK-BOLETO-LINES','itens',jsonb_build_array(jsonb_build_object('grupo_receita','servicos','tipo_receita_id',s,'valor_bruto',540,'descricao','Reparo')),'pagamentos',jsonb_build_array(jsonb_build_object('forma_pagamento_id',boleto,'valor',540,'data_compensacao','2026-12-07'))));
 IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'Boleto failed: %',r; END IF;
 SELECT id INTO cr FROM public.contas_receber WHERE caixa_lancamento_id=(r->>'id')::uuid;
 r:=public.dre_gerencial('2026-12-01','2026-12-31'); base:=(r->>'valor_final')::numeric;
 r:=public.boleto_compensacao_pedir(ARRAY[cr]); IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'Request failed: %',r; END IF;
 r:=public.boleto_compensacao_responder(cr,'compensado','2026-12-07',540,banco,NULL); IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'Compensation failed: %',r; END IF;
 r:=public.dre_gerencial('2026-12-01','2026-12-31'); IF (r->>'valor_final')::numeric<>base THEN RAISE EXCEPTION 'Boleto receipt duplicated revenue'; END IF;
 PERFORM set_config('request.jwt.claim.sub','',true);
 r:=public.caixa_registrar_venda('{}'); IF r->>'code' IS DISTINCT FROM 'SEM_PERMISSAO' THEN RAISE EXCEPTION 'Unauthenticated sale accepted'; END IF;
END $$;
ROLLBACK;
