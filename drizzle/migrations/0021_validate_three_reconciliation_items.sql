CREATE OR REPLACE FUNCTION public.fin_conferir(
  p_ids uuid[],
  p_status text,
  p_valor_liquido numeric DEFAULT NULL::numeric,
  p_data_credito date DEFAULT NULL::date,
  p_motivo text DEFAULT NULL::text,
  p_itens_conferidos text[] DEFAULT NULL::text[],
  p_itens_divergentes text[] DEFAULT NULL::text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
  v_old jsonb;
  v_pag record;
  v_n int := 0;
  v_valor numeric(12,2);
  v_data date;
  v_motivo text;
  v_conta uuid;
BEGIN
  IF v_uid IS NULL OR NOT has_permission(v_uid,'financeiro','editar') THEN
    RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para conferir recebimentos.');
  END IF;
  IF (p_status NOT IN ('pendente','conferido','divergente')) OR coalesce(array_length(p_ids,1),0)=0 THEN
    RETURN jsonb_build_object('ok',false,'message','Selecione recebimentos e uma situação válida.');
  END IF;
  IF p_status='conferido' AND (
    p_itens_conferidos IS NULL
    OR coalesce(array_length(p_itens_conferidos,1),0)<>3
    OR NOT (p_itens_conferidos @> ARRAY['os','valor','metodo']::text[])
  ) THEN
    RETURN jsonb_build_object('ok',false,'message','Confirme OS, valor e método de pagamento.');
  END IF;
  IF p_status='divergente' AND (
    p_itens_divergentes IS NULL
    OR coalesce(array_length(p_itens_divergentes,1),0)=0
    OR NOT (p_itens_divergentes <@ ARRAY['os','valor','metodo']::text[])
  ) THEN
    RETURN jsonb_build_object('ok',false,'message','Selecione qual item divergiu: OS, valor ou método.');
  END IF;
  IF p_status='divergente' AND nullif(btrim(coalesce(p_motivo,'')),'') IS NULL THEN
    RETURN jsonb_build_object('ok',false,'message','Informe o motivo da divergência.');
  END IF;
  IF p_valor_liquido IS NOT NULL AND array_length(p_ids,1)>1 THEN
    RETURN jsonb_build_object('ok',false,'message','Valor creditado informado só vale para um recebimento por vez.');
  END IF;
  IF p_valor_liquido IS NOT NULL AND p_valor_liquido < 0 THEN
    RETURN jsonb_build_object('ok',false,'message','Valor creditado inválido.');
  END IF;
  FOREACH v_id IN ARRAY p_ids LOOP
    SELECT p.*, l.data_lancamento, l.status lstatus INTO v_pag
    FROM caixa_pagamentos p
    JOIN caixa_lancamentos l ON l.id=p.lancamento_id
    WHERE p.id=v_id;
    IF NOT FOUND OR v_pag.lstatus<>'ativo' THEN CONTINUE; END IF;
    SELECT to_jsonb(c) INTO v_old FROM recebimentos_conferencias c WHERE caixa_pagamento_id=v_id;
    v_valor := CASE WHEN p_status='pendente' THEN NULL ELSE round(coalesce(p_valor_liquido, CASE WHEN p_status='conferido' THEN v_pag.valor_liquido END),2) END;
    v_data := CASE WHEN p_status='pendente' THEN NULL ELSE coalesce(p_data_credito,(now() AT TIME ZONE 'America/Manaus')::date) END;
    v_motivo := nullif(btrim(coalesce(p_motivo,'')),'') ;
    v_conta := fin_conta_do_pagamento(v_pag.forma_pagamento_id,v_pag.adquirente);
    INSERT INTO recebimentos_conferencias(caixa_pagamento_id,status,valor_liquido_real,data_credito,motivo,conta_bancaria_id,conferido_por,conferido_em,itens_conferidos,itens_divergentes)
    VALUES (
      v_id,p_status,v_valor,v_data,v_motivo,v_conta,v_uid,now(),
      CASE WHEN p_status='conferido' THEN ARRAY['os','valor','metodo']::text[] ELSE NULL END,
      CASE WHEN p_status='divergente' THEN p_itens_divergentes ELSE NULL END
    )
    ON CONFLICT (caixa_pagamento_id) DO UPDATE SET
      status=EXCLUDED.status,valor_liquido_real=EXCLUDED.valor_liquido_real,data_credito=EXCLUDED.data_credito,
      motivo=EXCLUDED.motivo,conta_bancaria_id=EXCLUDED.conta_bancaria_id,conferido_por=v_uid,conferido_em=now(),
      itens_conferidos=EXCLUDED.itens_conferidos,itens_divergentes=EXCLUDED.itens_divergentes;
    PERFORM registrar_auditoria('financeiro','conferir_recebimento',v_old,(SELECT to_jsonb(c) FROM recebimentos_conferencias c WHERE caixa_pagamento_id=v_id));
    v_n := v_n+1;
  END LOOP;
  RETURN jsonb_build_object('ok',true,'total',v_n);
END
$function$;

REVOKE EXECUTE ON FUNCTION public.fin_conferir(uuid[],text,numeric,date,text,text[],text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fin_conferir(uuid[],text,numeric,date,text,text[],text[]) TO authenticated, service_role;