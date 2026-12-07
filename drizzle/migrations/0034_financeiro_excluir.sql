
CREATE OR REPLACE FUNCTION public._fin_conta_bloqueio_exclusao(p_conta uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
declare v_pago numeric(12,2); v_qtd int;
begin
  select coalesce(sum(valor),0)::numeric(12,2), count(*) into v_pago, v_qtd
    from public.contas_pagar_pagamentos where conta_pagar_id = p_conta;
  if v_pago > 0 then
    return 'Esta conta já tem pagamento. Estorne o pagamento primeiro ou use Cancelar.';
  end if;
  if v_qtd > 0 then
    return 'Esta conta tem pagamento estornado no histórico. Use Cancelar para preservar o histórico.';
  end if;
  if exists (select 1 from public.terceirizados_lotes where conta_pagar_id = p_conta) then
    return 'Esta conta pertence a um lote de terceirizados e não pode ser excluída. Use Cancelar.';
  end if;
  return null;
end $$;
REVOKE ALL ON FUNCTION public._fin_conta_bloqueio_exclusao(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fin_excluir_despesa(p_id uuid, p_motivo text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  v_uid uuid := auth.uid();
  v_d public.despesas%rowtype;
  v_c jsonb; v_custo jsonb; v_bloq text;
begin
  if v_uid is null then return jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); end if;
  if not public.has_permission(v_uid,'financeiro','excluir') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para excluir no Financeiro.'); end if;
  if nullif(btrim(coalesce(p_motivo,'')),'') is null then
    return jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo da exclusão.'); end if;
  select * into v_d from public.despesas where id = p_id for update;
  if not found then return jsonb_build_object('ok',false,'code','NAO_ENCONTRADA','message','Despesa não encontrada.'); end if;
  if v_d.conta_pagar_id is not null then
    v_bloq := public._fin_conta_bloqueio_exclusao(v_d.conta_pagar_id);
    if v_bloq is not null then return jsonb_build_object('ok',false,'code','TEM_PAGAMENTO','message',v_bloq); end if;
    select to_jsonb(c) into v_c from public.contas_pagar c where c.id = v_d.conta_pagar_id;
  end if;
  if v_d.custo_os_id is not null then
    if exists (select 1 from public.custos_estornos where custo_os_id = v_d.custo_os_id)
       or exists (select 1 from public.estoque_movimentos where custo_os_id = v_d.custo_os_id) then
      return jsonb_build_object('ok',false,'code','CUSTO_COM_HISTORICO','message','O custo de OS desta despesa tem estorno ou movimento de estoque. Use Cancelar.');
    end if;
    select to_jsonb(co) into v_custo from public.custos_os co where co.id = v_d.custo_os_id;
  end if;

  update public.contas_pagar set despesa_id = null where despesa_id = p_id;
  update public.despesas set conta_pagar_id = null, custo_os_id = null where id = p_id;
  if v_d.conta_pagar_id is not null then delete from public.contas_pagar where id = v_d.conta_pagar_id; end if;
  if v_d.custo_os_id is not null then delete from public.custos_os where id = v_d.custo_os_id; end if;
  delete from public.despesas where id = p_id;

  perform public.registrar_auditoria('financeiro','despesa_excluir',
    jsonb_build_object('despesa',to_jsonb(v_d),'conta_pagar',v_c,'custo_os',v_custo),
    jsonb_build_object('motivo',btrim(p_motivo),'comprovante_path',v_d.comprovante_path));
  return jsonb_build_object('ok',true,'id',p_id,
    'comprovantes', case when v_d.comprovante_path is null then '[]'::jsonb else jsonb_build_array(v_d.comprovante_path) end);
end $$;

CREATE OR REPLACE FUNCTION public.fin_excluir_conta_pagar(p_id uuid, p_motivo text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare v_uid uuid := auth.uid(); v_c public.contas_pagar%rowtype; v_bloq text;
begin
  if v_uid is null then return jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); end if;
  if not public.has_permission(v_uid,'financeiro','excluir') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para excluir no Financeiro.'); end if;
  if nullif(btrim(coalesce(p_motivo,'')),'') is null then
    return jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo da exclusão.'); end if;
  select * into v_c from public.contas_pagar where id = p_id for update;
  if not found then return jsonb_build_object('ok',false,'code','NAO_ENCONTRADA','message','Conta não encontrada.'); end if;
  if v_c.despesa_id is not null then return public.fin_excluir_despesa(v_c.despesa_id, p_motivo); end if;
  v_bloq := public._fin_conta_bloqueio_exclusao(p_id);
  if v_bloq is not null then return jsonb_build_object('ok',false,'code','TEM_PAGAMENTO','message',v_bloq); end if;
  update public.despesas set conta_pagar_id = null where conta_pagar_id = p_id;
  delete from public.contas_pagar where id = p_id;
  perform public.registrar_auditoria('financeiro','conta_pagar_excluir', to_jsonb(v_c), jsonb_build_object('motivo',btrim(p_motivo)));
  return jsonb_build_object('ok',true,'id',p_id,'comprovantes','[]'::jsonb);
end $$;

CREATE OR REPLACE FUNCTION public.fin_conta_fixa_exclusao_previa(p_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if not public.has_permission(auth.uid(),'financeiro','excluir') then
    return jsonb_build_object('ok',false,'message','Você não tem permissão para excluir no Financeiro.'); end if;
  return (select jsonb_build_object('ok',true,
    'geradas', count(*),
    'pendentes', count(*) filter (where c.status='pendente' and public._fin_conta_bloqueio_exclusao(c.id) is null),
    'pendentes_valor', coalesce(sum(c.valor_original) filter (where c.status='pendente' and public._fin_conta_bloqueio_exclusao(c.id) is null),0)::numeric(12,2),
    'preservadas', count(*) filter (where not (c.status='pendente' and public._fin_conta_bloqueio_exclusao(c.id) is null)))
    from public.contas_pagar c where c.conta_fixa_id = p_id);
end $$;

CREATE OR REPLACE FUNCTION public.fin_excluir_conta_fixa(p_id uuid, p_motivo text, p_excluir_pendentes boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare v_uid uuid := auth.uid(); v_m public.contas_fixas%rowtype; v_apagadas jsonb; v_preservadas jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); end if;
  if not public.has_permission(v_uid,'financeiro','excluir') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para excluir no Financeiro.'); end if;
  if nullif(btrim(coalesce(p_motivo,'')),'') is null then
    return jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo da exclusão.'); end if;
  select * into v_m from public.contas_fixas where id = p_id for update;
  if not found then return jsonb_build_object('ok',false,'code','NAO_ENCONTRADA','message','Modelo não encontrado.'); end if;

  if coalesce(p_excluir_pendentes,false) then
    select coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) into v_apagadas from public.contas_pagar c
      where c.conta_fixa_id = p_id and c.status='pendente' and c.despesa_id is null
        and public._fin_conta_bloqueio_exclusao(c.id) is null;
    update public.despesas set conta_pagar_id = null
      where conta_pagar_id in (select (e->>'id')::uuid from jsonb_array_elements(v_apagadas) e);
    delete from public.contas_pagar where id in (select (e->>'id')::uuid from jsonb_array_elements(v_apagadas) e);
  else v_apagadas := '[]'::jsonb; end if;

  select coalesce(jsonb_agg(c.id),'[]'::jsonb) into v_preservadas from public.contas_pagar c where c.conta_fixa_id = p_id;
  update public.contas_pagar set conta_fixa_id = null, natureza = 'fixa', updated_by = v_uid where conta_fixa_id = p_id;
  delete from public.contas_fixas where id = p_id;

  perform public.registrar_auditoria('financeiro','conta_fixa_excluir',
    jsonb_build_object('modelo',to_jsonb(v_m),'contas_excluidas',v_apagadas),
    jsonb_build_object('motivo',btrim(p_motivo),'contas_preservadas_desvinculadas',v_preservadas));
  return jsonb_build_object('ok',true,'id',p_id,'excluidas',jsonb_array_length(v_apagadas),'preservadas',jsonb_array_length(v_preservadas));
end $$;

REVOKE ALL ON FUNCTION public.fin_excluir_despesa(uuid,text) FROM public, anon;
REVOKE ALL ON FUNCTION public.fin_excluir_conta_pagar(uuid,text) FROM public, anon;
REVOKE ALL ON FUNCTION public.fin_conta_fixa_exclusao_previa(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.fin_excluir_conta_fixa(uuid,text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fin_excluir_despesa(uuid,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fin_excluir_conta_pagar(uuid,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fin_conta_fixa_exclusao_previa(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fin_excluir_conta_fixa(uuid,text,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.contas_pagar_estornar_pagamento(p_pagamento_id uuid, p_motivo text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_mov public.contas_pagar_pagamentos%rowtype;
  v_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'NAO_AUTENTICADO', 'message', 'Sua sessão expirou. Entre novamente.');
  end if;
  if not (public.has_permission(v_uid, 'financeiro', 'estornar') or public.has_permission(v_uid, 'financeiro', 'reabrir')) then
    return jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO', 'message', 'Você não tem permissão para estornar pagamentos.');
  end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then
    return jsonb_build_object('ok', false, 'code', 'MOTIVO_OBRIGATORIO', 'message', 'Informe o motivo do estorno.');
  end if;
  select * into v_mov from public.contas_pagar_pagamentos pg where pg.id = p_pagamento_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADO', 'message', 'Pagamento não encontrado.');
  end if;
  if v_mov.estorno_de_id is not null then
    return jsonb_build_object('ok', false, 'code', 'MOVIMENTO_ESTORNO', 'message', 'Movimentos de estorno não podem ser estornados.');
  end if;
  if exists (select 1 from public.contas_pagar_pagamentos e where e.estorno_de_id = p_pagamento_id) then
    return jsonb_build_object('ok', false, 'code', 'JA_ESTORNADO', 'message', 'Este pagamento já foi estornado.');
  end if;
  if exists (select 1 from public.contas_pagar c where c.id = v_mov.conta_pagar_id and c.status = 'cancelado') then
    return jsonb_build_object('ok', false, 'code', 'CONTA_CANCELADA', 'message', 'A conta está cancelada.');
  end if;
  insert into public.contas_pagar_pagamentos (
    conta_pagar_id, data_pagamento, valor, forma_pagamento_id, observacao, estorno_de_id, motivo_estorno, pago_por
  ) values (
    v_mov.conta_pagar_id, (now() at time zone 'America/Manaus')::date, -v_mov.valor,
    v_mov.forma_pagamento_id,
    'Estorno do pagamento de ' || to_char(v_mov.data_pagamento, 'DD/MM/YYYY'),
    p_pagamento_id, btrim(p_motivo), v_uid
  ) returning id into v_id;
  perform public.registrar_auditoria('financeiro', 'conta_pagar_estornar_pagamento', to_jsonb(v_mov),
    (select to_jsonb(pg) from public.contas_pagar_pagamentos pg where pg.id = v_id));
  return jsonb_build_object('ok', true, 'id', v_id, 'estorno_de', p_pagamento_id);
end;
$function$;

CREATE POLICY "Financeiro exclui comprovantes orfaos" ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'financeiro-comprovantes'
  AND public.has_permission((select auth.uid()), 'financeiro', 'excluir')
  AND NOT EXISTS (select 1 from public.despesas d where d.comprovante_path = storage.objects.name)
  AND NOT EXISTS (select 1 from public.contas_pagar_pagamentos p where p.comprovante_path = storage.objects.name)
  AND NOT EXISTS (select 1 from public.folha_pagamentos f where f.comprovante_path = storage.objects.name)
  AND NOT EXISTS (select 1 from public.colaborador_adiantamentos a where a.comprovante_path = storage.objects.name)
);
