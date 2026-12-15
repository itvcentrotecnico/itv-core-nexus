-- Corrige o agrupamento por técnico/mês que impedia o relatório de Planejamento de abrir.
CREATE OR REPLACE FUNCTION public.relatorios_planejamento()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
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
        row_number() OVER (PARTITION BY p.tecnico_id ORDER BY date_trunc('month', p.data_execucao)::date DESC) AS rn
      FROM public.producao_tecnica p
      WHERE p.status = 'validado'
        AND p.data_execucao >= date_trunc('month', now())::date - interval '12 months'
      GROUP BY p.tecnico_id, date_trunc('month', p.data_execucao)::date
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
$function$;
