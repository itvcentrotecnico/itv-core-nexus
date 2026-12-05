DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'despesa_natureza' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.despesa_natureza AS ENUM ('fixa', 'variavel');
  END IF;
END $$;

ALTER TABLE public.despesas
  ADD COLUMN IF NOT EXISTS natureza public.despesa_natureza NOT NULL DEFAULT 'variavel',
  ADD COLUMN IF NOT EXISTS motivo_reclassificacao text;

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS natureza public.despesa_natureza NOT NULL DEFAULT 'variavel',
  ADD COLUMN IF NOT EXISTS conta_fixa_id uuid,
  ADD COLUMN IF NOT EXISTS valor_previsto numeric(12,2),
  ADD COLUMN IF NOT EXISTS conta_bancaria_id uuid,
  ADD COLUMN IF NOT EXISTS motivo_reclassificacao text;

ALTER TABLE public.categorias_financeiras
  ADD COLUMN IF NOT EXISTS padrao_natureza public.despesa_natureza NOT NULL DEFAULT 'variavel';

UPDATE public.categorias_financeiras
SET padrao_natureza = CASE
  WHEN lower(nome) IN ('aluguel', 'energia', 'água', 'agua', 'internet', 'sistemas', 'impostos', 'pessoal') THEN 'fixa'::public.despesa_natureza
  ELSE 'variavel'::public.despesa_natureza
END;

CREATE TABLE public.contas_fixas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  descricao text NOT NULL,
  categoria_id uuid REFERENCES public.categorias_financeiras(id),
  subcategoria_id uuid REFERENCES public.subcategorias_financeiras(id),
  centro_custo_id uuid REFERENCES public.centros_custo(id),
  fornecedor_id uuid REFERENCES public.fornecedores(id),
  valor_previsto numeric(12,2) NOT NULL CHECK (valor_previsto > 0),
  dia_vencimento integer NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
  conta_bancaria_id uuid REFERENCES public.contas_bancarias(id),
  inicio date NOT NULL,
  fim date,
  ativa boolean NOT NULL DEFAULT true,
  responsavel_id uuid NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (fim IS NULL OR fim >= inicio)
);

GRANT SELECT ON public.contas_fixas TO authenticated;
GRANT ALL ON public.contas_fixas TO service_role;
ALTER TABLE public.contas_fixas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Financeiro visualiza contas fixas"
ON public.contas_fixas FOR SELECT TO authenticated
USING ((SELECT public.has_permission((SELECT auth.uid()), 'financeiro', 'visualizar')));

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contas_pagar_conta_fixa_id_fkey') THEN
    ALTER TABLE public.contas_pagar ADD CONSTRAINT contas_pagar_conta_fixa_id_fkey FOREIGN KEY (conta_fixa_id) REFERENCES public.contas_fixas(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contas_pagar_conta_bancaria_id_fkey') THEN
    ALTER TABLE public.contas_pagar ADD CONSTRAINT contas_pagar_conta_bancaria_id_fkey FOREIGN KEY (conta_bancaria_id) REFERENCES public.contas_bancarias(id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS contas_pagar_conta_fixa_competencia_uidx
ON public.contas_pagar (conta_fixa_id, competencia) WHERE conta_fixa_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS contas_pagar_natureza_vencimento_idx ON public.contas_pagar (natureza, vencimento);
CREATE INDEX IF NOT EXISTS despesas_natureza_competencia_idx ON public.despesas (natureza, competencia);
CREATE INDEX IF NOT EXISTS contas_fixas_ativa_inicio_idx ON public.contas_fixas (ativa, inicio);

UPDATE public.contas_pagar SET natureza = 'variavel' WHERE descricao ILIKE '%EWERTON%';

CREATE OR REPLACE FUNCTION public.fin_conta_fixa_salvar(
  p_id uuid, p_descricao text, p_categoria_id uuid, p_subcategoria_id uuid,
  p_centro_custo_id uuid, p_fornecedor_id uuid, p_valor_previsto numeric,
  p_dia_vencimento integer, p_conta_bancaria_id uuid, p_inicio date, p_fim date, p_ativa boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uid uuid := auth.uid(); v_id uuid; v_old jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid, 'financeiro', 'criar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para cadastrar despesas fixas.');
  END IF;
  IF p_id IS NOT NULL AND NOT public.has_permission(v_uid, 'financeiro', 'editar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para editar despesas fixas.');
  END IF;
  IF nullif(btrim(coalesce(p_descricao, '')), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'DESCRICAO_OBRIGATORIA', 'message', 'Informe a descrição.');
  END IF;
  IF p_valor_previsto IS NULL OR p_valor_previsto <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'VALOR_INVALIDO', 'message', 'Informe um valor previsto maior que zero.');
  END IF;
  IF p_dia_vencimento NOT BETWEEN 1 AND 31 OR p_inicio IS NULL OR (p_fim IS NOT NULL AND p_fim < p_inicio) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PERIODO_INVALIDO', 'message', 'Revise o dia de vencimento e o período.');
  END IF;
  IF p_id IS NULL THEN
    INSERT INTO public.contas_fixas (
      descricao, categoria_id, subcategoria_id, centro_custo_id, fornecedor_id, valor_previsto,
      dia_vencimento, conta_bancaria_id, inicio, fim, ativa, responsavel_id, created_by, updated_by
    ) VALUES (
      btrim(p_descricao), p_categoria_id, p_subcategoria_id, p_centro_custo_id, p_fornecedor_id,
      round(p_valor_previsto, 2), p_dia_vencimento, p_conta_bancaria_id, p_inicio, p_fim,
      coalesce(p_ativa, true), v_uid, v_uid, v_uid
    ) RETURNING id INTO v_id;
  ELSE
    SELECT to_jsonb(c) INTO v_old FROM public.contas_fixas c WHERE c.id = p_id;
    IF v_old IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADA', 'message', 'Despesa fixa não encontrada.'); END IF;
    UPDATE public.contas_fixas SET
      descricao = btrim(p_descricao), categoria_id = p_categoria_id, subcategoria_id = p_subcategoria_id,
      centro_custo_id = p_centro_custo_id, fornecedor_id = p_fornecedor_id, valor_previsto = round(p_valor_previsto, 2),
      dia_vencimento = p_dia_vencimento, conta_bancaria_id = p_conta_bancaria_id,
      inicio = p_inicio, fim = p_fim, ativa = coalesce(p_ativa, true), updated_by = v_uid, updated_at = now()
    WHERE id = p_id;
    v_id := p_id;
  END IF;
  PERFORM public.registrar_auditoria('financeiro', CASE WHEN p_id IS NULL THEN 'conta_fixa_criar' ELSE 'conta_fixa_editar' END, v_old,
    (SELECT to_jsonb(c) FROM public.contas_fixas c WHERE c.id = v_id));
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END $$;

CREATE OR REPLACE FUNCTION public._fin_contas_fixas_gerar(p_competencia date, p_responsavel uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_comp date := date_trunc('month', coalesce(p_competencia, (now() AT TIME ZONE 'America/Manaus')::date))::date;
  v_fim_mes date := (date_trunc('month', v_comp) + interval '1 month - 1 day')::date;
  v_modelo record; v_despesa uuid; v_conta uuid; v_vencimento date;
  v_geradas integer := 0; v_existentes integer := 0;
BEGIN
  FOR v_modelo IN SELECT * FROM public.contas_fixas m
    WHERE m.ativa AND m.inicio <= v_fim_mes AND (m.fim IS NULL OR m.fim >= v_comp) ORDER BY m.created_at
  LOOP
    PERFORM pg_advisory_xact_lock(hashtext(v_modelo.id::text || ':' || v_comp::text));
    IF EXISTS (SELECT 1 FROM public.contas_pagar cp WHERE cp.conta_fixa_id = v_modelo.id AND cp.competencia = v_comp) THEN
      v_existentes := v_existentes + 1; CONTINUE;
    END IF;
    v_vencimento := make_date(EXTRACT(year FROM v_comp)::integer, EXTRACT(month FROM v_comp)::integer,
      LEAST(v_modelo.dia_vencimento, EXTRACT(day FROM v_fim_mes)::integer));
    INSERT INTO public.despesas (
      descricao, categoria_id, subcategoria_id, fornecedor_id, centro_custo_id, competencia,
      data_lancamento, vencimento, valor, status, recorrente, observacao,
      responsavel_id, created_by, updated_by, natureza
    ) VALUES (
      v_modelo.descricao, v_modelo.categoria_id, v_modelo.subcategoria_id, v_modelo.fornecedor_id, v_modelo.centro_custo_id,
      v_comp, (now() AT TIME ZONE 'America/Manaus')::date, v_vencimento, v_modelo.valor_previsto,
      'pendente', true, 'Gerada automaticamente do modelo de despesa fixa.',
      coalesce(p_responsavel, v_modelo.responsavel_id), p_responsavel, p_responsavel, 'fixa'
    ) RETURNING id INTO v_despesa;
    INSERT INTO public.contas_pagar (
      descricao, fornecedor_id, categoria_id, subcategoria_id, centro_custo_id, despesa_id,
      competencia, data_emissao, vencimento, valor_original, status, recorrente, observacao,
      responsavel_id, created_by, updated_by, natureza, conta_fixa_id, valor_previsto, conta_bancaria_id
    ) VALUES (
      v_modelo.descricao, v_modelo.fornecedor_id, v_modelo.categoria_id, v_modelo.subcategoria_id, v_modelo.centro_custo_id,
      v_despesa, v_comp, (now() AT TIME ZONE 'America/Manaus')::date, v_vencimento, v_modelo.valor_previsto,
      'pendente', true, 'Gerada automaticamente do modelo de despesa fixa.',
      coalesce(p_responsavel, v_modelo.responsavel_id), p_responsavel, p_responsavel,
      'fixa', v_modelo.id, v_modelo.valor_previsto, v_modelo.conta_bancaria_id
    ) RETURNING id INTO v_conta;
    UPDATE public.despesas SET conta_pagar_id = v_conta WHERE id = v_despesa;
    PERFORM public.registrar_auditoria('financeiro', 'conta_fixa_gerar', NULL,
      jsonb_build_object('conta_fixa_id', v_modelo.id, 'competencia', v_comp, 'despesa_id', v_despesa,
        'conta_pagar_id', v_conta, 'valor_previsto', v_modelo.valor_previsto));
    v_geradas := v_geradas + 1;
  END LOOP;
  RETURN jsonb_build_object('ok', true, 'competencia', v_comp, 'geradas', v_geradas, 'existentes', v_existentes);
END $$;

CREATE OR REPLACE FUNCTION public.fin_contas_fixas_gerar(p_competencia date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid, 'financeiro', 'criar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para gerar contas fixas.');
  END IF;
  RETURN public._fin_contas_fixas_gerar(p_competencia, v_uid);
END $$;

CREATE OR REPLACE FUNCTION public.fin_contas_fixas_gerar_agendado()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public._fin_contas_fixas_gerar((now() AT TIME ZONE 'America/Manaus')::date, NULL);
END $$;

CREATE OR REPLACE FUNCTION public.fin_natureza_reclassificar(
  p_tipo text, p_id uuid, p_natureza public.despesa_natureza, p_motivo text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid(); v_old jsonb; v_nova jsonb; v_despesa uuid; v_conta uuid;
  v_atual public.despesa_natureza;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid, 'financeiro', 'editar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para reclassificar despesas.');
  END IF;
  IF p_tipo NOT IN ('despesa', 'conta') OR p_id IS NULL OR p_natureza IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'DADOS_INVALIDOS', 'message', 'Informe o lançamento e a nova natureza.');
  END IF;
  IF nullif(btrim(coalesce(p_motivo, '')), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'MOTIVO_OBRIGATORIO', 'message', 'Informe o motivo da reclassificação.');
  END IF;
  IF p_tipo = 'despesa' THEN
    SELECT to_jsonb(d), d.natureza, d.conta_pagar_id INTO v_old, v_atual, v_conta FROM public.despesas d WHERE d.id = p_id;
    v_despesa := p_id;
  ELSE
    SELECT to_jsonb(c), c.natureza, c.despesa_id INTO v_old, v_atual, v_despesa FROM public.contas_pagar c WHERE c.id = p_id;
    v_conta := p_id;
  END IF;
  IF v_old IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADA', 'message', 'Lançamento não encontrado.'); END IF;
  IF v_atual = p_natureza THEN RETURN jsonb_build_object('ok', false, 'code', 'MESMA_NATUREZA', 'message', 'O lançamento já possui esta natureza.'); END IF;
  UPDATE public.despesas SET natureza = p_natureza, motivo_reclassificacao = btrim(p_motivo), updated_by = v_uid, updated_at = now()
  WHERE id = v_despesa;
  UPDATE public.contas_pagar SET natureza = p_natureza, motivo_reclassificacao = btrim(p_motivo), updated_by = v_uid, updated_at = now()
  WHERE id = v_conta;
  IF p_tipo = 'despesa' THEN SELECT to_jsonb(d) INTO v_nova FROM public.despesas d WHERE d.id = p_id;
  ELSE SELECT to_jsonb(c) INTO v_nova FROM public.contas_pagar c WHERE c.id = p_id; END IF;
  PERFORM public.registrar_auditoria('financeiro', 'natureza_reclassificar', v_old,
    jsonb_build_object('tipo', p_tipo, 'id', p_id, 'natureza_anterior', v_atual, 'natureza_nova', p_natureza,
      'motivo', btrim(p_motivo), 'registro', v_nova));
  RETURN jsonb_build_object('ok', true, 'id', p_id, 'natureza', p_natureza);
END $$;

CREATE OR REPLACE FUNCTION public.fin_categoria_natureza_salvar(p_id uuid, p_natureza public.despesa_natureza)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uid uuid := auth.uid(); v_old jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid, 'financeiro', 'configurar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para configurar categorias.');
  END IF;
  SELECT to_jsonb(c) INTO v_old FROM public.categorias_financeiras c WHERE c.id = p_id;
  IF v_old IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADA', 'message', 'Categoria não encontrada.'); END IF;
  UPDATE public.categorias_financeiras SET padrao_natureza = p_natureza WHERE id = p_id;
  PERFORM public.registrar_auditoria('financeiro', 'categoria_natureza_editar', v_old,
    (SELECT to_jsonb(c) FROM public.categorias_financeiras c WHERE c.id = p_id));
  RETURN jsonb_build_object('ok', true, 'id', p_id, 'padrao_natureza', p_natureza);
END $$;

CREATE OR REPLACE FUNCTION public.contas_pagar_atualizar(
  p_id uuid, p_descricao text DEFAULT NULL::text, p_fornecedor_id uuid DEFAULT NULL::uuid,
  p_categoria_id uuid DEFAULT NULL::uuid, p_subcategoria_id uuid DEFAULT NULL::uuid,
  p_centro_custo_id uuid DEFAULT NULL::uuid, p_competencia date DEFAULT NULL::date,
  p_vencimento date DEFAULT NULL::date, p_valor_original numeric DEFAULT NULL::numeric,
  p_forma_pagamento_id uuid DEFAULT NULL::uuid, p_observacao text DEFAULT NULL::text,
  p_justificativa text DEFAULT NULL::text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uid uuid := auth.uid(); v_antiga public.contas_pagar%rowtype; v_pago numeric(12,2);
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid, 'financeiro', 'editar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para editar contas a pagar.');
  END IF;
  SELECT * INTO v_antiga FROM public.contas_pagar c WHERE c.id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADA', 'message', 'Conta não encontrada.'); END IF;
  IF v_antiga.status = 'cancelado' THEN RETURN jsonb_build_object('ok', false, 'code', 'CANCELADA', 'message', 'Contas canceladas não podem ser editadas.'); END IF;
  SELECT coalesce(sum(pg.valor), 0)::numeric(12,2) INTO v_pago FROM public.contas_pagar_pagamentos pg WHERE pg.conta_pagar_id = p_id;
  IF v_pago > 0 AND nullif(btrim(coalesce(p_justificativa, '')), '') IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'JUSTIFICATIVA_OBRIGATORIA', 'message', 'Esta conta já possui pagamentos. Informe a justificativa da alteração.');
  END IF;
  IF p_valor_original IS NOT NULL AND (p_valor_original <= 0 OR round(p_valor_original, 2) < v_pago) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'VALOR_INVALIDO', 'message', 'O valor deve ser maior que zero e não pode ser menor que o total já pago.', 'valor_pago', v_pago);
  END IF;
  UPDATE public.contas_pagar SET
    descricao = coalesce(nullif(btrim(coalesce(p_descricao, '')), ''), v_antiga.descricao),
    fornecedor_id = p_fornecedor_id, categoria_id = p_categoria_id, subcategoria_id = p_subcategoria_id,
    centro_custo_id = p_centro_custo_id, competencia = coalesce(p_competencia, v_antiga.competencia),
    vencimento = coalesce(p_vencimento, v_antiga.vencimento), valor_original = coalesce(round(p_valor_original, 2), v_antiga.valor_original),
    forma_pagamento_id = p_forma_pagamento_id, observacao = nullif(btrim(coalesce(p_observacao, '')), ''), updated_by = v_uid, updated_at = now()
  WHERE id = p_id;
  IF v_antiga.despesa_id IS NOT NULL THEN
    UPDATE public.despesas SET
      descricao = coalesce(nullif(btrim(coalesce(p_descricao, '')), ''), descricao),
      fornecedor_id = p_fornecedor_id, categoria_id = p_categoria_id, subcategoria_id = p_subcategoria_id,
      centro_custo_id = p_centro_custo_id, competencia = coalesce(p_competencia, competencia),
      vencimento = coalesce(p_vencimento, vencimento), valor = coalesce(round(p_valor_original, 2), valor),
      observacao = nullif(btrim(coalesce(p_observacao, '')), ''), updated_by = v_uid, updated_at = now()
    WHERE id = v_antiga.despesa_id AND status <> 'cancelada';
  END IF;
  PERFORM public.registrar_auditoria('financeiro', 'conta_pagar_editar', to_jsonb(v_antiga),
    jsonb_build_object('conta', (SELECT to_jsonb(c) FROM public.contas_pagar c WHERE c.id = p_id),
      'justificativa', nullif(btrim(coalesce(p_justificativa, '')), '')));
  RETURN jsonb_build_object('ok', true, 'id', p_id);
END $$;

CREATE OR REPLACE VIEW public.contas_pagar_saldos AS
SELECT c.id, c.descricao, c.fornecedor_id, f.nome AS fornecedor_nome, c.categoria_id,
  c.subcategoria_id, c.centro_custo_id, c.despesa_id, c.competencia, c.data_emissao,
  c.vencimento, c.valor_original, COALESCE(m.valor_pago, 0::numeric)::numeric(12,2) AS valor_pago,
  (c.valor_original - COALESCE(m.valor_pago, 0::numeric))::numeric(12,2) AS saldo,
  c.forma_pagamento_id, c.status, c.recorrente, c.parcela_atual, c.parcela_total,
  c.grupo_parcela, c.observacao, c.responsavel_id, pr.full_name AS responsavel_nome,
  c.cancelado_em, c.motivo_cancelamento, c.created_at,
  c.status <> 'cancelado'::public.conta_pagar_status AND (c.valor_original - COALESCE(m.valor_pago, 0::numeric)) > 0::numeric
    AND c.vencimento < (now() AT TIME ZONE 'America/Manaus')::date AS vencido,
  GREATEST((now() AT TIME ZONE 'America/Manaus')::date - c.vencimento, 0) AS dias_atraso,
  c.natureza, c.conta_fixa_id, c.valor_previsto, c.conta_bancaria_id, c.motivo_reclassificacao
FROM public.contas_pagar c
LEFT JOIN public.fornecedores f ON f.id = c.fornecedor_id
LEFT JOIN public.profiles pr ON pr.id = c.responsavel_id
LEFT JOIN LATERAL (SELECT sum(p.valor) AS valor_pago FROM public.contas_pagar_pagamentos p WHERE p.conta_pagar_id = c.id) m ON true;

CREATE OR REPLACE FUNCTION public.dre_gerencial(p_from date, p_to date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid(); v_bruto numeric(12,2); v_desc numeric(12,2); v_taxas numeric(12,2); v_liquida numeric(12,2);
  v_custos numeric(12,2); v_comis numeric(12,2); v_entrega numeric(12,2); v_trib numeric(12,2);
  v_desp numeric(12,2); v_fixa numeric(12,2); v_variavel numeric(12,2); v_folha numeric(12,2);
  v_margem numeric(12,2); v_result numeric(12,2); v_margem_pct numeric(12,4); v_ponto numeric(12,2); v_reconhecimento text;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid, 'financeiro', 'visualizar') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para visualizar o Financeiro.');
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN RETURN jsonb_build_object('ok', false, 'code', 'PERIODO_INVALIDO', 'message', 'Período inválido.'); END IF;
  SELECT coalesce(sum(l.valor_bruto), 0), coalesce(sum(l.desconto), 0), coalesce(sum(l.taxas_total), 0), coalesce(sum(l.receita_liquida), 0)
    INTO v_bruto, v_desc, v_taxas, v_liquida FROM public.caixa_lancamentos l
  WHERE l.status = 'ativo' AND l.liquida_conta_receber_id IS NULL AND l.data_lancamento BETWEEN p_from AND p_to;
  SELECT coalesce(sum(c.custo_total - c.devolvido_total), 0) INTO v_custos FROM public.custos_os c
  WHERE c.status IN ('registrado', 'confirmado') AND c.data_lancamento BETWEEN p_from AND p_to;
  SELECT coalesce(sum(c.valor_final), 0) INTO v_comis FROM public.comissoes c
  WHERE c.status <> 'cancelada' AND c.data_referencia BETWEEN p_from AND p_to;
  v_reconhecimento := coalesce((SELECT value->>'comissao_entrega_reconhecimento' FROM public.settings WHERE key = 'governanca'), 'validada');
  SELECT coalesce(sum(ce.valor), 0) INTO v_entrega FROM public.comissoes_entrega ce
  JOIN public.caixa_lancamentos l ON l.id = ce.caixa_lancamento_id
  WHERE l.data_lancamento BETWEEN p_from AND p_to AND ce.status = ANY (
    CASE WHEN v_reconhecimento = 'paga' THEN array['paga']::public.comissao_entrega_status[] ELSE array['validada', 'paga']::public.comissao_entrega_status[] END);
  SELECT coalesce(sum(t.valor), 0) INTO v_trib FROM public.tributos t
  WHERE t.status IN ('previsto', 'confirmado', 'pago') AND t.competencia BETWEEN date_trunc('month', p_from)::date AND date_trunc('month', p_to)::date;
  SELECT coalesce(sum(d.valor), 0), coalesce(sum(d.valor) FILTER (WHERE d.natureza = 'fixa'), 0),
    coalesce(sum(d.valor) FILTER (WHERE d.natureza = 'variavel'), 0)
    INTO v_desp, v_fixa, v_variavel FROM public.despesas d
  WHERE d.status <> 'cancelada' AND d.competencia BETWEEN p_from AND p_to;
  SELECT coalesce(sum(CASE WHEN l.natureza = 'provento' THEN l.valor ELSE -l.valor END), 0) INTO v_folha
  FROM public.folha_lancamentos l JOIN public.folha_competencias fc ON fc.id = l.competencia_id
  WHERE l.cancelado_em IS NULL AND fc.status IN ('aprovada', 'paga', 'fechada') AND fc.competencia BETWEEN p_from AND p_to;
  v_margem := v_liquida - v_custos - v_comis - v_entrega - v_trib;
  v_result := v_margem - v_desp - v_folha;
  v_margem_pct := CASE WHEN v_liquida > 0 THEN round(v_margem / v_liquida * 100, 4) ELSE NULL END;
  v_ponto := CASE WHEN v_margem_pct > 0 THEN round(v_fixa / (v_margem_pct / 100), 2) ELSE NULL END;
  RETURN jsonb_build_object('ok', true,
    'faturamento_bruto', v_bruto, 'descontos', v_desc, 'taxas_recebimento', v_taxas, 'receita_liquida', v_liquida,
    'custos_diretos', v_custos, 'comissoes_tecnicas', v_comis, 'comissoes_entrega', v_entrega,
    'comissoes_total', v_comis + v_entrega,
    'comissao_sobre_receita', CASE WHEN v_liquida > 0 THEN round((v_comis + v_entrega) / v_liquida * 100, 2) ELSE 0 END,
    'desconto_sobre_faturamento', CASE WHEN v_bruto > 0 THEN round(v_desc / v_bruto * 100, 2) ELSE 0 END,
    'tributos', v_trib, 'margem_contribuicao', v_margem, 'despesas_operacionais', v_desp,
    'despesas_fixas', v_fixa, 'despesas_variaveis', v_variavel, 'folha_gerencial', v_folha,
    'resultado_operacional', v_result,
    'margem_operacional', CASE WHEN v_liquida > 0 THEN round(v_result / v_liquida * 100, 2) ELSE 0 END,
    'margem_contribuicao_percentual', v_margem_pct, 'ponto_equilibrio', v_ponto,
    'reconhecimento_entrega', v_reconhecimento);
END $$;

REVOKE EXECUTE ON FUNCTION public._fin_contas_fixas_gerar(date, uuid), public.fin_contas_fixas_gerar_agendado() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._fin_contas_fixas_gerar(date, uuid), public.fin_contas_fixas_gerar_agendado() TO service_role;
GRANT EXECUTE ON FUNCTION public.fin_conta_fixa_salvar(uuid, text, uuid, uuid, uuid, uuid, numeric, integer, uuid, date, date, boolean),
  public.fin_contas_fixas_gerar(date), public.fin_natureza_reclassificar(text, uuid, public.despesa_natureza, text),
  public.fin_categoria_natureza_salvar(uuid, public.despesa_natureza) TO authenticated, service_role;