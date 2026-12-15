-- Regression check for refunds (estornos). Needs a privileged session; run inside a transaction that is rolled back.
-- Uses real users by role and one real open-day sale; nothing is kept.
BEGIN;
DO $$
DECLARE
 adm text:='d817de41-426f-412b-87b9-dc2f25385bb6'; tec text:='8559376c-079f-4545-836f-679e4f3e47a6'; ven text:='caed50d8-e252-4811-802a-90be76d20618';
 mot text:='c3169656-48ad-411b-afbb-ac0457caf47c'; fin text:='0b93c0cd-9061-4f79-8583-617ab1256130'; ope text:='45f5e814-8b89-4080-a554-2eea69af0bc3';
 lid uuid:='2062e893-998f-4c57-b86c-cef82c8edcbd'; l2 uuid:='fb234004-c703-434c-9615-f12f06ca596b';
 hoje date:=(now() AT TIME ZONE 'America/Manaus')::date; dl date; vf numeric; u text; c jsonb;
 r jsonb; e1 uuid; e2 uuid; reg1 uuid:=gen_random_uuid(); boleto uuid; f record;
 fat0 numeric; fatdl0 numeric; rl0 numeric; dre0 numeric; mr0 numeric; esp numeric;
BEGIN
 SELECT data_lancamento, valor_final INTO dl, vf FROM public.caixa_lancamentos WHERE id=lid AND status='ativo';
 IF dl IS NULL OR dl<>hoje-1 OR vf<200 OR public.caixa_periodo_fechado(hoje) OR NOT public.caixa_periodo_fechado(dl) OR EXISTS(SELECT 1 FROM public.caixa_fechamentos WHERE data_referencia=hoje) THEN RAISE EXCEPTION 'Pré-condição do teste não atendida: escolha uma venda de ontem (dia fechado) com hoje aberto'; END IF;

 u:=adm; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 fat0:=(public.caixa_agg(hoje,hoje)->>'faturamento')::numeric; fatdl0:=(public.caixa_agg(dl,dl)->>'faturamento')::numeric;
 rl0:=(public._receitas_linhas(hoje,hoje)->'servicos'->>'valor_final')::numeric; dre0:=(public.dre_gerencial(hoje,hoje)->'total'->>'valor_final')::numeric;
 mr0:=public.metas_realizado('faturamento',date_trunc('month',hoje)::date,hoje);

 -- 1. Sem sessão, técnico e motorista não lançam nem veem
 PERFORM set_config('request.jwt.claim.sub','',true); PERFORM set_config('request.jwt.claims','{}',true);
 r:=public.estornos_registrar(gen_random_uuid(),lid,hoje,10,'erro_lancamento','pix',NULL); IF r->>'code'<>'NAO_AUTENTICADO' THEN RAISE EXCEPTION 'T1 %',r; END IF;
 FOREACH u IN ARRAY ARRAY[tec,mot] LOOP
  PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
  r:=public.estornos_registrar(gen_random_uuid(),lid,hoje,10,'erro_lancamento','pix',NULL); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T1b %',r; END IF;
  r:=public.estornos_listar(hoje,hoje); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T1c %',r; END IF;
  r:=public.estornos_buscar_lancamento('4192'); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T1d %',r; END IF;
 END LOOP;

 -- 2. Vendedor: validações de data, valor, motivo, forma e dia fechado
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_buscar_lancamento('4192'); IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') i WHERE (i->>'id')::uuid=lid AND (i->>'saldo')::numeric=vf) THEN RAISE EXCEPTION 'T2 busca %',r; END IF;
 FOR c IN SELECT * FROM jsonb_array_elements(('[[1,10,"erro_lancamento","pix",null,"DATA_FUTURA"],[-2,10,"erro_lancamento","pix",null,"DATA_ANTERIOR"],[-1,10,"erro_lancamento","pix",null,"PERIODO_FECHADO"],[0,'||(vf+0.01)||',"erro_lancamento","pix",null,"VALOR_ACIMA_SALDO"],[0,0,"erro_lancamento","pix",null,"VALOR_INVALIDO"],[0,10,"qualquer","pix",null,"MOTIVO_OBRIGATORIO"],[0,10,"erro_lancamento","cheque",null,"FORMA_OBRIGATORIA"],[0,10,"outro","pix"," ","OBSERVACAO_OBRIGATORIA"]]')::jsonb) LOOP
  r:=public.estornos_registrar(gen_random_uuid(),lid,hoje+(c->>0)::int,(c->>1)::numeric,c->>2,c->>3,c->>4);
  IF r->>'code' IS DISTINCT FROM c->>5 THEN RAISE EXCEPTION 'T2 % => %',c,r; END IF;
 END LOOP;

 -- 3. Estorno parcial, repetição sem duplicar e limite pelo saldo
 r:=public.estornos_registrar(reg1,lid,hoje,40,'desistencia_cliente','pix',NULL); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T3 %',r; END IF; e1:=(r->>'id')::uuid;
 r:=public.estornos_registrar(reg1,lid,hoje,40,'desistencia_cliente','pix',NULL); IF r->>'repetido'<>'true' OR (SELECT count(*) FROM public.caixa_estornos WHERE lancamento_id=lid)<>1 THEN RAISE EXCEPTION 'T3 duplicou %',r; END IF;
 r:=public.estornos_registrar(gen_random_uuid(),lid,hoje,vf-39.99,'erro_lancamento','pix',NULL); IF r->>'code'<>'VALOR_ACIMA_SALDO' OR (r->>'saldo')::numeric<>vf-40 THEN RAISE EXCEPTION 'T3 saldo %',r; END IF;

 -- 4. Operacional lança devolução em dinheiro; vendedor não mexe no estorno de outra pessoa, mas edita o dele
 u:=ope; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_registrar(gen_random_uuid(),lid,hoje,10,'garantia_retorno','dinheiro','Retorno'); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T4 %',r; END IF; e2:=(r->>'id')::uuid;
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_atualizar(e2,hoje,10,'garantia_retorno','dinheiro','x'); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T4b %',r; END IF;
 r:=public.estornos_cancelar(e2,'motivo'); IF r->>'code'<>'SEM_PERMISSAO' THEN RAISE EXCEPTION 'T4c %',r; END IF;
 r:=public.estornos_atualizar(e1,hoje,50,'desistencia_cliente','pix',NULL); IF r->>'alterado'<>'true' THEN RAISE EXCEPTION 'T4d %',r; END IF;

 -- 5. Indicadores: abate 60 na data do estorno e na linha Serviços; a data da venda não muda
 u:=adm; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.caixa_agg(hoje,hoje); IF (r->>'faturamento')::numeric<>fat0-60 OR (r->>'estornos')::numeric<>60 OR (r->>'faturamento_antes_estornos')::numeric<>fat0 THEN RAISE EXCEPTION 'T5 agg %',r; END IF;
 IF (public.caixa_agg(dl,dl)->>'faturamento')::numeric<>fatdl0 THEN RAISE EXCEPTION 'T5 data da venda mudou'; END IF;
 r:=public._receitas_linhas(hoje,hoje)->'servicos'; IF (r->>'valor_final')::numeric<>rl0-60 OR (r->>'estornos')::numeric<>60 THEN RAISE EXCEPTION 'T5 linhas %',r; END IF;
 IF (public._receitas_linhas(hoje,hoje)->'venda_tv'->>'estornos')::numeric<>0 THEN RAISE EXCEPTION 'T5 linha errada'; END IF;
 r:=public.dre_gerencial(hoje,hoje)->'total'; IF (r->>'valor_final')::numeric<>dre0-60 OR (r->>'estornos')::numeric<>60 THEN RAISE EXCEPTION 'T5 dre %',r; END IF;
 IF public.metas_realizado('faturamento',date_trunc('month',hoje)::date,hoje)<>mr0-60 THEN RAISE EXCEPTION 'T5 metas'; END IF;
 r:=public.relatorios_faturamento(hoje,hoje)->'resumo'; IF (r->>'estornos')::numeric<>60 OR (r->>'faturamento_final')::numeric<>fat0-60 THEN RAISE EXCEPTION 'T5 relatório %',r; END IF;
 r:=public.caixa_indicadores(hoje,hoje); IF (r->>'faturamento_final')::numeric<>(r->>'faturamento_antes_estornos')::numeric-60 THEN RAISE EXCEPTION 'T5 dashboard %',r; END IF;
 r:=public.caixa_fisico_resumo(hoje); IF (r->>'estornos_dinheiro')::numeric<>10 OR (r->>'saldo_esperado')::numeric<>(r->>'saldo_inicial')::numeric+(r->>'entradas_dinheiro')::numeric+(r->>'suprimentos')::numeric-(r->>'sangrias')::numeric-10 THEN RAISE EXCEPTION 'T5 físico %',r; END IF;
 esp:=(r->>'saldo_esperado')::numeric;

 -- 6. Dia fechado: fechamento guarda os estornos; ninguém altera valores sem reabrir
 u:=fin; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.caixa_fechar(hoje,greatest(esp,0),'Teste de estornos'); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T6 fechar %',r; END IF;
 SELECT * INTO f FROM public.caixa_fechamentos WHERE data_referencia=hoje;
 IF f.estornos_total<>60 OR f.estornos_dinheiro<>10 OR f.dinheiro_esperado<>esp THEN RAISE EXCEPTION 'T6 fechamento % % %',f.estornos_total,f.estornos_dinheiro,f.dinheiro_esperado; END IF;
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_atualizar(e1,hoje,50,'desistencia_cliente','pix','nova observação'); IF r->>'code'<>'PERIODO_FECHADO' THEN RAISE EXCEPTION 'T6 vendedor %',r; END IF;
 r:=public.estornos_cancelar(e1,'motivo'); IF r->>'code'<>'PERIODO_FECHADO' THEN RAISE EXCEPTION 'T6 vendedor cancela %',r; END IF;
 u:=ope; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_atualizar(e1,hoje,50,'erro_lancamento','pix','Motivo corrigido pela gerência'); IF r->>'alterado'<>'true' THEN RAISE EXCEPTION 'T6 gerência motivo %',r; END IF;
 r:=public.estornos_atualizar(e1,hoje,55,'erro_lancamento','pix','x'); IF r->>'code'<>'PERIODO_FECHADO' THEN RAISE EXCEPTION 'T6 gerência valor %',r; END IF;
 r:=public.estornos_cancelar(e2,'motivo'); IF r->>'code'<>'PERIODO_FECHADO' THEN RAISE EXCEPTION 'T6 cancelar %',r; END IF;
 r:=public.estornos_registrar(gen_random_uuid(),l2,hoje,10,'erro_lancamento','pix',NULL); IF r->>'code'<>'PERIODO_FECHADO' THEN RAISE EXCEPTION 'T6 novo %',r; END IF;

 -- 7. Depois de reaberto: cancelamento com motivo, sem exclusão, e fechamento recalculado
 UPDATE public.caixa_fechamentos SET status='reaberto' WHERE data_referencia=hoje;
 r:=public.estornos_cancelar(e2,' '); IF r->>'code'<>'MOTIVO_OBRIGATORIO' THEN RAISE EXCEPTION 'T7 %',r; END IF;
 r:=public.estornos_cancelar(e2,'Lançado em duplicidade'); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T7b %',r; END IF;
 r:=public.estornos_cancelar(e2,'de novo'); IF r->>'code'<>'JA_CANCELADO' THEN RAISE EXCEPTION 'T7c %',r; END IF;
 r:=public.estornos_atualizar(e2,hoje,10,'garantia_retorno','dinheiro','x'); IF r->>'code'<>'JA_CANCELADO' THEN RAISE EXCEPTION 'T7d %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.caixa_estornos WHERE id=e2 AND status='cancelado' AND cancelado_por::text=ope AND motivo_cancelamento='Lançado em duplicidade') THEN RAISE EXCEPTION 'T7 registro apagado ou incompleto'; END IF;
 SELECT * INTO f FROM public.caixa_fechamentos WHERE data_referencia=hoje;
 IF f.estornos_total<>50 OR f.estornos_dinheiro<>0 OR f.dinheiro_esperado<>esp+10 THEN RAISE EXCEPTION 'T7 fechamento não recalculou % % %',f.estornos_total,f.estornos_dinheiro,f.dinheiro_esperado; END IF;

 -- 8. Financeiro estorna o saldo restante (total); nada além disso é aceito
 u:=fin; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_registrar(gen_random_uuid(),lid,hoje,vf-50,'servico_nao_executado','cartao',NULL); IF r->>'ok'<>'true' OR (r->>'saldo')::numeric<>0 THEN RAISE EXCEPTION 'T8 %',r; END IF;
 r:=public.estornos_registrar(gen_random_uuid(),lid,hoje,0.01,'erro_lancamento','pix',NULL); IF r->>'code'<>'VALOR_ACIMA_SALDO' THEN RAISE EXCEPTION 'T8b %',r; END IF;
 r:=public.estornos_listar(hoje,hoje); IF (r->'totais'->>'valor')::numeric<>vf OR (r->'totais'->>'quantidade')::int<>2 OR (r->'totais'->>'cancelados')::int<>1 OR (r->'totais'->>'servicos')::numeric<>vf THEN RAISE EXCEPTION 'T8 lista %',r->'totais'; END IF;
 IF jsonb_array_length(public.estornos_listar(hoje,hoje,NULL,'garantia_retorno')->'itens')<>1 THEN RAISE EXCEPTION 'T8 filtro motivo'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') i WHERE (i->>'id')::uuid=e1 AND i->>'pode_editar'='true' AND i->>'pode_cancelar'='true' AND i->'lancamento'->>'os'='4192') THEN RAISE EXCEPTION 'T8 permissões do Financeiro'; END IF;
 u:=ven; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_listar(hoje,hoje);
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') i WHERE i->>'responsavel_id'<>ven AND (i->>'pode_editar'='true' OR i->>'pode_cancelar'='true')) OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') i WHERE (i->>'id')::uuid=e1 AND i->>'pode_editar'='true') THEN RAISE EXCEPTION 'T8 permissões do vendedor'; END IF;

 -- 9. Auditoria: quem, quando, antes e depois
 u:=adm; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 r:=public.estornos_historico(e1); IF jsonb_array_length(r->'itens')<>3 OR r->'itens'->1->'antes'->>'valor'<>'40.00' OR r->'itens'->1->'depois'->>'valor'<>'50.00' OR r->'itens'->1->>'usuario' IS NULL THEN RAISE EXCEPTION 'T9 %',r; END IF;
 IF (SELECT count(*) FROM public.audit_logs WHERE module_key='estornos' AND action='cancelar' AND old_value->>'id'=e2::text AND old_value->>'status'='ativo' AND new_value->>'status'='cancelado' AND user_id::text=ope)<>1 THEN RAISE EXCEPTION 'T9 auditoria do cancelamento'; END IF;

 -- 10. Lançamento com estorno ativo não pode ser cancelado
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
  UPDATE public.caixa_lancamentos SET status='cancelado', motivo_cancelamento='Teste', cancelado_em=now(), cancelado_por=adm::uuid WHERE id=lid;
  RAISE EXCEPTION 'T10 cancelou lançamento estornado';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%estornos ativos%' THEN RAISE; END IF; END;

 -- 11. Recebimento de boleto não é estornável; ação antiga do Caixa mantém o lançamento ativo
 u:=fin; PERFORM set_config('request.jwt.claim.sub',u,true); PERFORM set_config('request.jwt.claims',json_build_object('sub',u,'role','authenticated')::text,true);
 SELECT id INTO boleto FROM public.caixa_lancamentos WHERE status='ativo' AND liquida_conta_receber_id IS NOT NULL LIMIT 1;
 IF boleto IS NOT NULL THEN r:=public.estornos_registrar(gen_random_uuid(),boleto,hoje,1,'erro_lancamento','pix',NULL); IF r->>'code'<>'RECEBIMENTO_BOLETO' THEN RAISE EXCEPTION 'T11 %',r; END IF; END IF;
 r:=public.caixa_estornar_lancamento(l2,'Cliente desistiu','PIX',NULL); IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'T11b %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos l JOIN public.caixa_estornos e ON e.lancamento_id=l.id WHERE l.id=l2 AND l.status='ativo' AND e.valor=l.valor_final AND e.data_estorno=hoje AND e.forma_estorno='pix') THEN RAISE EXCEPTION 'T11 ação antiga'; END IF;

 RAISE NOTICE 'OK estornos';
END $$;
ROLLBACK;
