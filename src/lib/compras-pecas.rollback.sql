-- Regression check for daily parts purchases. Needs a privileged session; runs inside a transaction that is rolled back.
BEGIN;
DO $$
DECLARE
 adm text:='d817de41-426f-412b-87b9-dc2f25385bb6'; tec text:='8559376c-079f-4545-836f-679e4f3e47a6'; ven text:='caed50d8-e252-4811-802a-90be76d20618';
 mot text:='c3169656-48ad-411b-afbb-ac0457caf47c'; fin text:='0b93c0cd-9061-4f79-8583-617ab1256130'; ope text:='45f5e814-8b89-4080-a554-2eea69af0bc3';
 hoje date:=(now() AT TIME ZONE 'America/Manaus')::date; u text; r jsonb; cat uuid; reg uuid:=gen_random_uuid(); c1 uuid; c2 uuid; c3 uuid; n0 int; ind0 numeric; v0 numeric;
BEGIN
 SELECT id INTO cat FROM public.categorias_pecas WHERE nome='LED';
 SELECT count(*) INTO n0 FROM public.custos_os;
 u:=adm; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 ind0:=(public.custos_indicadores(hoje,hoje)->>'custo_pecas')::numeric;
 v0:=(public.pecas_compras_listar(hoje,hoje)->'totais'->>'valor')::numeric;

 -- 1. Técnico e motorista não lançam nem veem
 FOREACH u IN ARRAY ARRAY[tec,mot] LOOP
  PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
  r:=public.pecas_compra_registrar(gen_random_uuid(),hoje,'T-1',cat,10); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T1 %',r; END IF;
  r:=public.pecas_compras_listar(hoje,hoje); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T1b %',r; END IF;
 END LOOP;

 -- 2. Vendedor: OS e tipo de peça obrigatórios, valor, quantidade e data
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje,'  ',cat,10); IF r->>'code'<>'OS_OBRIGATORIA' THEN RAISE EXCEPTION 'T2 os %',r; END IF;
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje,'T-1',NULL,10); IF r->>'code'<>'TIPO_PECA_OBRIGATORIO' THEN RAISE EXCEPTION 'T2 tipo %',r; END IF;
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje,'T-1',cat,0); IF r->>'code'<>'VALOR_OBRIGATORIO' THEN RAISE EXCEPTION 'T2 valor %',r; END IF;
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje,'T-1',cat,10,0); IF r->>'code'<>'QUANTIDADE_INVALIDA' THEN RAISE EXCEPTION 'T2 qtd %',r; END IF;
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje+1,'T-1',cat,10); IF r->>'code'<>'DATA_FUTURA' THEN RAISE EXCEPTION 'T2 data %',r; END IF;

 -- 3. Lança 3 × 33,33 = 99,99; repetir o mesmo envio não duplica
 r:=public.pecas_compra_registrar(reg,hoje,'T-1',cat,33.33,3,'Barra'); IF r->>'ok'<>'true' OR (r->>'custo_total')::numeric<>99.99 THEN RAISE EXCEPTION 'T3 %',r; END IF; c1:=(r->>'id')::uuid;
 r:=public.pecas_compra_registrar(reg,hoje,'T-1',cat,33.33,3,'Barra'); IF r->>'repetido'<>'true' OR (SELECT count(*) FROM public.custos_os)<>n0+1 THEN RAISE EXCEPTION 'T3 duplicou %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.custos_os c JOIN public.tipos_custo t ON t.id=c.tipo_custo_id WHERE c.id=c1 AND t.eh_peca AND c.os='T-1' AND c.categoria_id=cat AND c.status='registrado' AND c.created_by::text=ven) THEN RAISE EXCEPTION 'T3 custo'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE module_key='pecas' AND action='criar' AND new_value->>'id'=c1::text) THEN RAISE EXCEPTION 'T3 auditoria'; END IF;

 -- 4. Operacional e financeiro lançam; vendedor vê só as dele, gestão vê todas
 u:=ope; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje,'T-2',cat,50); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T4 %',r; END IF; c2:=(r->>'id')::uuid;
 r:=public.pecas_compras_listar(hoje,hoje); IF (r->>'ve_todas')<>'true' OR (r->'totais'->>'valor')::numeric<>v0+149.99 THEN RAISE EXCEPTION 'T4 ope %',r->'totais'; END IF;
 u:=fin; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.pecas_compra_registrar(gen_random_uuid(),hoje-1,'T-3',cat,20); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T4 fin %',r; END IF; c3:=(r->>'id')::uuid;
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.pecas_compras_listar(hoje-1,hoje); IF (r->>'ve_todas')<>'false' OR jsonb_array_length(r->'itens')<>1 OR (r->'totais'->>'valor')::numeric<>99.99 OR (r->'itens'->0->>'pode_cancelar')<>'true' THEN RAISE EXCEPTION 'T4 ven %',r; END IF;

 -- 5. O custo entra nos indicadores de peças
 u:=adm; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 IF (public.custos_indicadores(hoje,hoje)->>'custo_pecas')::numeric<>ind0+149.99 THEN RAISE EXCEPTION 'T5 indicadores'; END IF;

 -- 6. Cancelamento: vendedor só a própria do dia; motivo obrigatório; gestão cancela qualquer uma
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.pecas_compra_cancelar(c2,'x'); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T6 %',r; END IF;
 r:=public.pecas_compra_cancelar(c1,' '); IF r->>'code'<>'MOTIVO_OBRIGATORIO' THEN RAISE EXCEPTION 'T6b %',r; END IF;
 UPDATE public.custos_os SET data_lancamento=hoje-1 WHERE id=c1;
 r:=public.pecas_compra_cancelar(c1,'erro'); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T6c dia anterior %',r; END IF;
 UPDATE public.custos_os SET data_lancamento=hoje WHERE id=c1;
 r:=public.pecas_compra_cancelar(c1,'erro'); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T6d %',r; END IF;
 r:=public.pecas_compra_cancelar(c1,'erro'); IF r->>'ok'<>'false' THEN RAISE EXCEPTION 'T6e %',r; END IF;
 u:=fin; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.pecas_compra_cancelar(c2,'duplicada'); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T6f %',r; END IF;
 r:=public.pecas_compra_cancelar(c2,'duplicada'); IF r->>'code'<>'JA_CANCELADO' THEN RAISE EXCEPTION 'T6g %',r; END IF;
 u:=adm; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 IF (public.custos_indicadores(hoje,hoje)->>'custo_pecas')::numeric<>ind0 THEN RAISE EXCEPTION 'T6 indicadores após cancelar'; END IF;
 r:=public.pecas_compras_listar(hoje,hoje); IF (r->'totais'->>'valor')::numeric<>v0 OR (r->'totais'->>'cancelados')::int<2 THEN RAISE EXCEPTION 'T6 lista %',r->'totais'; END IF;
 RAISE NOTICE 'COMPRAS_PECAS_OK';
END $$;
ROLLBACK;
