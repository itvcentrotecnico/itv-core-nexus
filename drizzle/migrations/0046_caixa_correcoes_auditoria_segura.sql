ALTER FUNCTION public.caixa_reabrir(uuid,text) SECURITY DEFINER;
ALTER FUNCTION public.caixa_estornar_lancamento(uuid,text,text,text) SECURITY DEFINER;
ALTER FUNCTION public.caixa_cancelar_lancamento(uuid,text) SECURITY DEFINER;
REVOKE EXECUTE ON FUNCTION public.caixa_reabrir(uuid,text), public.caixa_estornar_lancamento(uuid,text,text,text), public.caixa_cancelar_lancamento(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caixa_reabrir(uuid,text), public.caixa_estornar_lancamento(uuid,text,text,text), public.caixa_cancelar_lancamento(uuid,text) TO authenticated, service_role;