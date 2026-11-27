CREATE OR REPLACE FUNCTION public.admin_cadastro_salvar(p_tabela text, p_dados jsonb, p_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_id uuid; v_old jsonb; v_d jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid,'administrador') OR public.has_permission(v_uid,'admin_parametros','administrar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;
  IF p_dados IS NULL OR jsonb_typeof(p_dados) <> 'object' THEN RETURN jsonb_build_object('ok', false, 'code', 'SEM_CAMPOS'); END IF;
  IF NOT public.admin_tabela_permitida(p_tabela) THEN RETURN jsonb_build_object('ok',false,'code','TABELA_INVALIDA'); END IF;
  v_d := p_dados - 'id' - 'created_at' - 'updated_at';
  IF NOT EXISTS (SELECT 1 FROM jsonb_object_keys(v_d) k) THEN RETURN jsonb_build_object('ok',false,'code','SEM_CAMPOS'); END IF;
  IF false THEN NULL;
  ELSIF p_tabela='cargos' THEN
    IF p_id IS NULL THEN INSERT INTO public.cargos (nome, setor_id, ativo, ordem, funcao_entrega) SELECT nome, setor_id, ativo, ordem, funcao_entrega FROM jsonb_populate_record(null::public.cargos, jsonb_build_object('ativo', true, 'ordem', 0, 'funcao_entrega', false) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.cargos x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.cargos t SET (nome, setor_id, ativo, ordem, funcao_entrega) = (SELECT nome, setor_id, ativo, ordem, funcao_entrega FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='categorias_financeiras' THEN
    IF p_id IS NULL THEN INSERT INTO public.categorias_financeiras (nome, tipo, ativo, ordem) SELECT nome, tipo, ativo, ordem FROM jsonb_populate_record(null::public.categorias_financeiras, jsonb_build_object('tipo', 'despesa', 'ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.categorias_financeiras x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.categorias_financeiras t SET (nome, tipo, ativo, ordem) = (SELECT nome, tipo, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='categorias_pecas' THEN
    IF p_id IS NULL THEN INSERT INTO public.categorias_pecas (nome, ativo, ordem) SELECT nome, ativo, ordem FROM jsonb_populate_record(null::public.categorias_pecas, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.categorias_pecas x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.categorias_pecas t SET (nome, ativo, ordem) = (SELECT nome, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='centros_custo' THEN
    IF p_id IS NULL THEN INSERT INTO public.centros_custo (nome, ativo, ordem) SELECT nome, ativo, ordem FROM jsonb_populate_record(null::public.centros_custo, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.centros_custo x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.centros_custo t SET (nome, ativo, ordem) = (SELECT nome, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='folha_tipos_lancamento' THEN
    IF p_id IS NULL THEN INSERT INTO public.folha_tipos_lancamento (nome, natureza, ativo, ordem) SELECT nome, natureza, ativo, ordem FROM jsonb_populate_record(null::public.folha_tipos_lancamento, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.folha_tipos_lancamento x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.folha_tipos_lancamento t SET (nome, natureza, ativo, ordem) = (SELECT nome, natureza, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='formas_pagamento' THEN
    IF p_id IS NULL THEN INSERT INTO public.formas_pagamento (nome, ativo, ordem, eh_dinheiro, taxa_padrao_percentual, tipo, permite_parcelamento, max_parcelas, liquidacao_imediata, prazo_liquidacao_dias, observacao, meio_taxa) SELECT nome, ativo, ordem, eh_dinheiro, taxa_padrao_percentual, tipo, permite_parcelamento, max_parcelas, liquidacao_imediata, prazo_liquidacao_dias, observacao, meio_taxa FROM jsonb_populate_record(null::public.formas_pagamento, jsonb_build_object('ativo', true, 'ordem', 0, 'eh_dinheiro', false, 'taxa_padrao_percentual', 0, 'tipo', 'outros', 'permite_parcelamento', false, 'max_parcelas', 1, 'liquidacao_imediata', true, 'prazo_liquidacao_dias', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.formas_pagamento x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.formas_pagamento t SET (nome, ativo, ordem, eh_dinheiro, taxa_padrao_percentual, tipo, permite_parcelamento, max_parcelas, liquidacao_imediata, prazo_liquidacao_dias, observacao, meio_taxa) = (SELECT nome, ativo, ordem, eh_dinheiro, taxa_padrao_percentual, tipo, permite_parcelamento, max_parcelas, liquidacao_imediata, prazo_liquidacao_dias, observacao, meio_taxa FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='fornecedores' THEN
    IF p_id IS NULL THEN INSERT INTO public.fornecedores (nome, telefone, observacao, ativo, nome_fantasia, email, categoria) SELECT nome, telefone, observacao, ativo, nome_fantasia, email, categoria FROM jsonb_populate_record(null::public.fornecedores, jsonb_build_object('ativo', true) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.fornecedores x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.fornecedores t SET (nome, telefone, observacao, ativo, nome_fantasia, email, categoria) = (SELECT nome, telefone, observacao, ativo, nome_fantasia, email, categoria FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='niveis_desempenho' THEN
    IF p_id IS NULL THEN INSERT INTO public.niveis_desempenho (nome, percentual_minimo, percentual_maximo, ordem, ativo) SELECT nome, percentual_minimo, percentual_maximo, ordem, ativo FROM jsonb_populate_record(null::public.niveis_desempenho, jsonb_build_object('percentual_minimo', 0, 'ordem', 0, 'ativo', true) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.niveis_desempenho x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.niveis_desempenho t SET (nome, percentual_minimo, percentual_maximo, ordem, ativo) = (SELECT nome, percentual_minimo, percentual_maximo, ordem, ativo FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='setores' THEN
    IF p_id IS NULL THEN INSERT INTO public.setores (nome, ativo, ordem) SELECT nome, ativo, ordem FROM jsonb_populate_record(null::public.setores, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.setores x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.setores t SET (nome, ativo, ordem) = (SELECT nome, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='subcategorias_financeiras' THEN
    IF p_id IS NULL THEN INSERT INTO public.subcategorias_financeiras (categoria_id, nome, ativo, ordem) SELECT categoria_id, nome, ativo, ordem FROM jsonb_populate_record(null::public.subcategorias_financeiras, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.subcategorias_financeiras x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.subcategorias_financeiras t SET (categoria_id, nome, ativo, ordem) = (SELECT categoria_id, nome, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='tipos_custo' THEN
    IF p_id IS NULL THEN INSERT INTO public.tipos_custo (nome, eh_peca, ativo, ordem) SELECT nome, eh_peca, ativo, ordem FROM jsonb_populate_record(null::public.tipos_custo, jsonb_build_object('eh_peca', false, 'ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.tipos_custo x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.tipos_custo t SET (nome, eh_peca, ativo, ordem) = (SELECT nome, eh_peca, ativo, ordem FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='tipos_receita' THEN
    IF p_id IS NULL THEN INSERT INTO public.tipos_receita (nome, ativo, ordem, grupo_receita) SELECT nome, ativo, ordem, grupo_receita FROM jsonb_populate_record(null::public.tipos_receita, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.tipos_receita x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.tipos_receita t SET (nome, ativo, ordem, grupo_receita) = (SELECT nome, ativo, ordem, grupo_receita FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSIF p_tabela='tipos_servico_tecnico' THEN
    IF p_id IS NULL THEN INSERT INTO public.tipos_servico_tecnico (nome, ativo, ordem, categoria) SELECT nome, ativo, ordem, categoria FROM jsonb_populate_record(null::public.tipos_servico_tecnico, jsonb_build_object('ativo', true, 'ordem', 0) || v_d) RETURNING id INTO v_id;
    ELSE SELECT to_jsonb(x) INTO v_old FROM public.tipos_servico_tecnico x WHERE x.id=p_id; IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO'); END IF;
    UPDATE public.tipos_servico_tecnico t SET (nome, ativo, ordem, categoria) = (SELECT nome, ativo, ordem, categoria FROM jsonb_populate_record(t, v_d)) WHERE t.id=p_id RETURNING t.id INTO v_id; END IF;
  ELSE RETURN jsonb_build_object('ok', false, 'code', 'TABELA_INVALIDA');
  END IF;
  INSERT INTO public.audit_logs (user_id, module_key, action, old_value, new_value)
  VALUES (v_uid, 'admin_parametros', CASE WHEN p_id IS NULL THEN 'criar' ELSE 'editar' END,
          v_old, jsonb_build_object('tabela', p_tabela, 'id', v_id) || p_dados);
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_cadastro_ativo(p_tabela text, p_id uuid, p_ativo boolean, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_old jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid,'administrador') OR public.has_permission(v_uid,'admin_parametros','administrar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;
  IF false THEN NULL;
  ELSIF p_tabela='cargos' THEN UPDATE public.cargos x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.cargos o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='categorias_financeiras' THEN UPDATE public.categorias_financeiras x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.categorias_financeiras o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='categorias_pecas' THEN UPDATE public.categorias_pecas x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.categorias_pecas o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='centros_custo' THEN UPDATE public.centros_custo x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.centros_custo o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='folha_tipos_lancamento' THEN UPDATE public.folha_tipos_lancamento x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.folha_tipos_lancamento o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='formas_pagamento' THEN UPDATE public.formas_pagamento x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.formas_pagamento o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='fornecedores' THEN UPDATE public.fornecedores x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.fornecedores o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='niveis_desempenho' THEN UPDATE public.niveis_desempenho x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.niveis_desempenho o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='setores' THEN UPDATE public.setores x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.setores o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='subcategorias_financeiras' THEN UPDATE public.subcategorias_financeiras x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.subcategorias_financeiras o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='tipos_custo' THEN UPDATE public.tipos_custo x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.tipos_custo o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='tipos_receita' THEN UPDATE public.tipos_receita x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.tipos_receita o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSIF p_tabela='tipos_servico_tecnico' THEN UPDATE public.tipos_servico_tecnico x SET ativo=p_ativo FROM (SELECT to_jsonb(o) j FROM public.tipos_servico_tecnico o WHERE o.id=p_id) s WHERE x.id=p_id RETURNING s.j INTO v_old;
  ELSE RETURN jsonb_build_object('ok', false, 'code', 'TABELA_INVALIDA');
  END IF;
  IF v_old IS NULL THEN RETURN jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADO'); END IF;
  INSERT INTO public.audit_logs (user_id, module_key, action, old_value, new_value)
  VALUES (v_uid, 'admin_parametros', CASE WHEN p_ativo THEN 'ativar' ELSE 'desativar' END,
          v_old, jsonb_build_object('tabela', p_tabela, 'id', p_id, 'ativo', p_ativo, 'motivo', p_motivo));
  RETURN jsonb_build_object('ok', true);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_cadastro_dependencias(p_tabela text, p_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_total bigint := 0; v_det jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid,'administrador') OR public.has_permission(v_uid,'admin_parametros','visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;
  WITH s(tb, n) AS (
    SELECT * FROM (VALUES
      ('formas_pagamento','caixa_pagamentos', (SELECT count(*) FROM public.caixa_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','contas_pagar_pagamentos', (SELECT count(*) FROM public.contas_pagar_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','contas_receber_recebimentos', (SELECT count(*) FROM public.contas_receber_recebimentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','folha_pagamentos', (SELECT count(*) FROM public.folha_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','comissao_pagamentos', (SELECT count(*) FROM public.comissao_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('tipos_receita','caixa_lancamentos', (SELECT count(*) FROM public.caixa_lancamentos WHERE p_tabela='tipos_receita' AND tipo_receita_id = p_id)),
      ('tipos_servico_tecnico','producao_tecnica', (SELECT count(*) FROM public.producao_tecnica WHERE p_tabela='tipos_servico_tecnico' AND tipo_servico_id = p_id)),
      ('fornecedores','custos_os', (SELECT count(*) FROM public.custos_os WHERE p_tabela='fornecedores' AND fornecedor_id = p_id)),
      ('fornecedores','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='fornecedores' AND fornecedor_id = p_id)),
      ('fornecedores','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='fornecedores' AND fornecedor_id = p_id)),
      ('categorias_pecas','custos_os', (SELECT count(*) FROM public.custos_os WHERE p_tabela='categorias_pecas' AND categoria_id = p_id)),
      ('categorias_financeiras','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='categorias_financeiras' AND categoria_id = p_id)),
      ('categorias_financeiras','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='categorias_financeiras' AND categoria_id = p_id)),
      ('categorias_financeiras','subcategorias_financeiras', (SELECT count(*) FROM public.subcategorias_financeiras WHERE p_tabela='categorias_financeiras' AND categoria_id = p_id)),
      ('subcategorias_financeiras','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='subcategorias_financeiras' AND subcategoria_id = p_id)),
      ('subcategorias_financeiras','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='subcategorias_financeiras' AND subcategoria_id = p_id)),
      ('centros_custo','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='centros_custo' AND centro_custo_id = p_id)),
      ('centros_custo','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='centros_custo' AND centro_custo_id = p_id)),
      ('tipos_custo','custos_os', (SELECT count(*) FROM public.custos_os WHERE p_tabela='tipos_custo' AND tipo_custo_id = p_id)),
      ('setores','colaboradores', (SELECT count(*) FROM public.colaboradores WHERE p_tabela='setores' AND setor_id = p_id)),
      ('setores','cargos', (SELECT count(*) FROM public.cargos WHERE p_tabela='setores' AND setor_id = p_id)),
      ('cargos','colaboradores', (SELECT count(*) FROM public.colaboradores WHERE p_tabela='cargos' AND cargo_id = p_id)),
      ('folha_tipos_lancamento','folha_lancamentos', (SELECT count(*) FROM public.folha_lancamentos WHERE p_tabela='folha_tipos_lancamento' AND tipo_lancamento_id = p_id))
    ) v(origem, tb, n) WHERE v.origem = p_tabela
  ) SELECT * FROM s LIMIT 0;
  SELECT coalesce(sum(n),0), coalesce(jsonb_agg(jsonb_build_object('tabela',tb,'registros',n)) FILTER (WHERE n>0),'[]'::jsonb)
    INTO v_total, v_det
  FROM (VALUES
      ('formas_pagamento','caixa_pagamentos', (SELECT count(*) FROM public.caixa_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','contas_pagar_pagamentos', (SELECT count(*) FROM public.contas_pagar_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','contas_receber_recebimentos', (SELECT count(*) FROM public.contas_receber_recebimentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','folha_pagamentos', (SELECT count(*) FROM public.folha_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','comissao_pagamentos', (SELECT count(*) FROM public.comissao_pagamentos WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('formas_pagamento','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='formas_pagamento' AND forma_pagamento_id = p_id)),
      ('tipos_receita','caixa_lancamentos', (SELECT count(*) FROM public.caixa_lancamentos WHERE p_tabela='tipos_receita' AND tipo_receita_id = p_id)),
      ('tipos_servico_tecnico','producao_tecnica', (SELECT count(*) FROM public.producao_tecnica WHERE p_tabela='tipos_servico_tecnico' AND tipo_servico_id = p_id)),
      ('fornecedores','custos_os', (SELECT count(*) FROM public.custos_os WHERE p_tabela='fornecedores' AND fornecedor_id = p_id)),
      ('fornecedores','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='fornecedores' AND fornecedor_id = p_id)),
      ('fornecedores','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='fornecedores' AND fornecedor_id = p_id)),
      ('categorias_pecas','custos_os', (SELECT count(*) FROM public.custos_os WHERE p_tabela='categorias_pecas' AND categoria_id = p_id)),
      ('categorias_financeiras','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='categorias_financeiras' AND categoria_id = p_id)),
      ('categorias_financeiras','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='categorias_financeiras' AND categoria_id = p_id)),
      ('categorias_financeiras','subcategorias_financeiras', (SELECT count(*) FROM public.subcategorias_financeiras WHERE p_tabela='categorias_financeiras' AND categoria_id = p_id)),
      ('subcategorias_financeiras','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='subcategorias_financeiras' AND subcategoria_id = p_id)),
      ('subcategorias_financeiras','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='subcategorias_financeiras' AND subcategoria_id = p_id)),
      ('centros_custo','despesas', (SELECT count(*) FROM public.despesas WHERE p_tabela='centros_custo' AND centro_custo_id = p_id)),
      ('centros_custo','contas_pagar', (SELECT count(*) FROM public.contas_pagar WHERE p_tabela='centros_custo' AND centro_custo_id = p_id)),
      ('tipos_custo','custos_os', (SELECT count(*) FROM public.custos_os WHERE p_tabela='tipos_custo' AND tipo_custo_id = p_id)),
      ('setores','colaboradores', (SELECT count(*) FROM public.colaboradores WHERE p_tabela='setores' AND setor_id = p_id)),
      ('setores','cargos', (SELECT count(*) FROM public.cargos WHERE p_tabela='setores' AND setor_id = p_id)),
      ('cargos','colaboradores', (SELECT count(*) FROM public.colaboradores WHERE p_tabela='cargos' AND cargo_id = p_id)),
      ('folha_tipos_lancamento','folha_lancamentos', (SELECT count(*) FROM public.folha_lancamentos WHERE p_tabela='folha_tipos_lancamento' AND tipo_lancamento_id = p_id))
  ) v(origem, tb, n) WHERE v.origem = p_tabela;
  RETURN jsonb_build_object('ok', true, 'total', v_total, 'detalhes', v_det);
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_exportar(p_dataset text, p_inicio date DEFAULT NULL::date, p_fim date DEFAULT NULL::date)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid(); v_rows jsonb;
  v_ini date := coalesce(p_inicio, date_trunc('month', (now() at time zone 'America/Manaus'))::date);
  v_fim date := coalesce(p_fim, (now() at time zone 'America/Manaus')::date);
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid,'administrador') OR public.has_permission(v_uid,'admin_backup','exportar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;
  IF false THEN NULL;
  ELSIF p_dataset = 'caixa' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select l.data_lancamento, l.os, l.cliente, tr.nome as tipo_receita, l.descricao, l.valor_bruto, l.desconto, l.valor_final, l.taxas_total, l.receita_liquida, l.status from public.caixa_lancamentos l left join public.tipos_receita tr on tr.id = l.tipo_receita_id where l.data_lancamento between v_ini and v_fim order by l.data_lancamento limit 5000) t;
  ELSIF p_dataset = 'custos' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select c.data_lancamento, c.os, c.descricao, c.quantidade, c.custo_unitario, c.custo_total, c.devolvido_total, c.status from public.custos_os c where c.data_lancamento between v_ini and v_fim order by c.data_lancamento limit 5000) t;
  ELSIF p_dataset = 'comissoes' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select c.data_referencia, c.os, p.full_name as tecnico, c.base_calculo, c.percentual, c.valor_calculado, c.ajuste_total, c.valor_final, c.status from public.comissoes c left join public.profiles p on p.id = c.tecnico_id where c.data_referencia between v_ini and v_fim order by c.data_referencia limit 5000) t;
  ELSIF p_dataset = 'despesas' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select d.data_lancamento, d.competencia, d.descricao, cf.nome as categoria, cc.nome as centro_custo, d.valor, d.status from public.despesas d left join public.categorias_financeiras cf on cf.id = d.categoria_id left join public.centros_custo cc on cc.id = d.centro_custo_id where d.data_lancamento between v_ini and v_fim order by d.data_lancamento limit 5000) t;
  ELSIF p_dataset = 'contas_pagar' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select c.data_emissao, c.vencimento, c.descricao, f.nome as fornecedor, c.valor_original, c.status from public.contas_pagar c left join public.fornecedores f on f.id = c.fornecedor_id where c.vencimento between v_ini and v_fim order by c.vencimento limit 5000) t;
  ELSIF p_dataset = 'contas_receber' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select c.data_emissao, c.vencimento, c.cliente, c.os, c.descricao, c.valor_original, c.status from public.contas_receber c where c.vencimento between v_ini and v_fim order by c.vencimento limit 5000) t;
  ELSIF p_dataset = 'producao' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select pr.data_execucao, pr.os, p.full_name as tecnico, pr.marca_tv, pr.modelo_tv, ts.nome as tipo_servico, pr.servico_executado, pr.valor_servico, pr.status from public.producao_tecnica pr left join public.profiles p on p.id = pr.tecnico_id left join public.tipos_servico_tecnico ts on ts.id = pr.tipo_servico_id where pr.data_execucao between v_ini and v_fim order by pr.data_execucao limit 5000) t;
  ELSIF p_dataset = 'colaboradores' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select c.nome, c.status, c.data_admissao, c.tipo_vinculo, cg.nome as cargo, s.nome as setor, (select cs.valor from public.colaborador_salarios cs where cs.colaborador_id = c.id and cs.fim_vigencia is null order by cs.inicio_vigencia desc limit 1) as salario_vigente from public.colaboradores c left join public.cargos cg on cg.id = c.cargo_id left join public.setores s on s.id = c.setor_id order by c.nome limit 5000) t;
  ELSIF p_dataset = 'auditoria' THEN
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) INTO v_rows FROM (select a.created_at, p.full_name as usuario, a.module_key, a.action, a.old_value::text, a.new_value::text from public.audit_logs a left join public.profiles p on p.id = a.user_id where (a.created_at at time zone 'America/Manaus')::date between v_ini and v_fim order by a.created_at desc limit 5000) t;
  ELSE RETURN jsonb_build_object('ok', false, 'code', 'DATASET_INVALIDO');
  END IF;
  INSERT INTO public.audit_logs (user_id, module_key, action, new_value)
  VALUES (v_uid, 'admin_backup', 'exportar',
          jsonb_build_object('dataset', p_dataset, 'inicio', v_ini, 'fim', v_fim, 'registros', jsonb_array_length(v_rows)));
  RETURN jsonb_build_object('ok', true, 'dataset', p_dataset, 'inicio', v_ini, 'fim', v_fim, 'linhas', v_rows);
END; $function$;