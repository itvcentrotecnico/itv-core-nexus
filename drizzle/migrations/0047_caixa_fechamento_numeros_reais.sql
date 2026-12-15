CREATE OR REPLACE FUNCTION public.caixa_fechar(p_data_referencia date, p_dinheiro_informado numeric, p_observacao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_faturamento numeric(12,2); v_taxas numeric(12,2); v_liquida numeric(12,2);
  v_ini numeric(12,2); v_sup numeric(12,2); v_san numeric(12,2); v_ent numeric(12,2);
  v_esperado numeric(12,2); v_diferenca numeric(12,2); v_resumo jsonb; v_id uuid;
begin
  if v_uid is null then return jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); end if;
  if not public.has_permission(v_uid,'caixa','fechar') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para fechar o caixa.');
  end if;
  if p_data_referencia is null then return jsonb_build_object('ok',false,'code','DATA_OBRIGATORIA','message','Informe a data do fechamento.'); end if;
  if exists (select 1 from public.caixa_fechamentos f where f.data_referencia=p_data_referencia and f.status='fechado') then
    return jsonb_build_object('ok',false,'code','JA_FECHADO','message','Este dia já está fechado. Reabra o caixa para ajustar.');
  end if;
  if p_dinheiro_informado is null or p_dinheiro_informado < 0 then
    return jsonb_build_object('ok',false,'code','DINHEIRO_INVALIDO','message','Informe o saldo físico contado no caixa.');
  end if;

  select coalesce(sum(l.valor_final),0), coalesce(sum(l.taxas_total),0), coalesce(sum(l.receita_liquida),0)
    into v_faturamento, v_taxas, v_liquida
    from public.caixa_lancamentos l
   where l.status='ativo' and l.data_lancamento = p_data_referencia
     and l.liquida_conta_receber_id is null;

  select coalesce(sum(valor) filter (where tipo='saldo_inicial'),0),
         coalesce(sum(valor) filter (where tipo='suprimento'),0),
         coalesce(sum(valor) filter (where tipo='sangria'),0)
    into v_ini, v_sup, v_san
    from public.caixa_movimentos where data_movimento = p_data_referencia;

  select coalesce(sum(p.valor),0) into v_ent
    from public.caixa_pagamentos p
    join public.caixa_lancamentos l on l.id = p.lancamento_id
    join public.formas_pagamento f on f.id = p.forma_pagamento_id
   where l.status='ativo' and l.data_lancamento = p_data_referencia and f.eh_dinheiro;

  v_esperado := v_ini + v_ent + v_sup - v_san;
  v_diferenca := round(p_dinheiro_informado,2) - v_esperado;

  if v_diferenca <> 0 and nullif(btrim(coalesce(p_observacao,'')),'') is null then
    return jsonb_build_object('ok',false,'code','OBSERVACAO_OBRIGATORIA',
      'message','Há divergência no dinheiro físico. Informe a justificativa para concluir o fechamento.',
      'dinheiro_esperado', v_esperado, 'diferenca', v_diferenca);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('forma',t.nome,'total',t.total,'taxas',t.taxas) order by t.ordem),'[]'::jsonb)
    into v_resumo
    from (select f.nome, f.ordem, sum(p.valor) as total, sum(p.taxa_valor) as taxas
            from public.caixa_pagamentos p
            join public.caixa_lancamentos l on l.id=p.lancamento_id
            join public.formas_pagamento f on f.id=p.forma_pagamento_id
           where l.status='ativo' and l.data_lancamento=p_data_referencia
           group by f.nome, f.ordem) t;

  insert into public.caixa_fechamentos (
    data_referencia, responsavel_id, faturamento_total, taxas_total, receita_liquida,
    dinheiro_esperado, dinheiro_informado, resumo_pagamentos, observacao,
    saldo_inicial, entradas_dinheiro, suprimentos, sangrias, motivo_diferenca
  ) values (
    p_data_referencia, v_uid, v_faturamento, v_taxas, v_liquida,
    v_esperado, round(p_dinheiro_informado,2), v_resumo, nullif(btrim(coalesce(p_observacao,'')),''),
    v_ini, v_ent, v_sup, v_san, case when v_diferenca <> 0 then nullif(btrim(coalesce(p_observacao,'')),'') end
  ) returning id into v_id;

  perform public.registrar_auditoria('caixa','fechar',null,(select to_jsonb(f) from public.caixa_fechamentos f where f.id=v_id));

  return jsonb_build_object('ok',true,'id',v_id,'faturamento_total',v_faturamento,'receita_liquida',v_liquida,
    'saldo_inicial',v_ini,'entradas_dinheiro',v_ent,'suprimentos',v_sup,'sangrias',v_san,
    'dinheiro_esperado',v_esperado,'dinheiro_informado',round(p_dinheiro_informado,2),'diferenca',v_diferenca);
end; $function$;

CREATE OR REPLACE FUNCTION public._caixa_fechamento_recalcular(p_data date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_old public.caixa_fechamentos%rowtype;
  v_fat numeric(12,2); v_taxas numeric(12,2); v_liq numeric(12,2);
  v_ini numeric(12,2); v_sup numeric(12,2); v_san numeric(12,2); v_ent numeric(12,2);
  v_esperado numeric(12,2); v_resumo jsonb;
begin
  if p_data is null or not exists (select 1 from public.caixa_fechamentos f where f.data_referencia = p_data) then
    return;
  end if;

  select coalesce(sum(l.valor_final),0), coalesce(sum(l.taxas_total),0), coalesce(sum(l.receita_liquida),0)
    into v_fat, v_taxas, v_liq
    from public.caixa_lancamentos l
   where l.status='ativo' and l.data_lancamento = p_data
     and l.liquida_conta_receber_id is null;

  select coalesce(sum(valor) filter (where tipo='saldo_inicial'),0),
         coalesce(sum(valor) filter (where tipo='suprimento'),0),
         coalesce(sum(valor) filter (where tipo='sangria'),0)
    into v_ini, v_sup, v_san
    from public.caixa_movimentos where data_movimento = p_data;

  select coalesce(sum(p.valor),0) into v_ent
    from public.caixa_pagamentos p
    join public.caixa_lancamentos l on l.id = p.lancamento_id
    join public.formas_pagamento f on f.id = p.forma_pagamento_id
   where l.status='ativo' and l.data_lancamento = p_data and f.eh_dinheiro;

  v_esperado := v_ini + v_ent + v_sup - v_san;

  select coalesce(jsonb_agg(jsonb_build_object('forma',t.nome,'total',t.total,'taxas',t.taxas) order by t.ordem),'[]'::jsonb)
    into v_resumo
    from (select f.nome, f.ordem, sum(p.valor) as total, sum(p.taxa_valor) as taxas
            from public.caixa_pagamentos p
            join public.caixa_lancamentos l on l.id=p.lancamento_id
            join public.formas_pagamento f on f.id=p.forma_pagamento_id
           where l.status='ativo' and l.data_lancamento=p_data
           group by f.nome, f.ordem) t;

  for v_old in
    select * from public.caixa_fechamentos f where f.data_referencia = p_data for update
  loop
    if v_old.faturamento_total is distinct from v_fat
       or v_old.taxas_total is distinct from v_taxas
       or v_old.receita_liquida is distinct from v_liq
       or v_old.saldo_inicial is distinct from v_ini
       or v_old.entradas_dinheiro is distinct from v_ent
       or v_old.suprimentos is distinct from v_sup
       or v_old.sangrias is distinct from v_san
       or v_old.dinheiro_esperado is distinct from v_esperado
       or v_old.resumo_pagamentos is distinct from v_resumo then
      update public.caixa_fechamentos set
        faturamento_total = v_fat, taxas_total = v_taxas, receita_liquida = v_liq,
        saldo_inicial = v_ini, entradas_dinheiro = v_ent, suprimentos = v_sup, sangrias = v_san,
        dinheiro_esperado = v_esperado, resumo_pagamentos = v_resumo
      where id = v_old.id;

      insert into public.audit_logs (user_id, module_key, action, old_value, new_value)
      values (auth.uid(), 'caixa', 'fechamento_recalculado', to_jsonb(v_old),
              (select to_jsonb(f) from public.caixa_fechamentos f where f.id = v_old.id));
    end if;
  end loop;
end; $function$;

REVOKE ALL ON FUNCTION public._caixa_fechamento_recalcular(date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.caixa_fechamento_sync_tg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_new date; v_old date;
begin
  if tg_table_name = 'caixa_lancamentos' then
    if tg_op <> 'DELETE' then v_new := new.data_lancamento; end if;
    if tg_op <> 'INSERT' then v_old := old.data_lancamento; end if;
  elsif tg_table_name = 'caixa_movimentos' then
    if tg_op <> 'DELETE' then v_new := new.data_movimento; end if;
    if tg_op <> 'INSERT' then v_old := old.data_movimento; end if;
  elsif tg_table_name = 'caixa_pagamentos' then
    if tg_op <> 'DELETE' then
      select l.data_lancamento into v_new from public.caixa_lancamentos l where l.id = new.lancamento_id;
    end if;
    if tg_op <> 'INSERT' then
      select l.data_lancamento into v_old from public.caixa_lancamentos l where l.id = old.lancamento_id;
    end if;
  end if;

  perform public._caixa_fechamento_recalcular(v_new);
  if v_old is distinct from v_new then
    perform public._caixa_fechamento_recalcular(v_old);
  end if;
  return null;
end; $function$;

REVOKE ALL ON FUNCTION public.caixa_fechamento_sync_tg() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS zz_caixa_lancamentos_fechamento_sync ON public.caixa_lancamentos;
CREATE TRIGGER zz_caixa_lancamentos_fechamento_sync
  AFTER INSERT OR UPDATE OR DELETE ON public.caixa_lancamentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_fechamento_sync_tg();

DROP TRIGGER IF EXISTS zz_caixa_pagamentos_fechamento_sync ON public.caixa_pagamentos;
CREATE TRIGGER zz_caixa_pagamentos_fechamento_sync
  AFTER INSERT OR UPDATE OR DELETE ON public.caixa_pagamentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_fechamento_sync_tg();

DROP TRIGGER IF EXISTS zz_caixa_movimentos_fechamento_sync ON public.caixa_movimentos;
CREATE TRIGGER zz_caixa_movimentos_fechamento_sync
  AFTER INSERT OR UPDATE OR DELETE ON public.caixa_movimentos
  FOR EACH ROW EXECUTE FUNCTION public.caixa_fechamento_sync_tg();

DO $$
declare d date;
begin
  for d in select data_referencia from public.caixa_fechamentos loop
    perform public._caixa_fechamento_recalcular(d);
  end loop;
end $$;
