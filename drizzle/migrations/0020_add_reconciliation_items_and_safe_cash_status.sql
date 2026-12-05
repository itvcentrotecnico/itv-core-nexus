ALTER TABLE public.recebimentos_conferencias ADD COLUMN IF NOT EXISTS itens_conferidos text[] NULL;
ALTER TABLE public.recebimentos_conferencias ADD COLUMN IF NOT EXISTS itens_divergentes text[] NULL;

COMMENT ON COLUMN public.recebimentos_conferencias.itens_conferidos IS 'Itens verificados: os, valor e metodo; nulo em registros antigos ou pendentes.';
COMMENT ON COLUMN public.recebimentos_conferencias.itens_divergentes IS 'Itens divergentes entre os, valor e metodo; nulo quando não houver divergência.';

CREATE OR REPLACE FUNCTION public.fin_conferencias_listar(p_inicio date, p_fim date, p_conta uuid DEFAULT NULL::uuid, p_status text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT has_permission(auth.uid(),'financeiro','visualizar') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY x.data, x.os) FROM (
    SELECT p.id pagamento_id, l.id lancamento_id, l.data_lancamento data, l.os, l.cliente, f.nome forma, p.adquirente, p.canal, p.parcelas,
      p.valor bruto, p.taxa_valor taxa_prevista, p.taxa_percentual, p.valor_liquido liquido_previsto,
      (l.data_lancamento + coalesce(f.prazo_liquidacao_dias,0)) data_prevista_credito,
      coalesce(c.conta_bancaria_id, fin_conta_do_pagamento(p.forma_pagamento_id,p.adquirente)) conta_id,
      cb.nome conta, coalesce(c.status,'pendente') status, c.valor_liquido_real, c.data_credito, c.motivo,
      c.itens_conferidos, c.itens_divergentes,
      CASE WHEN c.valor_liquido_real IS NOT NULL THEN c.valor_liquido_real - p.valor_liquido END diferenca,
      c.conferido_em, pr.full_name conferido_por, f.eh_dinheiro,
      EXISTS (SELECT 1 FROM caixa_fechamentos fe WHERE fe.data_referencia=l.data_lancamento AND fe.status='fechado') dia_fechado
    FROM caixa_pagamentos p
    JOIN caixa_lancamentos l ON l.id=p.lancamento_id AND l.status='ativo' AND l.liquida_conta_receber_id IS NULL
    LEFT JOIN formas_pagamento f ON f.id=p.forma_pagamento_id
    LEFT JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id
    LEFT JOIN contas_bancarias cb ON cb.id=coalesce(c.conta_bancaria_id, fin_conta_do_pagamento(p.forma_pagamento_id,p.adquirente))
    LEFT JOIN profiles pr ON pr.id=c.conferido_por
    WHERE l.data_lancamento BETWEEN p_inicio AND p_fim
  ) x WHERE (p_conta IS NULL OR x.conta_id=p_conta) AND (p_status IS NULL OR x.status=p_status)), '[]'::jsonb);
END
$function$;

CREATE OR REPLACE FUNCTION public.caixa_conferencia_status(p_from date, p_to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT has_permission(auth.uid(),'caixa','visualizar') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'lancamento_id',r.lancamento_id,
      'status',r.status,
      'itens_divergentes',r.itens_divergentes,
      'motivo',r.motivo,
      'conferido_em',r.conferido_em
    ) ORDER BY r.lancamento_id)
    FROM (
      SELECT l.id AS lancamento_id,
        CASE WHEN bool_or(c.status='divergente') THEN 'divergente'
          WHEN bool_and(c.status='conferido') THEN 'conferido' ELSE 'pendente' END AS status,
        (SELECT coalesce(array_agg(DISTINCT item), '{}'::text[])
          FROM caixa_pagamentos p2
          JOIN recebimentos_conferencias c2 ON c2.caixa_pagamento_id=p2.id AND c2.status='divergente'
          CROSS JOIN LATERAL unnest(c2.itens_divergentes) AS item
          WHERE p2.lancamento_id=l.id) AS itens_divergentes,
        (SELECT c3.motivo FROM caixa_pagamentos p3
          JOIN recebimentos_conferencias c3 ON c3.caixa_pagamento_id=p3.id AND c3.status='divergente'
          WHERE p3.lancamento_id=l.id ORDER BY c3.conferido_em DESC NULLS LAST LIMIT 1) AS motivo,
        max(c.conferido_em) AS conferido_em
      FROM caixa_lancamentos l
      JOIN caixa_pagamentos p ON p.lancamento_id=l.id
      LEFT JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id
      WHERE l.data_lancamento BETWEEN p_from AND p_to
      GROUP BY l.id
    ) r
  ), '[]'::jsonb);
END
$function$;

REVOKE EXECUTE ON FUNCTION public.caixa_conferencia_status(date,date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.caixa_conferencia_status(date,date) TO authenticated, service_role;