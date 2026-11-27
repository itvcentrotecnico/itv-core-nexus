CREATE OR REPLACE FUNCTION public.admin_cadastro_dependencias(p_tabela text, p_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_total bigint := 0; v_det jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid,'administrador') OR public.has_permission(v_uid,'admin_parametros','visualizar')) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  END IF;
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