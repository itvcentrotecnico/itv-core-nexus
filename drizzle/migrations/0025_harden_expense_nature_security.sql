ALTER VIEW public.contas_pagar_saldos SET (security_invoker = true);

REVOKE EXECUTE ON FUNCTION public.fin_conta_fixa_salvar(uuid, text, uuid, uuid, uuid, uuid, numeric, integer, uuid, date, date, boolean) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.fin_contas_fixas_gerar(date) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.fin_natureza_reclassificar(text, uuid, public.despesa_natureza, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.fin_categoria_natureza_salvar(uuid, public.despesa_natureza) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public._fin_contas_fixas_gerar(date, uuid), public.fin_contas_fixas_gerar_agendado() FROM public, anon, authenticated;