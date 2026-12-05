CREATE OR REPLACE FUNCTION public.dre_gerencial(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_bruto numeric(12,2); v_desc numeric(12,2); v_taxas numeric(12,2); v_liquida numeric(12,2);
  v_custos numeric(12,2); v_comis numeric(12,2); v_entrega numeric(12,2); v_trib numeric(12,2);
  v_desp numeric(12,2); v_folha numeric(12,2); v_margem numeric(12,2); v_result numeric(12,2);
  v_reconhecimento text;
begin
  if v_uid is null or not public.has_permission(v_uid,'financeiro','visualizar') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para visualizar o Financeiro.');
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    return jsonb_build_object('ok',false,'code','PERIODO_INVALIDO','message','Período inválido.');
  end if;

  select coalesce(sum(l.valor_bruto),0), coalesce(sum(l.desconto),0), coalesce(sum(l.taxas_total),0), coalesce(sum(l.receita_liquida),0)
    into v_bruto, v_desc, v_taxas, v_liquida
    from public.caixa_lancamentos l
   where l.status = 'ativo' and l.liquida_conta_receber_id is null and l.data_lancamento between p_from and p_to;

  select coalesce(sum(c.custo_total - c.devolvido_total),0) into v_custos
    from public.custos_os c
   where c.status in ('registrado','confirmado') and c.data_lancamento between p_from and p_to;

  select coalesce(sum(c.valor_final),0) into v_comis
    from public.comissoes c
   where c.status <> 'cancelada' and c.data_referencia between p_from and p_to;

  v_reconhecimento := coalesce((select value->>'comissao_entrega_reconhecimento' from public.settings where key='governanca'),'validada');

  select coalesce(sum(ce.valor),0) into v_entrega
    from public.comissoes_entrega ce
    join public.caixa_lancamentos l on l.id = ce.caixa_lancamento_id
   where l.data_lancamento between p_from and p_to
     and ce.status = any (
       case when v_reconhecimento = 'paga'
         then array['paga']::public.comissao_entrega_status[]
         else array['validada','paga']::public.comissao_entrega_status[]
       end
     );

  select coalesce(sum(t.valor),0) into v_trib
    from public.tributos t
   where t.status in ('previsto','confirmado','pago')
     and t.competencia between date_trunc('month',p_from)::date and date_trunc('month',p_to)::date;

  select coalesce(sum(d.valor),0) into v_desp
    from public.despesas d
   where d.status <> 'cancelada' and d.competencia between p_from and p_to;

  select coalesce(sum(case when l.natureza='provento' then l.valor else -l.valor end),0) into v_folha
    from public.folha_lancamentos l
    join public.folha_competencias fc on fc.id = l.competencia_id
   where l.cancelado_em is null and fc.status in ('aprovada','paga','fechada')
     and fc.competencia between p_from and p_to;

  v_margem := v_liquida - v_custos - v_comis - v_entrega - v_trib;
  v_result := v_margem - v_desp - v_folha;

  return jsonb_build_object('ok',true,
    'faturamento_bruto',v_bruto,'descontos',v_desc,'taxas_recebimento',v_taxas,'receita_liquida',v_liquida,
    'custos_diretos',v_custos,'comissoes_tecnicas',v_comis,'comissoes_entrega',v_entrega,
    'comissoes_total', v_comis + v_entrega,
    'comissao_sobre_receita', case when v_liquida>0 then round((v_comis+v_entrega)/v_liquida*100,2) else 0 end,
    'desconto_sobre_faturamento', case when v_bruto>0 then round(v_desc/v_bruto*100,2) else 0 end,
    'tributos',v_trib,'margem_contribuicao',v_margem,'despesas_operacionais',v_desp,'folha_gerencial',v_folha,
    'resultado_operacional',v_result,
    'margem_operacional', case when v_liquida>0 then round(v_result/v_liquida*100,2) else 0 end,
    'reconhecimento_entrega', v_reconhecimento);
end; $function$;