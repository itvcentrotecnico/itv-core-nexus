CREATE OR REPLACE FUNCTION public._fin_conta_bloqueio_exclusao(p_conta uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
declare v_pago numeric(12,2);
begin
  select coalesce(sum(valor),0)::numeric(12,2) into v_pago
    from public.contas_pagar_pagamentos where conta_pagar_id = p_conta;
  if v_pago <> 0 then
    return 'Esta conta já tem pagamento. Estorne o pagamento primeiro ou use Cancelar.';
  end if;
  if exists (select 1 from public.terceirizados_lotes where conta_pagar_id = p_conta) then
    return 'Esta conta pertence a um lote de terceirizados e não pode ser excluída. Use Cancelar.';
  end if;
  return null;
end $$;
REVOKE ALL ON FUNCTION public._fin_conta_bloqueio_exclusao(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public._fin_conta_apagar_pagamentos_estornados()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare v_pags jsonb;
begin
  select jsonb_agg(to_jsonb(p) order by p.created_at) into v_pags
    from public.contas_pagar_pagamentos p where p.conta_pagar_id = OLD.id;
  if v_pags is null then return OLD; end if;
  if (select coalesce(sum(valor),0) from public.contas_pagar_pagamentos where conta_pagar_id = OLD.id) <> 0 then
    raise exception 'Esta conta já tem pagamento. Estorne o pagamento primeiro ou use Cancelar.';
  end if;
  perform public.registrar_auditoria('financeiro','conta_pagar_pagamentos_excluir',
    jsonb_build_object('conta_pagar_id',OLD.id,'pagamentos',v_pags),
    jsonb_build_object('observacao','Pagamentos totalmente estornados removidos junto com a conta excluída'));
  delete from public.contas_pagar_pagamentos where conta_pagar_id = OLD.id and estorno_de_id is not null;
  delete from public.contas_pagar_pagamentos where conta_pagar_id = OLD.id;
  return OLD;
end $$;
REVOKE ALL ON FUNCTION public._fin_conta_apagar_pagamentos_estornados() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_apagar_estornados ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_apagar_estornados BEFORE DELETE ON public.contas_pagar
FOR EACH ROW EXECUTE FUNCTION public._fin_conta_apagar_pagamentos_estornados();