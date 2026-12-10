CREATE OR REPLACE FUNCTION public.producao_marcar_garantia(p_id uuid, p_garantia boolean, p_motivo text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid:=auth.uid(); v_old public.producao_tecnica;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_permission(v_uid,'producao','validar') OR public.has_permission(v_uid,'operacional','validar')) THEN RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para esta marcação.'); END IF;
  SELECT * INTO v_old FROM producao_tecnica WHERE id=p_id FOR UPDATE;
  IF v_old.id IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Produção não encontrada.'); END IF;
  UPDATE producao_tecnica SET retorno_garantia=coalesce(p_garantia,false), updated_at=now() WHERE id=p_id;
  PERFORM public.registrar_auditoria('producao','marcar_retorno_garantia',to_jsonb(v_old),jsonb_build_object('id',p_id,'retorno_garantia',coalesce(p_garantia,false),'motivo',p_motivo));
  RETURN jsonb_build_object('ok',true);
END $$;