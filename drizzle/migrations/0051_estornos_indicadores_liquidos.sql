-- Fonte única: receitas do Caixa já descontadas dos estornos (linha negativa na data do estorno, mesma linha de negócio).
CREATE OR REPLACE FUNCTION public._caixa_receitas_liquidas(p_from date, p_to date)
 RETURNS TABLE(data_lancamento date, os text, os_ref text, cliente text, grupo_receita public.grupo_receita, valor_bruto numeric, desconto numeric, valor_final numeric, taxas_total numeric, receita_liquida numeric, lanc integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT l.data_lancamento, l.os, l.os, l.cliente, l.grupo_receita, l.valor_bruto, l.desconto, l.valor_final, l.taxas_total, l.receita_liquida, 1
   FROM public.caixa_lancamentos l
  WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN p_from AND p_to
 UNION ALL
 SELECT e.data_estorno, NULL::text, l.os, l.cliente, l.grupo_receita, 0::numeric(12,2), 0::numeric(12,2), -e.valor, 0::numeric(12,2), -e.valor, 0
   FROM public.caixa_estornos e JOIN public.caixa_lancamentos l ON l.id=e.lancamento_id
  WHERE e.status='ativo' AND e.data_estorno BETWEEN p_from AND p_to
$function$;
REVOKE ALL ON FUNCTION public._caixa_receitas_liquidas(date,date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._caixa_receitas_liquidas(date,date) TO service_role;


CREATE OR REPLACE FUNCTION public._receitas_linhas(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 WITH grupos AS (SELECT unnest(enum_range(NULL::public.grupo_receita)) grupo), valores AS (
 SELECT g.grupo,coalesce(sum(l.valor_bruto),0)::numeric(12,2) bruto,coalesce(sum(l.desconto),0)::numeric(12,2) descontos,coalesce(sum(l.valor_final),0)::numeric(12,2) final,coalesce(sum(l.taxas_total),0)::numeric(12,2) taxas,coalesce(sum(l.receita_liquida),0)::numeric(12,2) liquida,coalesce(sum(l.custo_mercadoria),0)::numeric(12,2) cmv,count(l.id) FILTER(WHERE g.grupo<>'servicos' AND l.custo_mercadoria IS NULL) sem_custo FROM grupos g LEFT JOIN public.caixa_lancamentos l ON l.grupo_receita=g.grupo AND l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN p_from AND p_to GROUP BY g.grupo), est AS (SELECT l.grupo_receita grupo,sum(e.valor)::numeric(12,2) v FROM public.caixa_estornos e JOIN public.caixa_lancamentos l ON l.id=e.lancamento_id WHERE e.status='ativo' AND e.data_estorno BETWEEN p_from AND p_to AND l.grupo_receita IS NOT NULL GROUP BY l.grupo_receita)
 SELECT jsonb_object_agg(v.grupo,jsonb_build_object('faturamento_bruto',v.bruto,'descontos',v.descontos,'valor_antes_estornos',v.final,'estornos',coalesce(est.v,0),'valor_final',(v.final-coalesce(est.v,0))::numeric(12,2),'taxas_recebimento',v.taxas,'receita_liquida',(v.liquida-coalesce(est.v,0))::numeric(12,2),'custo_mercadoria',v.cmv,'sem_custo',v.sem_custo)) FROM valores v LEFT JOIN est ON est.grupo=v.grupo
$function$
;

CREATE OR REPLACE FUNCTION public.metas_por_linha(p_ref date DEFAULT ((now() AT TIME ZONE 'America/Manaus'::text))::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE ini date:=date_trunc('month',p_ref)::date; fim date:=(date_trunc('month',p_ref)+interval '1 month - 1 day')::date; linhas jsonb; r jsonb:='[]'; g text; alvo numeric(12,2); realizado numeric(12,2); dias numeric:=public._dias_operacionais(p_ref,(date_trunc('month',p_ref)+interval '1 month - 1 day')::date); piso numeric(12,2); desafio numeric(12,2);
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_permission(auth.uid(),'dashboard','visualizar') OR public.has_permission(auth.uid(),'modo_tv','visualizar') OR public.has_permission(auth.uid(),'metas','visualizar')) THEN RETURN jsonb_build_object('ok',false,'message','Sem permissão para metas.'); END IF;
 linhas:=public._receitas_linhas(ini,p_ref);
 FOR g IN SELECT unnest(ARRAY['total','servicos','venda_tv','acessorios']) LOOP
 SELECT valor_alvo INTO alvo FROM public.metas_empresa WHERE tipo='faturamento' AND status<>'cancelada' AND data_inicio=ini AND data_fim=fim AND CASE WHEN g='total' THEN linha_negocio IS NULL AND nome NOT ILIKE 'Piso%' AND nome NOT ILIKE 'Desafio%' ELSE linha_negocio::text=g END ORDER BY principal DESC,updated_at DESC LIMIT 1;
 IF g='total' THEN SELECT coalesce(sum(l.valor_final),0) INTO realizado FROM public.caixa_lancamentos l WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN ini AND p_ref; realizado:=realizado-public._estornos_total(ini,p_ref); ELSE realizado:=(linhas->g->>'valor_final')::numeric; END IF;
 r:=r||jsonb_build_array(jsonb_build_object('linha',g,'meta',alvo,'realizado',realizado,'percentual',CASE WHEN alvo>0 THEN round(realizado/alvo*100,2) END,'gap',CASE WHEN alvo IS NOT NULL THEN greatest(alvo-realizado,0) END,'ritmo_dia_util',CASE WHEN alvo IS NOT NULL AND dias>0 THEN round(greatest(alvo-realizado,0)/dias,2) END));
 END LOOP;
 SELECT valor_alvo INTO piso FROM public.metas_empresa WHERE tipo='faturamento' AND linha_negocio IS NULL AND data_inicio=ini AND nome ILIKE 'Piso%' AND status<>'cancelada' ORDER BY updated_at DESC LIMIT 1;
 SELECT valor_alvo INTO desafio FROM public.metas_empresa WHERE tipo='faturamento' AND linha_negocio IS NULL AND data_inicio=ini AND nome ILIKE 'Desafio%' AND status<>'cancelada' ORDER BY updated_at DESC LIMIT 1;
 RETURN jsonb_build_object('ok',true,'linhas',r,'piso',piso,'desafio',desafio,'dias_restantes',dias);
END $function$
;

CREATE OR REPLACE FUNCTION public.metas_realizado(p_tipo text, p_inicio date, p_fim date)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_fat numeric(12,2); v_rec numeric(12,2); v_qtd integer; v_os integer;
  v_custos numeric(12,2); v_com numeric(12,2); v_desp numeric(12,2); v_folha numeric(12,2);
BEGIN
  SELECT coalesce(sum(l.valor_final), 0), coalesce(sum(l.receita_liquida), 0),
         count(*), count(distinct l.os) FILTER (WHERE l.os IS NOT NULL)
    INTO v_fat, v_rec, v_qtd, v_os
    FROM public.caixa_lancamentos l
   WHERE l.status = 'ativo' and l.liquida_conta_receber_id is null AND l.data_lancamento BETWEEN p_inicio AND p_fim;
  v_fat := v_fat - public._estornos_total(p_inicio, p_fim);
  v_rec := v_rec - public._estornos_total(p_inicio, p_fim);

  IF p_tipo IN ('faturamento','faturamento_total') THEN RETURN v_fat; END IF;
  IF p_tipo = 'receita_liquida' THEN RETURN v_rec; END IF;
  IF p_tipo = 'os_faturadas' THEN RETURN v_os; END IF;
  IF p_tipo = 'ticket_medio' THEN RETURN CASE WHEN v_qtd > 0 THEN round(v_fat / v_qtd, 2) ELSE 0 END; END IF;

  SELECT coalesce(sum(c.custo_total - c.devolvido_total), 0) INTO v_custos
    FROM public.custos_os c
   WHERE c.status IN ('registrado','confirmado') AND c.data_lancamento BETWEEN p_inicio AND p_fim;
  SELECT coalesce(sum(c.valor_final), 0) INTO v_com
    FROM public.comissoes c
   WHERE c.status <> 'cancelada' AND c.data_referencia BETWEEN p_inicio AND p_fim;

  IF p_tipo = 'margem_contribuicao' THEN RETURN v_rec - v_custos - v_com; END IF;

  SELECT coalesce(sum(d.valor), 0) INTO v_desp
    FROM public.despesas d
   WHERE d.status <> 'cancelada' AND d.competencia BETWEEN p_inicio AND p_fim;
  SELECT coalesce(sum(CASE WHEN fl.natureza = 'provento' THEN fl.valor ELSE -fl.valor END), 0) INTO v_folha
    FROM public.folha_lancamentos fl
    JOIN public.folha_competencias fc ON fc.id = fl.competencia_id
   WHERE fl.cancelado_em IS NULL AND fc.status IN ('aprovada','paga','fechada')
     AND fc.competencia BETWEEN p_inicio AND p_fim;

  IF p_tipo = 'resultado_operacional' THEN RETURN v_rec - v_custos - v_com - v_desp - v_folha; END IF;
  RETURN NULL;
END $function$
;

CREATE OR REPLACE FUNCTION public.metas_indicadores_periodo(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_fat numeric(12,2); v_rec numeric(12,2); v_qtd integer; v_os integer;
  v_custos numeric(12,2); v_com numeric(12,2); v_desp numeric(12,2); v_folha numeric(12,2);
  v_prod numeric(12,2); v_margem numeric(12,2); v_result numeric(12,2);
BEGIN
  SELECT coalesce(sum(l.valor_final), 0), coalesce(sum(l.receita_liquida), 0), count(*),
         count(distinct l.os) FILTER (WHERE l.os IS NOT NULL)
    INTO v_fat, v_rec, v_qtd, v_os
    FROM public.caixa_lancamentos l
   WHERE l.status = 'ativo' and l.liquida_conta_receber_id is null AND l.data_lancamento BETWEEN p_from AND p_to;
  v_fat := v_fat - public._estornos_total(p_from, p_to);
  v_rec := v_rec - public._estornos_total(p_from, p_to);
  SELECT coalesce(sum(c.custo_total - c.devolvido_total), 0) INTO v_custos
    FROM public.custos_os c
   WHERE c.status IN ('registrado','confirmado') AND c.data_lancamento BETWEEN p_from AND p_to;
  SELECT coalesce(sum(c.valor_final), 0) INTO v_com
    FROM public.comissoes c
   WHERE c.status <> 'cancelada' AND c.data_referencia BETWEEN p_from AND p_to;
  SELECT coalesce(sum(d.valor), 0) INTO v_desp
    FROM public.despesas d
   WHERE d.status <> 'cancelada' AND d.competencia BETWEEN p_from AND p_to;
  SELECT coalesce(sum(CASE WHEN fl.natureza = 'provento' THEN fl.valor ELSE -fl.valor END), 0) INTO v_folha
    FROM public.folha_lancamentos fl
    JOIN public.folha_competencias fc ON fc.id = fl.competencia_id
   WHERE fl.cancelado_em IS NULL AND fc.status IN ('aprovada','paga','fechada')
     AND fc.competencia BETWEEN p_from AND p_to;
  SELECT coalesce(sum(pr.valor_servico), 0) INTO v_prod
    FROM public.producao_tecnica pr
   WHERE pr.status = 'validado' AND pr.data_execucao BETWEEN p_from AND p_to;
  v_margem := v_rec - v_custos - v_com;
  v_result := v_margem - v_desp - v_folha;
  RETURN jsonb_build_object(
    'faturamento', v_fat, 'receita_liquida', v_rec,
    'ticket_medio', CASE WHEN v_qtd > 0 THEN round(v_fat / v_qtd, 2) ELSE 0 END,
    'os_faturadas', v_os, 'quantidade_lancamentos', v_qtd,
    'custos_diretos', v_custos,
    'custos_receita_pct', CASE WHEN v_rec > 0 THEN round(v_custos / v_rec * 100, 2) ELSE 0 END,
    'comissoes', v_com,
    'comissao_receita_pct', CASE WHEN v_rec > 0 THEN round(v_com / v_rec * 100, 2) ELSE 0 END,
    'margem_contribuicao', v_margem,
    'margem_pct', CASE WHEN v_rec > 0 THEN round(v_margem / v_rec * 100, 2) ELSE 0 END,
    'despesas_operacionais', v_desp, 'folha_gerencial', v_folha,
    'resultado_operacional', v_result,
    'resultado_pct', CASE WHEN v_rec > 0 THEN round(v_result / v_rec * 100, 2) ELSE 0 END,
    'producao_validada', v_prod
  );
END $function$
;

CREATE OR REPLACE FUNCTION public.metas_evolucao(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_meta public.metas_empresa%ROWTYPE;
  v_tem_meta boolean := false;
  v_dias_totais integer;
  v_series jsonb;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'NAO_AUTENTICADO', 'message', 'Sua sessão expirou. Entre novamente.'); END IF;
  IF NOT (
    public.has_role(v_uid, 'administrador')
    OR public.has_permission(v_uid, 'metas', 'visualizar')
    OR public.has_permission(v_uid, 'metas', 'visualizar_ranking')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para visualizar a evolução de metas.');
  END IF;

  SELECT m.* INTO v_meta FROM public.metas_empresa m
   WHERE m.principal AND m.status IN ('planejada','ativa') AND m.tipo = 'faturamento'
   ORDER BY m.data_inicio DESC LIMIT 1;
  v_tem_meta := v_meta.id IS NOT NULL;
  v_dias_totais := CASE WHEN v_tem_meta THEN v_meta.data_fim - v_meta.data_inicio + 1 ELSE 0 END;

  WITH dias AS (
    SELECT generate_series(p_from, p_to, interval '1 day')::date AS dia
  ), fat AS (
    SELECT l.data_lancamento AS dia, sum(l.valor_final) AS total
      FROM public._caixa_receitas_liquidas(p_from, p_to) l
     WHERE l.grupo_receita = 'servicos'
     GROUP BY l.data_lancamento
  ), acum AS (
    SELECT d.dia, coalesce(f.total, 0) AS realizado_dia,
           sum(coalesce(f.total, 0)) OVER (ORDER BY d.dia) AS acumulado
      FROM dias d LEFT JOIN fat f ON f.dia = d.dia
  )
  SELECT jsonb_agg(jsonb_build_object(
      'data', a.dia, 'realizado_dia', a.realizado_dia, 'acumulado', a.acumulado,
      'ideal', CASE WHEN v_tem_meta AND a.dia BETWEEN v_meta.data_inicio AND v_meta.data_fim
                    THEN round(v_meta.valor_alvo / v_dias_totais * (a.dia - v_meta.data_inicio + 1), 2)
                    ELSE NULL END
    ) ORDER BY a.dia)
    INTO v_series
    FROM acum a;

  RETURN jsonb_build_object(
    'ok', true,
    'meta_principal', CASE WHEN v_tem_meta THEN public.metas_empresa_detalhe(v_meta) ELSE NULL END,
    'dias', coalesce(v_series, '[]'::jsonb)
  );
END $function$
;

CREATE OR REPLACE FUNCTION public.metas_empresa_detalhe(m metas_empresa)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Manaus')::date;
  v_realizado numeric(12,2); v_percentual numeric(8,2); v_faltante numeric(12,2);
  v_dias_totais integer; v_dias_decorridos integer; v_dias_restantes integer;
  v_ritmo_atual numeric(12,2); v_ritmo_nec numeric(12,2);
  v_proj numeric(12,2); v_proj_pct numeric(8,2); v_status_proj text; v_nivel text;
BEGIN
  IF m.tipo='faturamento' THEN SELECT coalesce(sum(l.valor_final),0) INTO v_realizado FROM public.caixa_lancamentos l WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN m.data_inicio AND m.data_fim AND (m.linha_negocio IS NULL OR l.grupo_receita=m.linha_negocio); v_realizado := v_realizado - public._estornos_total(m.data_inicio, m.data_fim, m.linha_negocio::text); ELSE v_realizado := coalesce(public.metas_realizado(m.tipo, m.data_inicio, m.data_fim), 0); END IF;
  v_percentual := round(v_realizado / m.valor_alvo * 100, 2);
  v_faltante := m.valor_alvo - v_realizado;
  v_dias_totais := m.data_fim - m.data_inicio + 1;
  v_dias_decorridos := greatest(least(v_hoje, m.data_fim) - m.data_inicio + 1, 0);
  v_dias_restantes := CASE
    WHEN v_hoje > m.data_fim THEN 0
    WHEN v_hoje < m.data_inicio THEN v_dias_totais
    ELSE m.data_fim - v_hoje + 1 END;
  v_ritmo_atual := CASE WHEN v_dias_decorridos > 0 THEN round(v_realizado / v_dias_decorridos, 2) ELSE NULL END;
  v_ritmo_nec := CASE WHEN v_dias_restantes > 0 AND v_faltante > 0 THEN round(v_faltante / v_dias_restantes, 2) ELSE 0 END;
  v_proj := CASE
    WHEN v_hoje > m.data_fim THEN v_realizado
    WHEN v_dias_decorridos > 0 THEN round(v_ritmo_atual * v_dias_totais, 2)
    ELSE NULL END;
  v_proj_pct := CASE WHEN v_proj IS NOT NULL THEN round(v_proj / m.valor_alvo * 100, 2) ELSE NULL END;
  v_status_proj := public.metas_classificar_projecao(v_proj_pct);
  SELECT n.nome INTO v_nivel FROM public.niveis_desempenho n
   WHERE n.ativo AND v_percentual >= n.percentual_minimo
     AND (n.percentual_maximo IS NULL OR v_percentual <= n.percentual_maximo)
   ORDER BY n.ordem LIMIT 1;
  RETURN jsonb_build_object(
    'linha_negocio', m.linha_negocio, 'id', m.id, 'nome', m.nome, 'tipo', m.tipo, 'periodo_tipo', m.periodo_tipo,
    'data_inicio', m.data_inicio, 'data_fim', m.data_fim, 'valor_alvo', m.valor_alvo,
    'unidade', m.unidade, 'principal', m.principal, 'status', m.status,
    'observacao', m.observacao, 'created_at', m.created_at,
    'responsavel', (SELECT p.full_name FROM public.profiles p WHERE p.id = m.responsavel_id),
    'realizado', v_realizado, 'percentual', v_percentual, 'faltante', v_faltante,
    'dias_totais', v_dias_totais, 'dias_decorridos', v_dias_decorridos, 'dias_restantes', v_dias_restantes,
    'ritmo_atual', v_ritmo_atual, 'ritmo_necessario', v_ritmo_nec,
    'projecao', v_proj, 'projecao_percentual', v_proj_pct, 'status_projecao', v_status_proj,
    'nivel', v_nivel
  );
END $function$
;

CREATE OR REPLACE FUNCTION public.relatorios_faturamento(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_dias int := (p_to - p_from) + 1;
  v_ant_from date := p_from - v_dias;
  v_ant_to date := p_from - 1;
  v_resumo jsonb;
  v_anterior jsonb;
  v_por_dia jsonb;
  v_por_semana jsonb;
  v_por_mes jsonb;
  v_medias jsonb;
BEGIN
  IF NOT (public.has_permission(auth.uid(), 'relatorios_faturamento', 'visualizar')
       OR public.has_permission(auth.uid(), 'relatorios', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Sem permissão para relatórios de faturamento.');
  END IF;

  WITH base AS (
    SELECT * FROM public._caixa_receitas_liquidas(p_from, p_to) l WHERE true
  )
  SELECT jsonb_build_object(
    'faturamento_bruto', coalesce(round(sum(valor_bruto),2),0),
    'descontos', coalesce(round(sum(desconto),2),0),
    'faturamento_final', coalesce(round(sum(valor_final),2),0),
    'taxas', coalesce(round(sum(taxas_total),2),0),
    'receita_liquida', coalesce(round(sum(receita_liquida),2),0),
    'lancamentos', coalesce(sum(lanc),0),
    'os_faturadas', count(distinct os) FILTER (WHERE os IS NOT NULL),
    'ticket_medio', coalesce(round(sum(valor_final) / nullif(coalesce(sum(lanc),0),0),2),0),
    'ticket_medio_os', coalesce(round(sum(valor_final) / nullif(count(distinct os) FILTER (WHERE os IS NOT NULL),0),2),0)
  ) INTO v_resumo FROM base;

  WITH base AS (
    SELECT * FROM public._caixa_receitas_liquidas(v_ant_from, v_ant_to) l WHERE true
  )
  SELECT jsonb_build_object(
    'inicio', v_ant_from, 'fim', v_ant_to,
    'faturamento_final', coalesce(round(sum(valor_final),2),0),
    'receita_liquida', coalesce(round(sum(receita_liquida),2),0),
    'os_faturadas', count(distinct os) FILTER (WHERE os IS NOT NULL),
    'ticket_medio', coalesce(round(sum(valor_final) / nullif(coalesce(sum(lanc),0),0),2),0)
  ) INTO v_anterior FROM base;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'data', d, 'faturamento', fat, 'os', os_qtd, 'ticket_medio', ticket) ORDER BY d), '[]'::jsonb)
  INTO v_por_dia
  FROM (
    SELECT l.data_lancamento AS d, round(sum(l.valor_final),2) AS fat,
      count(distinct l.os) FILTER (WHERE l.os IS NOT NULL) AS os_qtd,
      coalesce(round(sum(l.valor_final) / nullif(coalesce(sum(lanc),0),0),2),0) AS ticket
    FROM public._caixa_receitas_liquidas(p_from, p_to) l WHERE true
    GROUP BY l.data_lancamento
  ) s;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'semana_inicio', sem, 'faturamento', fat, 'os', os_qtd, 'ticket_medio', ticket,
    'variacao_pct', CASE WHEN fat_ant > 0 THEN round((fat - fat_ant) / fat_ant * 100, 2) END
  ) ORDER BY sem), '[]'::jsonb)
  INTO v_por_semana
  FROM (SELECT x.*, lag(x.fat) OVER (ORDER BY x.sem) AS fat_ant FROM (
    SELECT date_trunc('week', l.data_lancamento)::date AS sem, round(sum(l.valor_final),2) AS fat,
      count(distinct l.os) FILTER (WHERE l.os IS NOT NULL) AS os_qtd,
      coalesce(round(sum(l.valor_final) / nullif(coalesce(sum(lanc),0),0),2),0) AS ticket
    FROM public._caixa_receitas_liquidas(p_from, p_to) l WHERE true
    GROUP BY 1
  ) x) s;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'mes', mes, 'faturamento', fat, 'receita_liquida', liq, 'os', os_qtd, 'ticket_medio', ticket,
    'variacao_pct', CASE WHEN fat_ant > 0 THEN round((fat - fat_ant) / fat_ant * 100, 2) END
  ) ORDER BY mes), '[]'::jsonb)
  INTO v_por_mes
  FROM (SELECT x.*, lag(x.fat) OVER (ORDER BY x.mes) AS fat_ant FROM (
    SELECT date_trunc('month', l.data_lancamento)::date AS mes, round(sum(l.valor_final),2) AS fat,
      round(sum(l.receita_liquida),2) AS liq,
      count(distinct l.os) FILTER (WHERE l.os IS NOT NULL) AS os_qtd,
      coalesce(round(sum(l.valor_final) / nullif(coalesce(sum(lanc),0),0),2),0) AS ticket
    FROM public._caixa_receitas_liquidas((date_trunc('month', p_to)::date - interval '11 months')::date, p_to) l WHERE true
    GROUP BY 1
  ) x) s;

  WITH mensal AS (
    SELECT date_trunc('month', l.data_lancamento)::date AS mes, sum(l.valor_final) AS fat
    FROM public._caixa_receitas_liquidas((date_trunc('month', p_to)::date - interval '11 months')::date, p_to) l WHERE true
    GROUP BY 1
  )
  SELECT jsonb_build_object(
    'm3', coalesce(round((SELECT avg(fat) FROM (SELECT fat FROM mensal ORDER BY mes DESC LIMIT 3) t),2),0),
    'm6', coalesce(round((SELECT avg(fat) FROM (SELECT fat FROM mensal ORDER BY mes DESC LIMIT 6) t),2),0),
    'm12', coalesce(round((SELECT avg(fat) FROM mensal),2),0)
  ) INTO v_medias;

  v_resumo := v_resumo || jsonb_build_object('estornos', public._estornos_total(p_from, p_to));
  v_resumo := v_resumo || jsonb_build_object('faturamento_antes_estornos', (v_resumo->>'faturamento_final')::numeric + (v_resumo->>'estornos')::numeric);
  RETURN jsonb_build_object('ok', true, 'linhas', public.faturamento_por_linha(p_from,p_to)->'linhas', 'resumo', v_resumo, 'anterior', v_anterior,
    'por_dia', v_por_dia, 'por_semana', v_por_semana, 'por_mes', v_por_mes, 'medias', v_medias);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.relatorios_rentabilidade(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_por_servico jsonb;
  v_por_marca jsonb;
  v_por_tecnico jsonb;
BEGIN
  IF NOT (public.has_permission(auth.uid(), 'relatorios_rentabilidade', 'visualizar')
       OR public.has_permission(auth.uid(), 'relatorios', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Sem permissão para relatórios de rentabilidade.');
  END IF;

  -- Base por OS: receita do caixa, custos, comissões e tipo de serviço dominante da produção validada
  CREATE TEMPORARY TABLE IF NOT EXISTS tmp_rel_os ON COMMIT DROP AS
    WITH rec AS (
      SELECT l.os_ref AS os, round(sum(l.receita_liquida),2) AS receita
      FROM public._caixa_receitas_liquidas(p_from, p_to) l
      WHERE l.os_ref IS NOT NULL
      GROUP BY l.os_ref
    ),
    cus AS (
      SELECT * FROM public.relatorios_custos_por_os(p_from, p_to)
    ),
    com AS (
      SELECT cm.os, round(sum(cm.valor_final),2) AS comissao
      FROM public.comissoes cm
      WHERE cm.status <> 'cancelada' AND cm.data_referencia BETWEEN p_from AND p_to
      GROUP BY cm.os
    ),
    tipo AS (
      SELECT DISTINCT ON (p.os) p.os, coalesce(t.nome, 'Outros') AS tipo,
        upper(coalesce(nullif(trim(p.marca_tv),''), 'Não informada')) AS marca
      FROM public.producao_tecnica p
      LEFT JOIN public.tipos_servico_tecnico t ON t.id = p.tipo_servico_id
      WHERE p.status = 'validado'
      ORDER BY p.os, p.data_execucao DESC
    )
    SELECT rec.os, rec.receita, coalesce(cus.custo,0) AS custo, coalesce(com.comissao,0) AS comissao,
      coalesce(tipo.tipo, 'Sem produção validada') AS tipo,
      coalesce(tipo.marca, 'Não informada') AS marca
    FROM rec
    LEFT JOIN cus ON cus.os = rec.os
    LEFT JOIN com ON com.os = rec.os
    LEFT JOIN tipo ON tipo.os = rec.os;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'categoria', tipo, 'quantidade', qtd, 'receita', rec, 'custos', cus, 'comissao', com,
    'margem', rec - cus - com,
    'margem_pct', CASE WHEN rec > 0 THEN round((rec - cus - com) / rec * 100, 2) END
  ) ORDER BY (rec - cus - com) DESC), '[]'::jsonb)
  INTO v_por_servico FROM (
    SELECT tipo, count(*) AS qtd, round(sum(receita),2) AS rec, round(sum(custo),2) AS cus, round(sum(comissao),2) AS com
    FROM tmp_rel_os GROUP BY tipo
  ) s;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'categoria', marca, 'quantidade', qtd, 'receita', rec, 'custos', cus, 'comissao', com,
    'margem', rec - cus - com,
    'margem_pct', CASE WHEN rec > 0 THEN round((rec - cus - com) / rec * 100, 2) END
  ) ORDER BY (rec - cus - com) DESC), '[]'::jsonb)
  INTO v_por_marca FROM (
    SELECT marca, count(*) AS qtd, round(sum(receita),2) AS rec, round(sum(custo),2) AS cus, round(sum(comissao),2) AS com
    FROM tmp_rel_os GROUP BY marca
  ) s;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'categoria', t.tecnico, 'quantidade', t.validados, 'receita', t.receita_associada,
    'custos', t.custos, 'comissao', t.comissao, 'margem', t.margem,
    'margem_pct', CASE WHEN t.receita_associada > 0 THEN round(t.margem / t.receita_associada * 100, 2) END
  ) ORDER BY t.margem DESC), '[]'::jsonb)
  INTO v_por_tecnico
  FROM (
    SELECT (x->>'tecnico')::text AS tecnico, (x->>'validados')::int AS validados,
      (x->>'receita_associada')::numeric AS receita_associada,
      (x->>'custos')::numeric AS custos, (x->>'comissao')::numeric AS comissao,
      (x->>'margem')::numeric AS margem
    FROM jsonb_array_elements(coalesce(public.relatorios_tecnicos(p_from, p_to)->'tecnicos','[]'::jsonb)) x
  ) t;

  DROP TABLE IF EXISTS tmp_rel_os;

  RETURN jsonb_build_object(
    'ok', true,
    'por_servico', v_por_servico,
    'por_marca', v_por_marca,
    'por_tecnico', v_por_tecnico
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.relatorios_planejamento()
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cfg jsonb;
  v_f_cons numeric := 1.0;
  v_f_base numeric := 1.05;
  v_f_agr numeric := 1.15;
  v_medias jsonb;
  v_projecao jsonb;
  v_tecnicos jsonb;
  v_marcas jsonb;
  v_servicos jsonb;
  v_modelos jsonb;
  v_alertas jsonb := '[]'::jsonb;
  v_media3 numeric;
  v_media6 numeric;
  v_media12 numeric;
  v_mes_atual_fat numeric;
  v_cresc numeric;
  v_proj_servicos numeric;
  v_snapshots jsonb;
BEGIN
  IF NOT (public.has_permission(auth.uid(), 'relatorios_planejamento', 'visualizar')
       OR public.has_permission(auth.uid(), 'relatorios', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Sem permissão para planejamento.');
  END IF;

  SELECT value INTO v_cfg FROM public.settings WHERE key = 'planejamento';
  v_f_cons := coalesce((v_cfg->>'cenario_conservador')::numeric, 1.0);
  v_f_base := coalesce((v_cfg->>'cenario_base')::numeric, 1.05);
  v_f_agr := coalesce((v_cfg->>'cenario_agressivo')::numeric, 1.15);

  -- Histórico mensal de faturamento (últimos 12 meses fechados + mês corrente parcial)
  CREATE TEMPORARY TABLE IF NOT EXISTS tmp_plan_mensal ON COMMIT DROP AS
    SELECT date_trunc('month', l.data_lancamento)::date AS mes,
      round(sum(l.valor_final),2) AS faturamento,
      round(sum(l.receita_liquida),2) AS receita_liquida,
      count(distinct l.os) FILTER (WHERE l.os IS NOT NULL) AS os_qtd
    FROM public._caixa_receitas_liquidas((date_trunc('month', now())::date - interval '12 months')::date, date '2999-12-31') l
    GROUP BY 1;

  SELECT round(coalesce(avg(faturamento) FILTER (WHERE rn <= 3),0),2),
         round(coalesce(avg(faturamento) FILTER (WHERE rn <= 6),0),2),
         round(coalesce(avg(faturamento),0),2)
    INTO v_media3, v_media6, v_media12
  FROM (SELECT faturamento, row_number() OVER (ORDER BY mes DESC) AS rn FROM tmp_plan_mensal) t;

  SELECT coalesce(faturamento,0) INTO v_mes_atual_fat
  FROM tmp_plan_mensal WHERE mes = date_trunc('month', now())::date;
  v_mes_atual_fat := coalesce(v_mes_atual_fat, 0);

  -- Crescimento médio m/m dos últimos 6 meses
  SELECT round(coalesce(avg(var),0),2) INTO v_cresc FROM (
    SELECT CASE WHEN lag(faturamento) OVER (ORDER BY mes) > 0
      THEN (faturamento - lag(faturamento) OVER (ORDER BY mes)) / lag(faturamento) OVER (ORDER BY mes) * 100 END AS var
    FROM tmp_plan_mensal ORDER BY mes DESC LIMIT 6
  ) v WHERE var IS NOT NULL;
  v_cresc := coalesce(v_cresc, 0);

  SELECT jsonb_build_object(
    'media_3m', v_media3, 'media_6m', v_media6, 'media_12m', v_media12,
    'mes_atual_parcial', v_mes_atual_fat,
    'crescimento_medio_pct', v_cresc,
    'melhor_mes', (SELECT jsonb_build_object('mes', mes, 'faturamento', faturamento) FROM tmp_plan_mensal ORDER BY faturamento DESC LIMIT 1),
    'pior_mes', (SELECT jsonb_build_object('mes', mes, 'faturamento', faturamento) FROM tmp_plan_mensal WHERE faturamento > 0 ORDER BY faturamento LIMIT 1)
  ) INTO v_medias;

  -- Projeção de serviços (média 3m × crescimento)
  SELECT round(coalesce(avg(qtd),0) * (1 + greatest(v_cresc,0) / 100))
    INTO v_proj_servicos
  FROM (
    SELECT count(*) AS qtd FROM public.producao_tecnica
    WHERE status = 'validado'
      AND data_execucao >= date_trunc('month', now())::date - interval '3 months'
    GROUP BY date_trunc('month', data_execucao)
  ) s;
  v_proj_servicos := coalesce(v_proj_servicos, 0);

  SELECT jsonb_build_object(
    'projecao_base', round(v_media3 * (1 + v_cresc / 100), 2),
    'cenarios', jsonb_build_object(
      'conservador', round(v_media3 * v_f_cons, 2),
      'base', round(v_media3 * (1 + v_cresc / 100) * v_f_base, 2),
      'agressivo', round(v_media3 * (1 + v_cresc / 100) * v_f_agr, 2),
      'fatores', jsonb_build_object('conservador', v_f_cons, 'base', v_f_base, 'agressivo', v_f_agr)
    ),
    'faixa_sugerida', jsonb_build_object(
      'min', round(v_media3 * v_f_cons, 2),
      'max', round(v_media3 * (1 + v_cresc / 100) * v_f_agr, 2)
    ),
    'projecao_servicos', v_proj_servicos
  ) INTO v_projecao;

  -- Planejamento por técnico
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'tecnico', tecnico, 'media_3m', media_3m, 'melhor_mes', melhor, 'atual', atual,
    'ticket_medio', ticket, 'servicos_media', servicos_media
  ) ORDER BY media_3m DESC), '[]'::jsonb)
  INTO v_tecnicos FROM (
    SELECT pr.full_name AS tecnico,
      round(coalesce(avg(m.val) FILTER (WHERE m.rn <= 3),0),2) AS media_3m,
      round(coalesce(max(m.val),0),2) AS melhor,
      round(coalesce(sum(m.val) FILTER (WHERE m.mes = date_trunc('month', now())::date),0),2) AS atual,
      round(coalesce(sum(m.val) / nullif(sum(m.qtd),0),0),2) AS ticket,
      round(coalesce(avg(m.qtd),0),1) AS servicos_media
    FROM (
      SELECT p.tecnico_id, date_trunc('month', p.data_execucao)::date AS mes,
        sum(p.valor_servico) AS val, count(*) AS qtd,
        row_number() OVER (PARTITION BY p.tecnico_id ORDER BY date_trunc('month', p.data_execucao) DESC) AS rn
      FROM public.producao_tecnica p
      WHERE p.status = 'validado'
        AND p.data_execucao >= date_trunc('month', now())::date - interval '12 months'
      GROUP BY p.tecnico_id, 2
    ) m
    JOIN public.profiles pr ON pr.id = m.tecnico_id
    GROUP BY pr.full_name
  ) t;

  -- Participação histórica de marcas (12m) × projeção de serviços
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'marca', marca, 'participacao_pct', pct, 'media_mensal', media_mensal,
    'projecao_servicos', round(pct / 100 * v_proj_servicos)
  ) ORDER BY pct DESC), '[]'::jsonb)
  INTO v_marcas FROM (
    SELECT upper(coalesce(nullif(trim(p.marca_tv),''), 'Não informada')) AS marca,
      round(count(*)::numeric / nullif(sum(count(*)) OVER (),0) * 100, 2) AS pct,
      round(count(*)::numeric / greatest((SELECT count(distinct date_trunc('month', p2.data_execucao))
        FROM public.producao_tecnica p2 WHERE p2.status='validado'
        AND p2.data_execucao >= date_trunc('month', now())::date - interval '3 months'),1), 1) AS media_mensal
    FROM public.producao_tecnica p
    WHERE p.status = 'validado'
      AND p.data_execucao >= date_trunc('month', now())::date - interval '3 months'
    GROUP BY 1
  ) s;

  -- Média mensal por tipo de serviço (referência para estoque/peças)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'tipo', tipo, 'media_mensal', media_mensal, 'total_3m', total
  ) ORDER BY media_mensal DESC), '[]'::jsonb)
  INTO v_servicos FROM (
    SELECT coalesce(t.nome,'Outros') AS tipo, count(*) AS total,
      round(count(*)::numeric / greatest((SELECT count(distinct date_trunc('month', p2.data_execucao))
        FROM public.producao_tecnica p2 WHERE p2.status='validado'
        AND p2.data_execucao >= date_trunc('month', now())::date - interval '3 months'),1), 1) AS media_mensal
    FROM public.producao_tecnica p
    LEFT JOIN public.tipos_servico_tecnico t ON t.id = p.tipo_servico_id
    WHERE p.status = 'validado'
      AND p.data_execucao >= date_trunc('month', now())::date - interval '3 months'
    GROUP BY 1
  ) s;

  -- Média mensal por modelo (somente amostra significativa: >= 3 ocorrências)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'modelo', modelo, 'marca', marca, 'media_mensal', media_mensal, 'total_3m', total
  ) ORDER BY media_mensal DESC), '[]'::jsonb)
  INTO v_modelos FROM (
    SELECT coalesce(nullif(trim(p.modelo_tv),''), 'Não informado') AS modelo,
      upper(coalesce(nullif(trim(p.marca_tv),''), '?')) AS marca, count(*) AS total,
      round(count(*)::numeric / greatest((SELECT count(distinct date_trunc('month', p2.data_execucao))
        FROM public.producao_tecnica p2 WHERE p2.status='validado'
        AND p2.data_execucao >= date_trunc('month', now())::date - interval '3 months'),1), 1) AS media_mensal
    FROM public.producao_tecnica p
    WHERE p.status = 'validado'
      AND p.data_execucao >= date_trunc('month', now())::date - interval '3 months'
    GROUP BY 1, 2
    HAVING count(*) >= 3
  ) s;

  -- Alertas de planejamento (interpretação estatística simples)
  IF v_media3 > 0 AND v_mes_atual_fat > 0 AND v_mes_atual_fat < v_media3 * 0.7 THEN
    v_alertas := v_alertas || jsonb_build_object('tipo','faturamento_abaixo_media','texto',
      'Faturamento do mês corrente está abaixo de 70% da média dos últimos 3 meses.');
  END IF;
  IF v_cresc < -5 THEN
    v_alertas := v_alertas || jsonb_build_object('tipo','tendencia_queda','texto',
      'Tendência de queda: crescimento médio de ' || v_cresc || '% nos últimos meses.');
  END IF;
  IF (SELECT count(*) FROM tmp_plan_mensal) < 3 THEN
    v_alertas := v_alertas || jsonb_build_object('tipo','amostra_pequena','texto',
      'Dados insuficientes para análise confiável: menos de 3 meses de histórico.');
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'competencia', competencia, 'faturamento', faturamento, 'receita_liquida', receita_liquida,
    'os', os_faturadas, 'ticket_medio', ticket_medio, 'resultado', resultado
  ) ORDER BY competencia DESC), '[]'::jsonb)
  INTO v_snapshots FROM public.relatorios_snapshots;

  DROP TABLE IF EXISTS tmp_plan_mensal;

  RETURN jsonb_build_object(
    'ok', true,
    'medias', v_medias,
    'projecao', v_projecao,
    'tecnicos', v_tecnicos,
    'marcas', v_marcas,
    'servicos', v_servicos,
    'modelos', v_modelos,
    'alertas', v_alertas,
    'snapshots', v_snapshots
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.dre_gerencial(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE linhas jsonb; g text; x jsonb; total jsonb:='{}'; bruto numeric(12,2):=0; descs numeric(12,2):=0; taxas numeric(12,2):=0; liquida numeric(12,2):=0; custos numeric(12,2):=0; tecnicas numeric(12,2):=0; entregas numeric(12,2):=0; despesas_linha numeric(12,2):=0; custo numeric(12,2); tecnica numeric(12,2):=0; entrega numeric(12,2):=0; dl numeric(12,2); margem numeric(12,2):=0; ml numeric(12,2); fixa numeric(12,2); variavel numeric(12,2); folha numeric(12,2); trib numeric(12,2); resultado numeric(12,2); pct numeric; reconhecimento text; desconhecido numeric(12,2); legado record; est numeric(12,2):=0; est_sem numeric(12,2):=0;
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
   bruto:=bruto+(x->>'faturamento_bruto')::numeric; descs:=descs+(x->>'descontos')::numeric; taxas:=taxas+(x->>'taxas_recebimento')::numeric; liquida:=liquida+(x->>'receita_liquida')::numeric; custos:=custos+custo; tecnicas:=tecnicas+tecnica; entregas:=entregas+entrega; despesas_linha:=despesas_linha+dl; margem:=margem+ml; est:=est+coalesce((x->>'estornos')::numeric,0);
 END LOOP;
 -- Legacy unclassified revenue is disclosed, never silently assigned to a line.
 SELECT coalesce(sum(l.valor_bruto),0) b,coalesce(sum(l.desconto),0)d,coalesce(sum(l.taxas_total),0)t,coalesce(sum(l.receita_liquida),0)r,coalesce(sum(l.valor_final),0)f INTO legado FROM public.caixa_lancamentos l WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL AND l.grupo_receita IS NULL AND l.data_lancamento BETWEEN p_from AND p_to;
 bruto:=bruto+legado.b; descs:=descs+legado.d; taxas:=taxas+legado.t; est_sem:=(public._estornos_linhas(p_from,p_to)->>'sem_classificacao')::numeric; est:=est+est_sem; liquida:=liquida+legado.r-est_sem; margem:=margem+legado.r-est_sem; desconhecido:=legado.f-est_sem;
 SELECT coalesce(sum(d.valor)FILTER(WHERE d.natureza='fixa'),0),coalesce(sum(d.valor)FILTER(WHERE d.natureza='variavel' AND (d.linha_negocio IS NULL OR d.linha_negocio='geral') AND d.custo_os_id IS NULL),0) INTO fixa,variavel FROM public.despesas d WHERE d.status<>'cancelada' AND d.competencia BETWEEN p_from AND p_to;
 SELECT coalesce(sum(p.valor),0) INTO folha FROM public.folha_pagamentos p JOIN public.folha_competencias fc ON fc.id=p.competencia_id WHERE fc.competencia BETWEEN p_from AND p_to;
 SELECT coalesce(sum(t.valor),0) INTO trib FROM public.tributos t WHERE t.status IN ('previsto','confirmado','pago') AND t.competencia BETWEEN date_trunc('month',p_from)::date AND date_trunc('month',p_to)::date;
 resultado:=margem-fixa-variavel-folha-trib; pct:=CASE WHEN liquida>0 THEN margem/liquida*100 END;
 total:=jsonb_build_object('faturamento_bruto',bruto,'descontos',descs,'valor_antes_estornos',bruto-descs,'estornos',est,'valor_final',bruto-descs-est,'taxas_recebimento',taxas,'receita_liquida',liquida,'custos_diretos',custos,'comissoes_tecnicas',tecnicas,'comissoes_entrega',entregas,'comissoes',tecnicas+entregas,'despesas_variaveis_linha',despesas_linha,'margem_contribuicao',margem,'margem_contribuicao_percentual',round(pct,4));
 RETURN total||jsonb_build_object('ok',true,'linhas',linhas,'total',total,'receita_sem_classificacao',desconhecido,'comissoes_total',tecnicas+entregas,'comissao_sobre_receita',CASE WHEN liquida>0 THEN round((tecnicas+entregas)/liquida*100,2) ELSE 0 END,'desconto_sobre_faturamento',CASE WHEN bruto>0 THEN round(descs/bruto*100,2) ELSE 0 END,'tributos',trib,'despesas_operacionais',fixa+variavel,'despesas_fixas',fixa,'despesas_variaveis',variavel,'folha_gerencial',folha,'resultado_operacional',resultado,'margem_operacional',CASE WHEN liquida>0 THEN round(resultado/liquida*100,2) ELSE 0 END,'ponto_equilibrio',CASE WHEN pct>0 THEN round(fixa/(pct/100),2) END,'reconhecimento_entrega',reconhecimento);
END $function$
;

CREATE OR REPLACE FUNCTION public._resumo_calcular(p_inicio timestamp with time zone, p_fim timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  d_ini date := (p_inicio AT TIME ZONE 'America/Manaus')::date;
  d_fim date := (p_fim AT TIME ZONE 'America/Manaus')::date;
  v_dias int; r jsonb := '{}'::jsonb; v jsonb; v_mes_ini date; v_meta record;
BEGIN
  SELECT count(*) INTO v_dias FROM generate_series(d_ini, d_fim - 1, interval '1 day') g WHERE extract(dow from g) <> 0;
  v_dias := greatest(v_dias,1);

  SELECT jsonb_build_object(
    'total', count(*),
    'atendidos', count(*) FILTER (WHERE c.status='concluida'),
    'cancelados', count(*) FILTER (WHERE c.status='cancelada'),
    'pendentes', count(*) FILTER (WHERE c.status NOT IN ('concluida','cancelada')),
    'media_dia', round(count(*)::numeric / v_dias, 1),
    'dias_atendimento', v_dias,
    'sem_origem', count(*) FILTER (WHERE c.origem_id IS NULL),
    'por_origem', coalesce((SELECT jsonb_agg(jsonb_build_object('origem', x.nome, 'total', x.t) ORDER BY x.t DESC) FROM (
        SELECT coalesce(o.nome,'Não informada') nome, count(*) t FROM coletas_solicitacoes c2 LEFT JOIN origens_cliente o ON o.id=c2.origem_id
        WHERE c2.deleted_at IS NULL AND c2.created_at >= p_inicio AND c2.created_at < p_fim GROUP BY 1) x), '[]'::jsonb)
  ) INTO v FROM coletas_solicitacoes c WHERE c.deleted_at IS NULL AND c.created_at >= p_inicio AND c.created_at < p_fim;
  r := r || jsonb_build_object('leads', v);

  SELECT jsonb_build_object(
    'informadas', count(*) FILTER (WHERE f.entradas IS NOT NULL) > 0,
    'total', sum(f.entradas),
    'semanas', count(*),
    'fonte', string_agg(DISTINCT f.entradas_fonte, ', ')
  ) INTO v FROM fechamentos_operacionais_semanais f WHERE f.inicio_periodo >= d_ini AND f.inicio_periodo < d_fim;
  r := r || jsonb_build_object('entradas', v);

  SELECT jsonb_build_object(
    'enviados', count(*) FILTER (WHERE enviado_em >= p_inicio AND enviado_em < p_fim),
    'validados', count(*) FILTER (WHERE validado_em >= p_inicio AND validado_em < p_fim AND status='validado'),
    'rejeitados', count(*) FILTER (WHERE status IN ('rejeitado','correcao_solicitada') AND updated_at >= p_inicio AND updated_at < p_fim),
    'aguardando_validacao_corte', count(*) FILTER (WHERE enviado_em < p_fim AND (validado_em IS NULL OR validado_em >= p_fim) AND status NOT IN ('cancelado','rascunho','rejeitado')),
    'aguardando_mais_48h', count(*) FILTER (WHERE status='enviado_validacao' AND enviado_em < p_fim - interval '48 hours')
  ) INTO v FROM producao_tecnica;
  r := r || jsonb_build_object('laboratorio', v);

  SELECT jsonb_build_object(
    'coletas_agendadas', count(*) FILTER (WHERE tipo='coleta' AND data_agendada >= d_ini AND data_agendada < d_fim),
    'coletas_realizadas', count(*) FILTER (WHERE tipo='coleta' AND status='concluida' AND concluido_em >= p_inicio AND concluido_em < p_fim),
    'entregas_agendadas', count(*) FILTER (WHERE tipo='entrega' AND data_agendada >= d_ini AND data_agendada < d_fim),
    'entregas_realizadas', count(*) FILTER (WHERE tipo='entrega' AND status='concluida' AND concluido_em >= p_inicio AND concluido_em < p_fim),
    'nao_realizadas', count(*) FILTER (WHERE nao_realizada_em >= p_inicio AND nao_realizada_em < p_fim),
    'vencidas_corte', count(*) FILTER (WHERE data_agendada < d_fim AND created_at < p_fim AND (concluido_em IS NULL OR concluido_em >= p_fim) AND (cancelado_em IS NULL OR cancelado_em >= p_fim)),
    'aguardando_coleta_corte', count(*) FILTER (WHERE tipo='coleta' AND created_at < p_fim AND (concluido_em IS NULL OR concluido_em >= p_fim) AND (cancelado_em IS NULL OR cancelado_em >= p_fim)),
    'aguardando_entrega_corte', count(*) FILTER (WHERE tipo='entrega' AND created_at < p_fim AND (concluido_em IS NULL OR concluido_em >= p_fim) AND (cancelado_em IS NULL OR cancelado_em >= p_fim)),
    'sem_motorista_corte', count(*) FILTER (WHERE motorista_id IS NULL AND created_at < p_fim AND (concluido_em IS NULL OR concluido_em >= p_fim) AND (cancelado_em IS NULL OR cancelado_em >= p_fim)),
    'por_motorista', coalesce((SELECT jsonb_agg(jsonb_build_object('motorista', x.nome, 'realizadas', x.t) ORDER BY x.t DESC) FROM (
        SELECT coalesce(p.full_name, 'Não registrado') nome, count(*) t FROM coletas_solicitacoes c2 LEFT JOIN profiles p ON p.id=c2.motorista_id
        WHERE c2.deleted_at IS NULL AND c2.status='concluida' AND c2.concluido_em >= p_inicio AND c2.concluido_em < p_fim GROUP BY 1) x), '[]'::jsonb)
  ) INTO v FROM coletas_solicitacoes WHERE deleted_at IS NULL;
  r := r || jsonb_build_object('logistica', v);

  SELECT jsonb_build_object(
    'abertas', count(*),
    'mais_15_dias', count(*) FILTER (WHERE data_entrada IS NOT NULL AND d_fim - data_entrada > 15),
    'sem_data_entrada', count(*) FILTER (WHERE data_entrada IS NULL),
    'por_motivo', coalesce((SELECT jsonb_agg(jsonb_build_object('motivo', x.nome, 'total', x.t) ORDER BY x.t DESC) FROM (
        SELECT m.nome, count(*) t FROM pendencias_operacionais p2 JOIN motivos_pendencia m ON m.id=p2.motivo_id
        WHERE p2.status='aberta' AND p2.created_at < p_fim GROUP BY 1) x), '[]'::jsonb)
  ) INTO v FROM pendencias_operacionais WHERE status='aberta' AND created_at < p_fim;
  r := r || jsonb_build_object('bloqueios', v);

  SELECT jsonb_build_object('abertas', count(*) FILTER (WHERE status='aberta' AND created_at < p_fim),
    'vencidas', count(*) FILTER (WHERE status='aberta' AND prazo IS NOT NULL AND prazo < d_fim),
    'resolvidas_periodo', count(*) FILTER (WHERE resolvido_em >= p_inicio AND resolvido_em < p_fim))
  INTO v FROM decisoes_pendentes;
  r := r || jsonb_build_object('decisoes', v);

  SELECT jsonb_build_object(
    'faturamento_total', coalesce(sum(valor_final),0),
    'servicos', coalesce(sum(valor_final) FILTER (WHERE grupo_receita='servicos'),0),
    'acessorios', coalesce(sum(valor_final) FILTER (WHERE grupo_receita='acessorios'),0),
    'venda_tv', coalesce(sum(valor_final) FILTER (WHERE grupo_receita='venda_tv'),0),
    'sem_categoria', coalesce(sum(valor_final) FILTER (WHERE grupo_receita IS NULL),0),
    'lancamentos', coalesce(sum(lanc),0),
    'estornos', public._estornos_total(d_ini, d_fim - 1)
  ) INTO v FROM public._caixa_receitas_liquidas(d_ini, d_fim - 1);
  r := r || jsonb_build_object('financeiro', v);

  v_mes_ini := date_trunc('month', (d_fim - 1))::date;
  SELECT * INTO v_meta FROM metas_empresa WHERE tipo='faturamento' AND status IN ('ativa','planejada','concluida')
    AND data_inicio <= d_fim - 1 AND data_fim >= d_fim - 1 ORDER BY principal DESC, valor_alvo LIMIT 1;
  r := r || jsonb_build_object('metas', jsonb_build_object(
    'mes_inicio', v_mes_ini,
    'meta_servicos', v_meta.valor_alvo,
    'meta_nome', v_meta.nome,
    'servicos_mes', (SELECT coalesce(sum(valor_final),0) FROM public._caixa_receitas_liquidas(v_mes_ini, d_fim - 1) WHERE grupo_receita='servicos'),
    'faturamento_mes', (SELECT coalesce(sum(valor_final),0) FROM public._caixa_receitas_liquidas(v_mes_ini, d_fim - 1))
  ));

  r := r || jsonb_build_object('prazo_orcamento', jsonb_build_object('disponivel', false,
    'motivo', 'Horário de recebimento da TV e de envio do orçamento ao cliente não são registrados neste sistema (ficam no INFOR OS).'));
  RETURN r;
END $function$
;

CREATE OR REPLACE FUNCTION public.modo_tv_indicadores(p_ref date DEFAULT ((now() AT TIME ZONE 'America/Manaus'::text))::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_ini date;
  v_fim date;
  v_dias_total int;
  v_dias_decorridos int;
  v_dias_restantes int;
  v_fat numeric;
  v_liq numeric;
  v_os int;
  v_prev_fat numeric;
  v_prev_ini date;
  v_prev_fim date;
  v_meta record;
  v_realizado numeric;
  v_ritmo_atual numeric;
  v_ritmo_necessario numeric;
  v_projecao numeric;
  v_status text;
  v_sem_ini date;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NAO_AUTENTICADO');
  END IF;
  IF NOT (public.has_role(v_uid, 'administrador') OR public.has_permission(v_uid, 'modo_tv', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;

  v_ini := date_trunc('month', p_ref)::date;
  v_fim := (v_ini + interval '1 month - 1 day')::date;
  v_dias_total := v_fim - v_ini + 1;
  v_dias_decorridos := p_ref - v_ini + 1;
  v_dias_restantes := greatest(v_fim - p_ref, 0);
  v_sem_ini := date_trunc('week', p_ref)::date;

  -- Faturamento do mês (Caixa Diário, lançamentos ativos)
  SELECT coalesce(sum(l.valor_final), 0), coalesce(sum(l.receita_liquida), 0), count(DISTINCT l.os)
  INTO v_fat, v_liq, v_os
  FROM public._caixa_receitas_liquidas(v_ini, p_ref) l;

  -- Mesmo período do mês anterior
  v_prev_ini := (v_ini - interval '1 month')::date;
  v_prev_fim := least(v_prev_ini + (v_dias_decorridos - 1), (v_ini - 1));
  SELECT coalesce(sum(l.valor_final), 0) INTO v_prev_fat
  FROM public._caixa_receitas_liquidas(v_prev_ini, v_prev_fim) l;

  -- Meta principal do período
  SELECT m.id, m.nome, m.tipo, m.valor_alvo, m.data_inicio, m.data_fim
  INTO v_meta
  FROM public.metas_empresa m
  WHERE m.principal AND m.linha_negocio IS NULL AND m.status IN ('planejada', 'ativa')
    AND m.data_inicio <= v_fim AND m.data_fim >= v_ini
  ORDER BY m.data_inicio DESC
  LIMIT 1;

  v_realizado := NULL;
  IF v_meta.id IS NOT NULL THEN
    v_realizado := public.metas_realizado(v_meta.tipo, greatest(v_meta.data_inicio, v_ini), least(v_meta.data_fim, p_ref));
  END IF;

  v_ritmo_atual := round(coalesce(v_realizado, v_fat) / greatest(v_dias_decorridos, 1), 2);
  v_projecao := round(v_ritmo_atual * v_dias_total, 2);
  v_ritmo_necessario := CASE
    WHEN v_meta.valor_alvo IS NOT NULL AND v_dias_restantes > 0
      THEN round(greatest(v_meta.valor_alvo - coalesce(v_realizado, v_fat), 0) / v_dias_restantes, 2)
    ELSE 0
  END;
  v_status := CASE
    WHEN v_meta.valor_alvo IS NULL THEN 'sem_meta'
    WHEN v_projecao >= v_meta.valor_alvo THEN 'acima'
    WHEN v_projecao >= v_meta.valor_alvo * 0.95 THEN 'no_ritmo'
    ELSE 'atencao'
  END;

  RETURN jsonb_build_object(
    'ok', true, 'metas_linhas', public.metas_por_linha(p_ref),
    'referencia', p_ref,
    'mes', jsonb_build_object(
      'inicio', v_ini, 'fim', v_fim,
      'dias_total', v_dias_total, 'dias_decorridos', v_dias_decorridos, 'dias_restantes', v_dias_restantes
    ),
    'faturamento', jsonb_build_object(
      'mes', v_fat,
      'receita_liquida', v_liq,
      'os', v_os,
      'ticket_medio', CASE WHEN v_os > 0 THEN round(v_fat / v_os, 2) ELSE 0 END,
      'mes_anterior_mesmo_periodo', v_prev_fat,
      'evolucao_pct', CASE WHEN v_prev_fat > 0 THEN round((v_fat - v_prev_fat) / v_prev_fat * 100, 1) ELSE NULL END
    ),
    'meta', CASE WHEN v_meta.id IS NULL THEN NULL ELSE jsonb_build_object(
      'nome', v_meta.nome,
      'tipo', v_meta.tipo,
      'valor', v_meta.valor_alvo,
      'realizado', coalesce(v_realizado, 0),
      'percentual', CASE WHEN v_meta.valor_alvo > 0 THEN round(coalesce(v_realizado, 0) / v_meta.valor_alvo * 100, 1) ELSE 0 END,
      'faltante', greatest(v_meta.valor_alvo - coalesce(v_realizado, 0), 0)
    ) END,
    'ritmo', jsonb_build_object(
      'atual', v_ritmo_atual,
      'necessario', v_ritmo_necessario,
      'projecao', v_projecao,
      'status', v_status
    ),
    'producao', jsonb_build_object(
      'hoje', (SELECT count(*) FROM public.producao_tecnica p WHERE p.status = 'validado' AND p.data_execucao = p_ref),
      'semana', (SELECT count(*) FROM public.producao_tecnica p WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_sem_ini AND p_ref),
      'mes', (SELECT count(*) FROM public.producao_tecnica p WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_ini AND p_ref)
    ),
    'tecnicos', (
      SELECT coalesce(jsonb_agg(t ORDER BY t.validados_mes DESC, t.valor_mes DESC), '[]'::jsonb)
      FROM (
        SELECT
          pr.id AS tecnico_id,
          pr.full_name AS tecnico,
          count(p.id) AS validados_mes,
          coalesce(sum(p.valor_servico), 0) AS valor_mes,
          (
            SELECT jsonb_build_object('tipo', mt.tipo_meta, 'valor', mt.valor_meta, 'quantidade', mt.quantidade_meta)
            FROM public.metas_tecnicos mt
            WHERE mt.tecnico_id = pr.id AND mt.ativo AND mt.status = 'ativa'
              AND mt.inicio <= v_fim AND mt.fim >= v_ini
            ORDER BY (mt.tipo_meta = 'faturamento') DESC, mt.inicio DESC
            LIMIT 1
          ) AS meta
        FROM public.producao_tecnica p
        JOIN public.profiles pr ON pr.id = p.tecnico_id
        WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_ini AND p_ref
        GROUP BY pr.id, pr.full_name
      ) t
    ),
    'ranking', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('tecnico', r.tecnico, 'valor', r.valor, 'servicos', r.servicos) ORDER BY r.valor DESC), '[]'::jsonb)
      FROM (
        SELECT pr.full_name AS tecnico, coalesce(sum(p.valor_servico), 0) AS valor, count(*) AS servicos
        FROM public.producao_tecnica p
        JOIN public.profiles pr ON pr.id = p.tecnico_id
        WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_ini AND p_ref
        GROUP BY pr.full_name
        ORDER BY valor DESC
        LIMIT 5
      ) r
    ),
    'tipos_servico', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('tipo', s.tipo, 'quantidade', s.quantidade, 'pct', s.pct) ORDER BY s.quantidade DESC), '[]'::jsonb)
      FROM (
        SELECT coalesce(ts.nome, p.servico_executado) AS tipo,
               count(*) AS quantidade,
               round(count(*) * 100.0 / nullif(sum(count(*)) OVER (), 0), 1) AS pct
        FROM public.producao_tecnica p
        LEFT JOIN public.tipos_servico_tecnico ts ON ts.id = p.tipo_servico_id
        WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_ini AND p_ref
        GROUP BY 1
      ) s
    ),
    'marcas', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('marca', m.marca, 'quantidade', m.quantidade) ORDER BY m.quantidade DESC), '[]'::jsonb)
      FROM (
        SELECT upper(coalesce(nullif(public.normalizar_marca(p.marca_tv), ''), 'Não informada')) AS marca, count(*) AS quantidade
        FROM public.producao_tecnica p
        WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_ini AND p_ref
        GROUP BY 1
        ORDER BY 2 DESC
        LIMIT 8
      ) m
    ),
    'destaque_semana', jsonb_build_object(
      'producao', (
        SELECT jsonb_build_object('tecnico', pr.full_name, 'valor', coalesce(sum(p.valor_servico), 0), 'servicos', count(*))
        FROM public.producao_tecnica p JOIN public.profiles pr ON pr.id = p.tecnico_id
        WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_sem_ini AND p_ref
        GROUP BY pr.full_name ORDER BY coalesce(sum(p.valor_servico), 0) DESC, count(*) DESC LIMIT 1
      ),
      'validacao', (
        SELECT jsonb_build_object('tecnico', x.tecnico, 'indice', x.indice, 'enviados', x.enviados)
        FROM (
          SELECT pr.full_name AS tecnico,
                 count(*) FILTER (WHERE p.status IN ('validado', 'rejeitado')) AS enviados,
                 round(count(*) FILTER (WHERE p.status = 'validado') * 100.0 / nullif(count(*) FILTER (WHERE p.status IN ('validado','rejeitado')), 0), 1) AS indice
          FROM public.producao_tecnica p JOIN public.profiles pr ON pr.id = p.tecnico_id
          WHERE p.data_execucao BETWEEN v_sem_ini AND p_ref
          GROUP BY pr.full_name
          HAVING count(*) FILTER (WHERE p.status IN ('validado', 'rejeitado')) >= 3
          ORDER BY 2 DESC
        ) x LIMIT 1
      )
    ),
    'config', (SELECT s.value FROM public.settings s WHERE s.key = 'modo_tv')
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rel_origens(p_ini date, p_fim date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v jsonb;
BEGIN
  IF NOT (public.has_permission(auth.uid(), 'relatorios', 'visualizar')
          OR public.has_permission(auth.uid(), 'relatorios_faturamento', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'sem_permissao', 'message', 'Sem permissão para ver este relatório.');
  END IF;

  WITH atend AS (
    SELECT s.id, s.whatsapp, s.created_at,
           coalesce(o.nome, 'Não informado') AS origem,
           public.norm_nome_cliente(s.cliente_nome) AS nome_norm
    FROM public.coletas_solicitacoes s
    LEFT JOIN public.origens_cliente o ON o.id = s.origem_id
    WHERE s.deleted_at IS NULL
      AND (s.created_at AT TIME ZONE 'America/Manaus')::date BETWEEN p_ini AND p_fim
  ),
  -- relacionamento por nome normalizado do cliente (sem duplicar origem no caixa)
  cli_origem AS (
    SELECT DISTINCT ON (public.norm_nome_cliente(s.cliente_nome))
      public.norm_nome_cliente(s.cliente_nome) AS nome_norm,
      coalesce(o.nome, 'Não informado') AS origem
    FROM public.coletas_solicitacoes s
    LEFT JOIN public.origens_cliente o ON o.id = s.origem_id
    WHERE s.deleted_at IS NULL AND s.origem_id IS NOT NULL
    ORDER BY public.norm_nome_cliente(s.cliente_nome), s.created_at ASC
  ),
  fat AS (
    SELECT coalesce(c.origem, 'Não informado') AS origem,
           coalesce(sum(l.lanc),0) AS os_faturadas,
           sum(l.valor_final) AS faturamento
    FROM public._caixa_receitas_liquidas(p_ini, p_fim) l
    LEFT JOIN cli_origem c ON c.nome_norm = public.norm_nome_cliente(l.cliente)
    WHERE true
    GROUP BY 1
  ),
  base AS (
    SELECT a.origem,
           count(*)::int AS atendimentos,
           count(DISTINCT a.whatsapp)::int AS clientes
    FROM atend a GROUP BY 1
  ),
  merged AS (
    SELECT coalesce(b.origem, f.origem) AS origem,
           coalesce(b.atendimentos, 0) AS atendimentos,
           coalesce(b.clientes, 0) AS clientes,
           coalesce(f.os_faturadas, 0)::int AS os_faturadas,
           coalesce(f.faturamento, 0)::numeric(14,2) AS faturamento
    FROM base b FULL OUTER JOIN fat f ON f.origem = b.origem
  ),
  mensal AS (
    SELECT to_char((a.created_at AT TIME ZONE 'America/Manaus'), 'YYYY-MM') AS mes,
           a.origem, count(*)::int AS atendimentos, count(DISTINCT a.whatsapp)::int AS clientes
    FROM atend a GROUP BY 1, 2
  ),
  fat_mes AS (
    SELECT to_char(l.data_lancamento, 'YYYY-MM') AS mes,
           coalesce(c.origem, 'Não informado') AS origem,
           sum(l.valor_final)::numeric(14,2) AS faturamento
    FROM public._caixa_receitas_liquidas(p_ini, p_fim) l
    LEFT JOIN cli_origem c ON c.nome_norm = public.norm_nome_cliente(l.cliente)
    WHERE true
    GROUP BY 1, 2
  ),
  qualidade AS (
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE origem <> 'Não informado')::int AS com_origem
    FROM atend
  )
  SELECT jsonb_build_object(
    'ok', true,
    'por_origem', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'origem', m.origem,
        'atendimentos', m.atendimentos,
        'clientes', m.clientes,
        'os_faturadas', m.os_faturadas,
        'faturamento', m.faturamento,
        'ticket_medio', CASE WHEN m.os_faturadas > 0 THEN round(m.faturamento / m.os_faturadas, 2) ELSE 0 END,
        'conversao_pct', CASE WHEN m.atendimentos > 0 THEN round(m.os_faturadas::numeric * 100 / m.atendimentos, 1) ELSE NULL END
      ) ORDER BY m.faturamento DESC, m.atendimentos DESC) FROM merged m), '[]'::jsonb),
    'mensal', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'mes', x.mes, 'origem', x.origem, 'atendimentos', x.atendimentos, 'clientes', x.clientes,
        'faturamento', coalesce((SELECT fm.faturamento FROM fat_mes fm WHERE fm.mes = x.mes AND fm.origem = x.origem), 0)
      ) ORDER BY x.mes, x.origem) FROM mensal x), '[]'::jsonb),
    'qualidade', (SELECT jsonb_build_object(
        'atendimentos', q.total, 'com_origem', q.com_origem, 'sem_origem', q.total - q.com_origem,
        'completude_pct', CASE WHEN q.total > 0 THEN round(q.com_origem::numeric * 100 / q.total, 1) ELSE NULL END
      ) FROM qualidade q)
  ) INTO v;

  RETURN v;
END $function$
;

CREATE OR REPLACE FUNCTION public.relatorios_snapshot_gerar(p_competencia date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ini date := date_trunc('month', p_competencia)::date;
  v_fim date := (date_trunc('month', p_competencia) + interval '1 month - 1 day')::date;
  v_fat numeric; v_liq numeric; v_os int; v_ticket numeric;
  v_custos numeric; v_comis numeric; v_desp numeric; v_folha numeric;
  v_prod numeric; v_serv int;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'administrador')
       OR public.has_permission(auth.uid(), 'relatorios_planejamento', 'visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Sem permissão para gerar snapshot.');
  END IF;

  SELECT coalesce(round(sum(l.valor_final),2),0), coalesce(round(sum(l.receita_liquida),2),0),
    count(distinct l.os) FILTER (WHERE l.os IS NOT NULL),
    coalesce(round(sum(l.valor_final)/nullif(sum(l.lanc),0),2),0)
    INTO v_fat, v_liq, v_os, v_ticket
  FROM public._caixa_receitas_liquidas(v_ini, v_fim) l;

  SELECT coalesce(round(sum(c.custo_total - c.devolvido_total),2),0) INTO v_custos
  FROM public.custos_os c
  WHERE c.status IN ('registrado','confirmado') AND c.data_lancamento BETWEEN v_ini AND v_fim;

  SELECT coalesce(round(sum(cm.valor_final),2),0) INTO v_comis
  FROM public.comissoes cm
  WHERE cm.status <> 'cancelada' AND cm.data_referencia BETWEEN v_ini AND v_fim;

  SELECT coalesce(round(sum(d.valor),2),0) INTO v_desp
  FROM public.despesas d
  WHERE d.status <> 'cancelada' AND d.competencia = v_ini;

  SELECT coalesce(round(sum(CASE WHEN f.natureza='provento' THEN f.valor ELSE -f.valor END),2),0) INTO v_folha
  FROM public.folha_lancamentos f
  JOIN public.folha_competencias fc ON fc.id = f.competencia_id
  WHERE f.cancelado_em IS NULL AND fc.competencia = v_ini;

  SELECT coalesce(round(sum(p.valor_servico),2),0), count(*) INTO v_prod, v_serv
  FROM public.producao_tecnica p
  WHERE p.status = 'validado' AND p.data_execucao BETWEEN v_ini AND v_fim;

  INSERT INTO public.relatorios_snapshots (
    competencia, faturamento, receita_liquida, os_faturadas, ticket_medio,
    custos, comissao, margem, despesas, folha, resultado,
    producao_validada, servicos_validados, gerado_por
  ) VALUES (
    v_ini, v_fat, v_liq, v_os, v_ticket,
    v_custos, v_comis, v_liq - v_custos - v_comis, v_desp, v_folha,
    v_liq - v_custos - v_comis - v_desp - v_folha,
    v_prod, v_serv, auth.uid()
  )
  ON CONFLICT (competencia) DO UPDATE SET
    faturamento = EXCLUDED.faturamento, receita_liquida = EXCLUDED.receita_liquida,
    os_faturadas = EXCLUDED.os_faturadas, ticket_medio = EXCLUDED.ticket_medio,
    custos = EXCLUDED.custos, comissao = EXCLUDED.comissao, margem = EXCLUDED.margem,
    despesas = EXCLUDED.despesas, folha = EXCLUDED.folha, resultado = EXCLUDED.resultado,
    producao_validada = EXCLUDED.producao_validada, servicos_validados = EXCLUDED.servicos_validados,
    gerado_por = EXCLUDED.gerado_por;

  PERFORM public.registrar_auditoria('relatorios', 'snapshot_gerado',
    null, jsonb_build_object('competencia', v_ini, 'faturamento', v_fat, 'resultado', v_liq - v_custos - v_comis - v_desp - v_folha));

  RETURN jsonb_build_object('ok', true, 'competencia', v_ini);
END;
$function$
;

-- Relatório que usa tabela temporária precisa ser volátil (falhava com "CREATE TABLE AS is not allowed in a non-volatile function").
ALTER FUNCTION public.relatorios_producao(date, date) VOLATILE;
