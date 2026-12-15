CREATE OR REPLACE FUNCTION public._contas_pagar_recalcular_status(p_conta uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_pago numeric(12,2);
  v_valor numeric(12,2);
  v_status text;
  v_despesa uuid;
  v_novo public.conta_pagar_status;
begin
  select c.valor_original, c.status::text, c.despesa_id
    into v_valor, v_status, v_despesa
    from public.contas_pagar c where c.id = p_conta;
  if not found or v_status = 'cancelado' then
    return;
  end if;

  select coalesce(sum(p.valor), 0)::numeric(12,2) into v_pago
    from public.contas_pagar_pagamentos p where p.conta_pagar_id = p_conta;

  v_novo := case
    when v_pago >= v_valor then 'pago'::public.conta_pagar_status
    when v_pago > 0 then 'parcialmente_pago'::public.conta_pagar_status
    else 'pendente'::public.conta_pagar_status
  end;

  update public.contas_pagar set status = v_novo, updated_at = now()
   where id = p_conta and status is distinct from v_novo;

  if v_despesa is not null then
    update public.despesas set
      status = case when v_pago >= v_valor then 'paga'::public.despesa_status else 'pendente'::public.despesa_status end,
      updated_at = now()
    where id = v_despesa and status <> 'cancelada'
      and status is distinct from (case when v_pago >= v_valor then 'paga'::public.despesa_status else 'pendente'::public.despesa_status end);
  end if;
end;
$function$;

REVOKE ALL ON FUNCTION public._contas_pagar_recalcular_status(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.contas_pagar_valor_sync_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  perform public._contas_pagar_recalcular_status(new.id);
  return new;
end;
$function$;

REVOKE ALL ON FUNCTION public.contas_pagar_valor_sync_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS contas_pagar_valor_sync ON public.contas_pagar;
CREATE TRIGGER contas_pagar_valor_sync
AFTER UPDATE OF valor_original ON public.contas_pagar
FOR EACH ROW
WHEN (old.valor_original IS DISTINCT FROM new.valor_original)
EXECUTE FUNCTION public.contas_pagar_valor_sync_status();

-- Corrige contas cujo valor foi ajustado antes desta regra existir
DO $$
declare r record;
begin
  for r in
    select c.id, c.descricao, c.status::text as status, c.valor_original, coalesce(sum(p.valor), 0)::numeric(12,2) as pago
      from public.contas_pagar c
      left join public.contas_pagar_pagamentos p on p.conta_pagar_id = c.id
     where c.status <> 'cancelado'
     group by c.id
    having (c.status <> 'pago' and coalesce(sum(p.valor), 0) >= c.valor_original)
        or (c.status = 'pago' and coalesce(sum(p.valor), 0) < c.valor_original)
  loop
    perform public._contas_pagar_recalcular_status(r.id);
    insert into public.audit_logs(module_key, action, old_value, new_value)
    values ('financeiro', 'conta_pagar_status_recalculado',
      jsonb_build_object('conta_id', r.id, 'descricao', r.descricao, 'status', r.status, 'valor', r.valor_original, 'pago', r.pago),
      jsonb_build_object('conta_id', r.id, 'status', (select c.status::text from public.contas_pagar c where c.id = r.id),
        'motivo', 'Valor do mês ajustado para o total já pago (pagamento antecipado com desconto)'));
  end loop;
end $$;