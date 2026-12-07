DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.modo_tv_indicadores(date)'::regprocedure);
 d:=replace(d,'WHERE m.principal AND m.status','WHERE m.principal AND m.linha_negocio IS NULL AND m.status');
 d:=replace(d,'''ok'', true,','''ok'', true, ''metas_linhas'', public.metas_por_linha(p_ref),');
 EXECUTE d;
 d:=pg_get_functiondef('public.caixa_registrar_venda(jsonb)'::regprocedure);
 d:=replace(d,'''lancamentos'',ids,''total'',total','''lancamentos'',ids,''itens'',itens,''total'',total'); EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.despesas_linha_validar() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.linha_negocio IS NOT NULL AND NEW.linha_negocio NOT IN ('servicos','venda_tv','acessorios','geral') THEN RAISE EXCEPTION 'Linha de negócio inválida.'; END IF;
 IF NEW.custo_os_id IS NOT NULL AND NEW.linha_negocio IN ('venda_tv','acessorios') THEN RAISE EXCEPTION 'Custo de OS pertence a Serviços.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER despesas_linha_validar BEFORE INSERT OR UPDATE OF linha_negocio,custo_os_id ON public.despesas FOR EACH ROW EXECUTE FUNCTION public.despesas_linha_validar();