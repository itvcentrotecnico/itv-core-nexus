CREATE OR REPLACE FUNCTION public.caixa_atualizar_lancamento(p_id uuid, p_data date, p_os text DEFAULT NULL::text, p_cliente text DEFAULT NULL::text, p_tipo_receita_id uuid DEFAULT NULL::uuid, p_descricao text DEFAULT NULL::text, p_tecnico_id uuid DEFAULT NULL::uuid, p_valor_bruto numeric DEFAULT NULL::numeric, p_desconto numeric DEFAULT 0, p_observacao text DEFAULT NULL::text, p_pagamentos jsonb DEFAULT '[]'::jsonb, p_confirmar_duplicidade boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_os text := nullif(btrim(coalesce(p_os, '')), '');
  v_antigo public.caixa_lancamentos%rowtype;
  v_valor_final numeric(12,2);
  v_soma numeric(12,2);
  v_dup record;
  v_pg jsonb;
  v_forma record;
  v_parc int;
  v_res jsonb;
  v_iguais boolean;
  v_conf record;
  v_desfeitas int := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'NAO_AUTENTICADO', 'message', 'Sua sessão expirou. Entre novamente.');
  end if;
  if not public.has_permission(v_uid, 'caixa', 'editar') then
    return jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para editar lançamentos.');
  end if;

  select * into v_antigo from public.caixa_lancamentos l where l.id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADO', 'message', 'Lançamento não encontrado.');
  end if;
  if v_antigo.status <> 'ativo' then
    return jsonb_build_object('ok', false, 'code', 'NAO_EDITAVEL', 'message', 'Somente lançamentos ativos podem ser editados.');
  end if;
  if p_data is null then
    return jsonb_build_object('ok', false, 'code', 'DATA_OBRIGATORIA', 'message', 'Informe a data do lançamento.');
  end if;
  if (public.caixa_periodo_fechado(v_antigo.data_lancamento) or public.caixa_periodo_fechado(p_data))
     and not public.has_permission(v_uid, 'caixa', 'administrar') then
    return jsonb_build_object('ok', false, 'code', 'PERIODO_FECHADO', 'message', 'O caixa deste dia está fechado. Reabra o caixa do dia, informando o motivo, para corrigir o lançamento.');
  end if;
  if p_data > ((now() at time zone 'America/Manaus')::date)
     and not public.has_permission(v_uid, 'caixa', 'administrar') then
    return jsonb_build_object('ok', false, 'code', 'DATA_FUTURA', 'message', 'Não é permitido lançar em data futura.');
  end if;
  if p_tipo_receita_id is null
     or not exists (select 1 from public.tipos_receita t where t.id = p_tipo_receita_id and t.ativo) then
    return jsonb_build_object('ok', false, 'code', 'TIPO_INVALIDO', 'message', 'Selecione o tipo de receita.');
  end if;
  if p_valor_bruto is null or p_valor_bruto <= 0 then
    return jsonb_build_object('ok', false, 'code', 'VALOR_OBRIGATORIO', 'message', 'Informe o valor bruto.');
  end if;
  if coalesce(p_desconto, 0) < 0 then
    return jsonb_build_object('ok', false, 'code', 'DESCONTO_INVALIDO', 'message', 'O desconto não pode ser negativo.');
  end if;

  v_valor_final := round(p_valor_bruto, 2) - round(coalesce(p_desconto, 0), 2);
  if v_valor_final < 0 then
    return jsonb_build_object('ok', false, 'code', 'VALOR_FINAL_NEGATIVO', 'message', 'O desconto não pode ser maior que o valor bruto.');
  end if;

  if p_tecnico_id is not null
     and not exists (select 1 from public.profiles pr where pr.id = p_tecnico_id and pr.active) then
    return jsonb_build_object('ok', false, 'code', 'TECNICO_INVALIDO', 'message', 'Técnico não encontrado ou inativo.');
  end if;

  if v_os is not null and not p_confirmar_duplicidade then
    select l.id, l.data_lancamento, l.cliente, l.valor_final, pr.full_name as responsavel
      into v_dup
      from public.caixa_lancamentos l
      left join public.profiles pr on pr.id = l.responsavel_id
     where l.os = v_os and l.status = 'ativo' and l.id <> p_id
     order by l.created_at desc
     limit 1;
    if found then
      return jsonb_build_object('ok', false, 'code', 'OS_DUPLICADA',
        'message', 'Atenção — esta OS já possui lançamento financeiro.',
        'existente', jsonb_build_object('os', v_os, 'data', v_dup.data_lancamento, 'cliente', v_dup.cliente,
                                        'valor', v_dup.valor_final, 'responsavel', v_dup.responsavel));
    end if;
  end if;

  if p_pagamentos is null or jsonb_typeof(p_pagamentos) <> 'array' or jsonb_array_length(p_pagamentos) = 0 then
    return jsonb_build_object('ok', false, 'code', 'PAGAMENTO_OBRIGATORIO', 'message', 'Informe ao menos uma forma de pagamento.');
  end if;

  select coalesce(sum(round((pg ->> 'valor')::numeric, 2)), 0) into v_soma
    from jsonb_array_elements(p_pagamentos) as pg;
  if v_soma <> v_valor_final then
    return jsonb_build_object('ok', false, 'code', 'SOMA_PAGAMENTOS',
      'message', 'A soma dos pagamentos não corresponde ao valor final.',
      'valor_final', v_valor_final, 'total_informado', v_soma, 'diferenca', v_valor_final - v_soma);
  end if;

  for v_pg in select value from jsonb_array_elements(p_pagamentos) loop
    select * into v_forma from public.formas_pagamento f
     where f.id = (v_pg ->> 'forma_pagamento_id')::uuid and f.ativo;
    if v_forma is null then
      return jsonb_build_object('ok', false, 'code', 'FORMA_INVALIDA', 'message', 'Forma de pagamento inválida ou inativa.');
    end if;
    if coalesce((v_pg ->> 'valor')::numeric, 0) <= 0 then
      return jsonb_build_object('ok', false, 'code', 'PAGAMENTO_VALOR', 'message', 'Todo pagamento deve ter valor maior que zero.');
    end if;
    v_parc := greatest(coalesce((v_pg->>'parcelas')::integer,1),1);
    if v_parc > 1 and not v_forma.permite_parcelamento then
      return jsonb_build_object('ok',false,'code','PARCELAMENTO_NAO_PERMITIDO',
        'message', format('A forma %s não permite parcelamento.', v_forma.nome));
    end if;
    if v_parc > greatest(v_forma.max_parcelas,1) then
      return jsonb_build_object('ok',false,'code','PARCELAS_ACIMA_LIMITE',
        'message', format('A forma %s permite no máximo %sx.', v_forma.nome, greatest(v_forma.max_parcelas,1)));
    end if;
  end loop;

  -- Os pagamentos só são regravados quando mudam: assim uma correção de cliente, OS ou
  -- descrição não mexe em taxas nem na conferência já feita pelo Financeiro.
  with atual as (
    select p.forma_pagamento_id as forma, p.valor::numeric(12,2) as valor, p.parcelas::int as parc,
           coalesce(p.adquirente, '') as adq, coalesce(p.canal, '') as canal
      from public.caixa_pagamentos p where p.lancamento_id = p_id
  ), novo as (
    select f.id as forma, round((e ->> 'valor')::numeric, 2)::numeric(12,2) as valor,
           greatest(coalesce((e ->> 'parcelas')::integer, 1), 1) as parc,
           case when f.eh_dinheiro then '' else coalesce(nullif(btrim(coalesce(e ->> 'adquirente', '')), ''), '') end as adq,
           case when f.eh_dinheiro then '' else coalesce(nullif(btrim(coalesce(e ->> 'canal', '')), ''), '') end as canal
      from jsonb_array_elements(p_pagamentos) e
      join public.formas_pagamento f on f.id = (e ->> 'forma_pagamento_id')::uuid
  )
  select p_data = v_antigo.data_lancamento
     and not exists (select 1 from jsonb_array_elements(p_pagamentos) e
                      where nullif(e ->> 'taxa_percentual_manual', '') is not null)
     and not exists (
       select 1 from (
         (select * from atual except all select * from novo)
         union all
         (select * from novo except all select * from atual)
       ) d)
    into v_iguais;

  update public.caixa_lancamentos set
    data_lancamento = p_data,
    os = v_os,
    cliente = nullif(btrim(coalesce(p_cliente, '')), ''),
    tipo_receita_id = p_tipo_receita_id,
    descricao = nullif(btrim(coalesce(p_descricao, '')), ''),
    tecnico_id = p_tecnico_id,
    valor_bruto = round(p_valor_bruto, 2),
    desconto = round(coalesce(p_desconto, 0), 2),
    receita_liquida = v_valor_final - coalesce((
      select sum(p.taxa_valor) from public.caixa_pagamentos p where p.lancamento_id = p_id), 0),
    observacao = nullif(btrim(coalesce(p_observacao, '')), ''),
    alerta_duplicidade = (v_os is not null and p_confirmar_duplicidade),
    updated_by = v_uid
  where id = p_id;

  if not v_iguais then
    -- O pagamento mudou: a conferência anterior deixa de valer e fica guardada na auditoria.
    for v_conf in
      select c.* from public.recebimentos_conferencias c
        join public.caixa_pagamentos p on p.id = c.caixa_pagamento_id
       where p.lancamento_id = p_id
    loop
      perform public.registrar_auditoria('financeiro', 'conferencia_desfeita_edicao',
        to_jsonb(v_conf) || jsonb_build_object('lancamento_id', p_id),
        jsonb_build_object('lancamento_id', p_id, 'motivo', 'Pagamento alterado na edição do lançamento do Caixa'));
      if v_conf.status <> 'pendente' then v_desfeitas := v_desfeitas + 1; end if;
    end loop;
    delete from public.recebimentos_conferencias c
     using public.caixa_pagamentos p
     where p.id = c.caixa_pagamento_id and p.lancamento_id = p_id;

    delete from public.caixa_pagamentos where lancamento_id = p_id;

    v_res := public.caixa_pagamentos_gravar(p_id, p_data, p_pagamentos, v_uid);
    if not (v_res->>'ok')::boolean then
      raise exception using errcode = 'P0001', message = coalesce(v_res->>'message','Não foi possível calcular a taxa de recebimento.');
    end if;
  end if;

  perform public.registrar_auditoria('caixa', 'editar', to_jsonb(v_antigo),
    (select to_jsonb(l) from public.caixa_lancamentos l where l.id = p_id));

  return jsonb_build_object('ok', true, 'id', p_id, 'valor_final', v_valor_final,
    'pagamentos_mantidos', v_iguais, 'conferencias_desfeitas', v_desfeitas);
exception when sqlstate 'P0001' then
  return jsonb_build_object('ok', false, 'code', 'TAXA_NAO_CONFIGURADA', 'message', SQLERRM);
end;
$function$;