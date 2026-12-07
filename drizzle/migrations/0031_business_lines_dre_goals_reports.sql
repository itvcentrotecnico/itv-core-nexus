DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.caixa_registrar_venda(jsonb)'::regprocedure);
 d:=replace(d,' id uuid; servico uuid;',' v_lancamento_id uuid; servico uuid;');
 d:=replace(d,'id:=(r->>''id'')::uuid; ids:=array_append(ids,id);','v_lancamento_id:=(r->>''id'')::uuid; ids:=array_append(ids,v_lancamento_id);');
 d:=replace(d,'WHERE caixa_lancamentos.id=id;','WHERE caixa_lancamentos.id=v_lancamento_id;');
 d:=replace(d,'THEN servico:=id;','THEN servico:=v_lancamento_id;');
 EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public._receitas_linhas(p_from date,p_to date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH grupos AS (SELECT unnest(enum_range(NULL::public.grupo_receita)) grupo), valores AS (
 SELECT g.grupo,coalesce(sum(l.valor_bruto),0)::numeric(12,2) bruto,coalesce(sum(l.desconto),0)::numeric(12,2) descontos,coalesce(sum(l.valor_final),0)::numeric(12,2) final,coalesce(sum(l.taxas_total),0)::numeric(12,2) taxas,coalesce(sum(l.receita_liquida),0)::numeric(12,2) liquida,coalesce(sum(l.custo_mercadoria),0)::numeric(12,2) cmv,count(l.id) FILTER(WHERE g.grupo<>'servicos' AND l.custo_mercadoria IS NULL) sem_custo FROM grupos g LEFT JOIN public.caixa_lancamentos l ON l.grupo_receita=g.grupo AND l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN p_from AND p_to GROUP BY g.grupo)
 SELECT jsonb_object_agg(grupo,jsonb_build_object('faturamento_bruto',bruto,'descontos',descontos,'valor_final',final,'taxas_recebimento',taxas,'receita_liquida',liquida,'custo_mercadoria',cmv,'sem_custo',sem_custo)) FROM valores
$$;
CREATE OR REPLACE FUNCTION public.faturamento_por_linha(p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; g text;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_permission(auth.uid(),'dashboard','visualizar') OR public.has_permission(auth.uid(),'caixa','visualizar') OR public.has_permission(auth.uid(),'relatorios','visualizar') OR public.has_permission(auth.uid(),'relatorios_faturamento','visualizar') OR public.has_permission(auth.uid(),'financeiro','visualizar')) THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão.'); END IF;
 r:=public._receitas_linhas(p_from,p_to);
 FOR g IN SELECT unnest(ARRAY['servicos','venda_tv','acessorios']) LOOP r:=jsonb_set(r,ARRAY[g],(r->g)-'custo_mercadoria'-'sem_custo'); END LOOP;
 RETURN jsonb_build_object('ok',true,'linhas',r);
END $$;
CREATE OR REPLACE FUNCTION public._dias_operacionais(p_from date,p_to date) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT coalesce(sum(CASE extract(dow from d) WHEN 0 THEN 0 WHEN 6 THEN 0.5 ELSE 1 END),0) FROM generate_series(p_from::timestamp,p_to::timestamp,interval '1 day')d
$$;
CREATE OR REPLACE FUNCTION public.metas_por_linha(p_ref date DEFAULT ((now() AT TIME ZONE 'America/Manaus')::date)) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE ini date:=date_trunc('month',p_ref)::date; fim date:=(date_trunc('month',p_ref)+interval '1 month - 1 day')::date; linhas jsonb; r jsonb:='[]'; g text; alvo numeric(12,2); realizado numeric(12,2); dias numeric:=public._dias_operacionais(p_ref,(date_trunc('month',p_ref)+interval '1 month - 1 day')::date); piso numeric(12,2); desafio numeric(12,2);
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_permission(auth.uid(),'dashboard','visualizar') OR public.has_permission(auth.uid(),'modo_tv','visualizar') OR public.has_permission(auth.uid(),'metas','visualizar')) THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para metas.'); END IF;
 linhas:=public._receitas_linhas(ini,p_ref);
 FOR g IN SELECT unnest(ARRAY['total','servicos','venda_tv','acessorios']) LOOP
 SELECT valor_alvo INTO alvo FROM public.metas_empresa WHERE tipo='faturamento' AND status<>'cancelada' AND data_inicio=ini AND data_fim=fim AND CASE WHEN g='total' THEN linha_negocio IS NULL AND nome NOT ILIKE 'Piso%' AND nome NOT ILIKE 'Desafio%' ELSE linha_negocio::text=g END ORDER BY principal DESC,updated_at DESC LIMIT 1;
 IF g='total' THEN SELECT coalesce(sum(l.valor_final),0) INTO realizado FROM public.caixa_lancamentos l WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN ini AND p_ref; ELSE realizado:=(linhas->g->>'valor_final')::numeric; END IF;
 r:=r||jsonb_build_array(jsonb_build_object('linha',g,'meta',alvo,'realizado',realizado,'percentual',CASE WHEN alvo>0 THEN round(realizado/alvo*100,2) END,'gap',CASE WHEN alvo IS NOT NULL THEN greatest(alvo-realizado,0) END,'ritmo_dia_util',CASE WHEN alvo IS NOT NULL AND dias>0 THEN round(greatest(alvo-realizado,0)/dias,2) END));
 END LOOP;
 SELECT valor_alvo INTO piso FROM public.metas_empresa WHERE tipo='faturamento' AND linha_negocio IS NULL AND data_inicio=ini AND nome ILIKE 'Piso%' AND status<>'cancelada' ORDER BY updated_at DESC LIMIT 1;
 SELECT valor_alvo INTO desafio FROM public.metas_empresa WHERE tipo='faturamento' AND linha_negocio IS NULL AND data_inicio=ini AND nome ILIKE 'Desafio%' AND status<>'cancelada' ORDER BY updated_at DESC LIMIT 1;
 RETURN jsonb_build_object('ok',true,'linhas',r,'piso',piso,'desafio',desafio,'dias_restantes',dias);
END $$;
CREATE OR REPLACE FUNCTION public.meta_linha_salvar(p_meta jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); mid uuid:=nullif(p_meta->>'id','')::uuid; g public.grupo_receita:=nullif(p_meta->>'linha_negocio','')::public.grupo_receita; ini date:=(p_meta->>'data_inicio')::date; fim date:=(p_meta->>'data_fim')::date; alvo numeric(12,2):=(p_meta->>'valor_alvo')::numeric; hoje date:=(now() AT TIME ZONE 'America/Manaus')::date;
BEGIN
 IF uid IS NULL OR NOT public.has_permission(uid,'metas',CASE WHEN mid IS NULL THEN 'criar' ELSE 'editar' END::public.permission_action) THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para salvar metas.'); END IF;
 IF nullif(btrim(p_meta->>'nome'),'') IS NULL OR alvo IS NULL OR alvo<=0 OR ini IS NULL OR fim IS NULL OR fim<ini THEN RETURN jsonb_build_object('ok',false,'message','Informe nome, valor positivo e período válido.'); END IF;
 IF p_meta->>'tipo' NOT IN ('faturamento','receita_liquida','margem_contribuicao','resultado_operacional','os_faturadas','ticket_medio') OR p_meta->>'periodo_tipo' NOT IN ('semanal','mensal','personalizado') THEN RETURN jsonb_build_object('ok',false,'message','Indicador ou período inválido.'); END IF;
 IF g IS NOT NULL AND (p_meta->>'tipo'<>'faturamento' OR p_meta->>'periodo_tipo'<>'mensal' OR ini<>date_trunc('month',ini)::date OR fim<>(date_trunc('month',ini)+interval '1 month - 1 day')::date) THEN RETURN jsonb_build_object('ok',false,'message','Meta por linha deve ser faturamento mensal, do primeiro ao último dia do mês.'); END IF;
 IF mid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.metas_empresa WHERE id=mid) THEN RETURN jsonb_build_object('ok',false,'message','Meta não encontrada.'); END IF;
 IF coalesce((p_meta->>'principal')::boolean,false) THEN UPDATE public.metas_empresa SET principal=false,updated_by=uid WHERE principal AND linha_negocio IS NOT DISTINCT FROM g AND data_inicio=ini AND data_fim=fim; END IF;
 IF mid IS NULL THEN
 INSERT INTO public.metas_empresa(nome,tipo,periodo_tipo,data_inicio,data_fim,valor_alvo,unidade,principal,status,observacao,responsavel_id,created_by,updated_by,linha_negocio) VALUES(btrim(p_meta->>'nome'),p_meta->>'tipo',p_meta->>'periodo_tipo',ini,fim,alvo,CASE WHEN p_meta->>'tipo'='os_faturadas' THEN 'quantidade' ELSE 'BRL' END,coalesce((p_meta->>'principal')::boolean,false),CASE WHEN hoje BETWEEN ini AND fim THEN 'ativa'::public.meta_status ELSE 'planejada'::public.meta_status END,p_meta->>'observacao',uid,uid,uid,g) RETURNING id INTO mid;
 ELSE UPDATE public.metas_empresa SET nome=btrim(p_meta->>'nome'),tipo=p_meta->>'tipo',periodo_tipo=p_meta->>'periodo_tipo',data_inicio=ini,data_fim=fim,valor_alvo=alvo,principal=coalesce((p_meta->>'principal')::boolean,false),observacao=p_meta->>'observacao',linha_negocio=g,updated_by=uid,updated_at=now() WHERE id=mid; END IF;
 PERFORM public.registrar_auditoria('metas','salvar_meta_linha',NULL,jsonb_build_object('id',mid,'linha_negocio',g,'valor_alvo',alvo,'inicio',ini,'fim',fim));
 RETURN jsonb_build_object('ok',true,'id',mid);
END $$;
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.metas_empresa_detalhe(public.metas_empresa)'::regprocedure);
 d:=replace(d,'v_realizado := coalesce(public.metas_realizado(m.tipo, m.data_inicio, m.data_fim), 0);','IF m.tipo=''faturamento'' THEN SELECT coalesce(sum(l.valor_final),0) INTO v_realizado FROM public.caixa_lancamentos l WHERE l.status=''ativo'' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN m.data_inicio AND m.data_fim AND (m.linha_negocio IS NULL OR l.grupo_receita=m.linha_negocio); ELSE v_realizado := coalesce(public.metas_realizado(m.tipo, m.data_inicio, m.data_fim), 0); END IF;');
 d:=replace(d,'''id'', m.id, ''nome'', m.nome','''linha_negocio'', m.linha_negocio, ''id'', m.id, ''nome'', m.nome'); EXECUTE d;
 d:=pg_get_functiondef('public.metas_realizado(text,date,date)'::regprocedure);
 d:=regexp_replace(d,'IF p_tipo = ''faturamento'' THEN RETURN \(SELECT[\s\S]*?END IF; IF p_tipo = ''faturamento_total'' THEN RETURN v_fat; END IF;','IF p_tipo IN (''faturamento'',''faturamento_total'') THEN RETURN v_fat; END IF;'); EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.dre_gerencial(p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE linhas jsonb; g text; x jsonb; total jsonb:='{}'; bruto numeric(12,2):=0; descs numeric(12,2):=0; taxas numeric(12,2):=0; liquida numeric(12,2):=0; custos numeric(12,2):=0; tecnicas numeric(12,2):=0; entregas numeric(12,2):=0; despesas_linha numeric(12,2):=0; custo numeric(12,2); tecnica numeric(12,2):=0; entrega numeric(12,2):=0; dl numeric(12,2); margem numeric(12,2):=0; ml numeric(12,2); fixa numeric(12,2); variavel numeric(12,2); folha numeric(12,2); trib numeric(12,2); resultado numeric(12,2); pct numeric; reconhecimento text; desconhecido numeric(12,2); legado record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'financeiro','visualizar') THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Sem permissão para o Financeiro.'); END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from THEN RETURN jsonb_build_object('ok',false,'message','Período inválido.'); END IF;
 linhas:=public._receitas_linhas(p_from,p_to);
 reconhecimento:=coalesce((SELECT value->>'comissao_entrega_reconhecimento' FROM public.settings WHERE key='governanca'),'validada');
 SELECT greatest(0,coalesce(sum(c.valor_final),0)-public._folha_comissoes_custo(p_from,p_to,'comissao_tecnica')) INTO tecnica FROM public.comissoes c WHERE c.status<>'cancelada' AND c.data_referencia BETWEEN p_from AND p_to;
 SELECT greatest(0,coalesce(sum(ce.valor),0)-public._folha_comissoes_custo(p_from,p_to,'comissao_entrega')) INTO entrega FROM public.comissoes_entrega ce JOIN public.caixa_lancamentos l ON l.id=ce.caixa_lancamento_id WHERE l.data_lancamento BETWEEN p_from AND p_to AND ce.status=ANY(CASE WHEN reconhecimento='paga' THEN array['paga']::public.comissao_entrega_status[] ELSE array['validada','paga']::public.comissao_entrega_status[] END);
 FOR g IN SELECT unnest(ARRAY['servicos','venda_tv','acessorios']) LOOP
   x:=linhas->g; custo:=(x->>'custo_mercadoria')::numeric;
   IF g='servicos' THEN SELECT coalesce(sum(c.custo_total-c.devolvido_total),0) INTO custo FROM public.custos_os c WHERE c.status IN ('registrado','confirmado') AND c.data_lancamento BETWEEN p_from AND p_to; ELSE tecnica:=0; entrega:=0; END IF;
   SELECT coalesce(sum(d.valor),0) INTO dl FROM public.despesas d WHERE d.status<>'cancelada' AND d.natureza='variavel' AND d.custo_os_id IS NULL AND d.linha_negocio=g AND d.competencia BETWEEN p_from AND p_to;
   ml:=(x->>'receita_liquida')::numeric-custo-tecnica-entrega-dl;
   x:=x||jsonb_build_object('custos_diretos',custo,'comissoes_tecnicas',tecnica,'comissoes_entrega',entrega,'comissoes',tecnica+entrega,'despesas_variaveis_linha',dl,'margem_contribuicao',ml,'margem_contribuicao_percentual',CASE WHEN (x->>'receita_liquida')::numeric>0 THEN round(ml/(x->>'receita_liquida')::numeric*100,4) END);
   linhas:=jsonb_set(linhas,ARRAY[g],x);
   bruto:=bruto+(x->>'faturamento_bruto')::numeric; descs:=descs+(x->>'descontos')::numeric; taxas:=taxas+(x->>'taxas_recebimento')::numeric; liquida:=liquida+(x->>'receita_liquida')::numeric; custos:=custos+custo; tecnicas:=tecnicas+tecnica; entregas:=entregas+entrega; despesas_linha:=despesas_linha+dl; margem:=margem+ml;
 END LOOP;
 -- Legacy unclassified revenue is disclosed, never silently assigned to a line.
 SELECT coalesce(sum(l.valor_bruto),0) b,coalesce(sum(l.desconto),0)d,coalesce(sum(l.taxas_total),0)t,coalesce(sum(l.receita_liquida),0)r,coalesce(sum(l.valor_final),0)f INTO legado FROM public.caixa_lancamentos l WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.grupo_receita IS NULL AND l.data_lancamento BETWEEN p_from AND p_to;
 bruto:=bruto+legado.b; descs:=descs+legado.d; taxas:=taxas+legado.t; liquida:=liquida+legado.r; margem:=margem+legado.r; desconhecido:=legado.f;
 SELECT coalesce(sum(d.valor)FILTER(WHERE d.natureza='fixa'),0),coalesce(sum(d.valor)FILTER(WHERE d.natureza='variavel' AND (d.linha_negocio IS NULL OR d.linha_negocio='geral') AND d.custo_os_id IS NULL),0) INTO fixa,variavel FROM public.despesas d WHERE d.status<>'cancelada' AND d.competencia BETWEEN p_from AND p_to;
 SELECT coalesce(sum(p.valor),0) INTO folha FROM public.folha_pagamentos p JOIN public.folha_competencias fc ON fc.id=p.competencia_id WHERE fc.status IN ('aprovada','paga','fechada') AND fc.competencia BETWEEN p_from AND p_to;
 SELECT coalesce(sum(t.valor),0) INTO trib FROM public.tributos t WHERE t.status IN ('previsto','confirmado','pago') AND t.competencia BETWEEN date_trunc('month',p_from)::date AND date_trunc('month',p_to)::date;
 resultado:=margem-fixa-variavel-folha-trib; pct:=CASE WHEN liquida>0 THEN margem/liquida*100 END;
 total:=jsonb_build_object('faturamento_bruto',bruto,'descontos',descs,'valor_final',bruto-descs,'taxas_recebimento',taxas,'receita_liquida',liquida,'custos_diretos',custos,'comissoes_tecnicas',tecnicas,'comissoes_entrega',entregas,'comissoes',tecnicas+entregas,'despesas_variaveis_linha',despesas_linha,'margem_contribuicao',margem,'margem_contribuicao_percentual',round(pct,4));
 RETURN total||jsonb_build_object('ok',true,'linhas',linhas,'total',total,'receita_sem_classificacao',desconhecido,'comissoes_total',tecnicas+entregas,'comissao_sobre_receita',CASE WHEN liquida>0 THEN round((tecnicas+entregas)/liquida*100,2) ELSE 0 END,'desconto_sobre_faturamento',CASE WHEN bruto>0 THEN round(descs/bruto*100,2) ELSE 0 END,'tributos',trib,'despesas_operacionais',fixa+variavel,'despesas_fixas',fixa,'despesas_variaveis',variavel,'folha_gerencial',folha,'resultado_operacional',resultado,'margem_operacional',CASE WHEN liquida>0 THEN round(resultado/liquida*100,2) ELSE 0 END,'ponto_equilibrio',CASE WHEN pct>0 THEN round(fixa/(pct/100),2) END,'reconhecimento_entrega',reconhecimento);
END $$;
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.relatorios_faturamento(date,date)'::regprocedure);
 d:=replace(d,'''ok'', true, ''resumo'', v_resumo','''ok'', true, ''linhas'', public.faturamento_por_linha(p_from,p_to)->''linhas'', ''resumo'', v_resumo'); EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.fin_despesa_linha(p_despesa jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); r jsonb; did uuid; linha text:=nullif(p_despesa->>'linha_negocio','');
BEGIN
 IF uid IS NULL OR NOT public.has_permission(uid,'financeiro','criar') THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para despesas.'); END IF;
 IF linha IS NOT NULL AND linha NOT IN ('servicos','venda_tv','acessorios','geral') THEN RETURN jsonb_build_object('ok',false,'message','Linha inválida.'); END IF;
 IF nullif(p_despesa->>'os','') IS NOT NULL AND linha IN ('venda_tv','acessorios') THEN RETURN jsonb_build_object('ok',false,'message','Custo vinculado a OS pertence a Serviços.'); END IF;
 r:=public.fin_despesa_rapida(p_despesa->>'descricao',(p_despesa->>'valor')::numeric,(p_despesa->>'data')::date,(p_despesa->>'categoria_id')::uuid,nullif(p_despesa->>'subcategoria_id','')::uuid,nullif(p_despesa->>'centro_custo_id','')::uuid,nullif(p_despesa->>'fornecedor_id','')::uuid,coalesce((p_despesa->>'paga')::boolean,true),nullif(p_despesa->>'forma_pagamento_id','')::uuid,nullif(p_despesa->>'vencimento','')::date,nullif(p_despesa->>'conta_bancaria_id','')::uuid,p_despesa->>'comprovante_path',p_despesa->>'os',nullif(p_despesa->>'tipo_custo_id','')::uuid,p_despesa->>'observacao');
 IF NOT coalesce((r->>'ok')::boolean,false) THEN RETURN r; END IF;
 did:=coalesce((r->>'id')::uuid,(r->>'despesa_id')::uuid);
 UPDATE public.despesas SET linha_negocio=CASE WHEN nullif(p_despesa->>'os','') IS NOT NULL THEN 'servicos' ELSE linha END WHERE id=did;
 PERFORM public.registrar_auditoria('financeiro','despesa_linha',NULL,jsonb_build_object('id',did,'linha_negocio',linha)); RETURN r;
END $$;
REVOKE EXECUTE ON FUNCTION public._receitas_linhas(date,date),public._dias_operacionais(date,date) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._receitas_linhas(date,date),public._dias_operacionais(date,date) TO service_role;
REVOKE EXECUTE ON FUNCTION public.faturamento_por_linha(date,date),public.metas_por_linha(date),public.meta_linha_salvar(jsonb),public.fin_despesa_linha(jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.faturamento_por_linha(date,date),public.metas_por_linha(date),public.meta_linha_salvar(jsonb),public.fin_despesa_linha(jsonb) TO authenticated,service_role;