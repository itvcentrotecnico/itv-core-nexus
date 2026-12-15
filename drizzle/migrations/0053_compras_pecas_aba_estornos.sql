ALTER TABLE public.custos_os ADD COLUMN IF NOT EXISTS registro_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS custos_os_registro_uidx ON public.custos_os(registro_id) WHERE registro_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS custos_os_created_by_idx ON public.custos_os(created_by);

INSERT INTO public.role_permissions(role,module_key,action)
SELECT v.role::public.app_role,'pecas',v.action::public.permission_action
FROM (VALUES
 ('vendedor','criar'),
 ('adm_operacional','criar'),('adm_operacional','visualizar_todos'),('adm_operacional','cancelar'),
 ('adm_financeiro','criar'),('adm_financeiro','cancelar')
) v(role,action)
WHERE NOT EXISTS (SELECT 1 FROM public.role_permissions rp WHERE rp.role=v.role::public.app_role AND rp.module_key='pecas' AND rp.action=v.action::public.permission_action);

INSERT INTO public.audit_logs(user_id,module_key,action,new_value)
VALUES (NULL,'admin-permissoes','compras_pecas_permissoes_iniciais',
 '{"vendedor":["criar"],"adm_operacional":["criar","visualizar_todos","cancelar"],"adm_financeiro":["criar","cancelar"],"motivo":"Compra de peças na aba Estornos, pedida em 15/12/2026"}'::jsonb);

CREATE OR REPLACE FUNCTION public.pecas_compra_registrar(p_registro_id uuid, p_data date, p_os text, p_categoria_id uuid, p_valor_unitario numeric, p_quantidade numeric DEFAULT 1, p_descricao text DEFAULT NULL, p_observacao text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
 v_uid uuid := auth.uid();
 v_hoje date := (now() AT TIME ZONE 'America/Manaus')::date;
 v_os text := nullif(btrim(coalesce(p_os,'')),'');
 v_cat text; v_tipo uuid; v_id uuid; v_dono uuid; v_total numeric(12,2);
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 IF NOT public.has_permission(v_uid,'pecas','criar') THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para lançar compra de peças.'); END IF;
 IF p_registro_id IS NULL THEN RETURN jsonb_build_object('ok',false,'code','REGISTRO_OBRIGATORIO','message','Não foi possível identificar o lançamento. Abra o formulário de novo.'); END IF;
 SELECT id, created_by INTO v_id, v_dono FROM public.custos_os WHERE registro_id=p_registro_id;
 IF FOUND THEN
  IF v_dono IS DISTINCT FROM v_uid THEN RETURN jsonb_build_object('ok',false,'code','REGISTRO_INVALIDO','message','Não foi possível identificar o lançamento. Abra o formulário de novo.'); END IF;
  RETURN jsonb_build_object('ok',true,'id',v_id,'repetido',true);
 END IF;
 IF p_data IS NULL THEN RETURN jsonb_build_object('ok',false,'code','DATA_OBRIGATORIA','message','Informe a data da compra.'); END IF;
 IF p_data > v_hoje THEN RETURN jsonb_build_object('ok',false,'code','DATA_FUTURA','message','A data da compra não pode ser futura.'); END IF;
 IF v_os IS NULL THEN RETURN jsonb_build_object('ok',false,'code','OS_OBRIGATORIA','message','Informe o número da OS.'); END IF;
 IF length(v_os) > 30 THEN RETURN jsonb_build_object('ok',false,'code','OS_INVALIDA','message','O número da OS é muito longo.'); END IF;
 SELECT c.nome INTO v_cat FROM public.categorias_pecas c WHERE c.id=p_categoria_id AND c.ativo;
 IF v_cat IS NULL THEN RETURN jsonb_build_object('ok',false,'code','TIPO_PECA_OBRIGATORIO','message','Selecione o tipo de peça.'); END IF;
 IF p_quantidade IS NULL OR p_quantidade <= 0 THEN RETURN jsonb_build_object('ok',false,'code','QUANTIDADE_INVALIDA','message','A quantidade deve ser maior que zero.'); END IF;
 IF p_valor_unitario IS NULL OR p_valor_unitario <= 0 THEN RETURN jsonb_build_object('ok',false,'code','VALOR_OBRIGATORIO','message','Informe o valor pago pela peça.'); END IF;
 SELECT t.id INTO v_tipo FROM public.tipos_custo t WHERE t.eh_peca AND t.ativo ORDER BY t.ordem, t.created_at LIMIT 1;
 IF v_tipo IS NULL THEN RETURN jsonb_build_object('ok',false,'code','TIPO_CUSTO_AUSENTE','message','O tipo de custo "Peça" não está ativo. Fale com um administrador.'); END IF;
 v_total := round(round(p_quantidade,2) * round(p_valor_unitario,2), 2);
 INSERT INTO public.custos_os(registro_id, data_lancamento, os, tipo_custo_id, descricao, categoria_id, quantidade, custo_unitario, custo_total, observacao, created_by, updated_by)
 VALUES (p_registro_id, p_data, v_os, v_tipo, coalesce(nullif(btrim(coalesce(p_descricao,'')),''), v_cat), p_categoria_id, round(p_quantidade,2), round(p_valor_unitario,2), v_total, nullif(btrim(coalesce(p_observacao,'')),''), v_uid, v_uid)
 RETURNING id INTO v_id;
 PERFORM public.registrar_auditoria('pecas','criar',NULL,(SELECT to_jsonb(c) FROM public.custos_os c WHERE c.id=v_id));
 RETURN jsonb_build_object('ok',true,'id',v_id,'custo_total',v_total);
END $function$;

CREATE OR REPLACE FUNCTION public.pecas_compra_cancelar(p_id uuid, p_motivo text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
 v_uid uuid := auth.uid();
 v_hoje date := (now() AT TIME ZONE 'America/Manaus')::date;
 v_c public.custos_os%rowtype; v_motivo text := nullif(btrim(coalesce(p_motivo,'')),'');
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 SELECT * INTO v_c FROM public.custos_os WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO','message','Compra não encontrada.'); END IF;
 IF NOT (public.has_permission(v_uid,'pecas','cancelar')
         OR (v_c.created_by=v_uid AND v_c.data_lancamento=v_hoje AND v_c.status='registrado' AND public.has_permission(v_uid,'pecas','criar'))) THEN
  RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você só pode cancelar a compra que lançou hoje. Peça à gerência para cancelar as demais.');
 END IF;
 IF v_c.status='cancelado' THEN RETURN jsonb_build_object('ok',false,'code','JA_CANCELADO','message','Esta compra já está cancelada.'); END IF;
 IF v_c.status NOT IN ('registrado','confirmado') THEN RETURN jsonb_build_object('ok',false,'code','STATUS_INVALIDO','message','Esta compra tem devolução registrada e não pode ser cancelada por aqui.'); END IF;
 IF v_motivo IS NULL THEN RETURN jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo do cancelamento.'); END IF;
 UPDATE public.custos_os SET status='cancelado', cancelado_em=now(), cancelado_por=v_uid, motivo_cancelamento=v_motivo, updated_by=v_uid WHERE id=p_id;
 PERFORM public.registrar_auditoria('pecas','cancelar',to_jsonb(v_c),(SELECT to_jsonb(c) FROM public.custos_os c WHERE c.id=p_id));
 RETURN jsonb_build_object('ok',true,'id',p_id);
END $function$;

CREATE OR REPLACE FUNCTION public.pecas_compras_listar(p_from date, p_to date)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
 v_uid uuid := auth.uid();
 v_hoje date := (now() AT TIME ZONE 'America/Manaus')::date;
 v_criar boolean; v_todas boolean; v_cancelar boolean;
 v_itens jsonb; v_totais jsonb; v_cats jsonb;
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 v_criar := public.has_permission(v_uid,'pecas','criar');
 v_todas := public.has_permission(v_uid,'pecas','visualizar') OR public.has_permission(v_uid,'pecas','visualizar_todos');
 v_cancelar := public.has_permission(v_uid,'pecas','cancelar');
 IF NOT (v_criar OR v_todas) THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para ver as compras de peças.'); END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_from > p_to THEN RETURN jsonb_build_object('ok',false,'code','PERIODO_INVALIDO','message','Informe um período válido.'); END IF;

 WITH base AS (
  SELECT c.*, cat.nome AS categoria_nome, pr.full_name AS responsavel_nome, pc.full_name AS cancelado_por_nome,
         (SELECT l.cliente FROM public.caixa_lancamentos l WHERE l.os=c.os AND l.status='ativo' AND l.cliente IS NOT NULL ORDER BY l.data_lancamento DESC LIMIT 1) AS cliente,
         (c.status IN ('registrado','confirmado','estornado')) AS vale
  FROM public.custos_os c
  JOIN public.tipos_custo t ON t.id=c.tipo_custo_id AND t.eh_peca
  LEFT JOIN public.categorias_pecas cat ON cat.id=c.categoria_id
  LEFT JOIN public.profiles pr ON pr.id=c.created_by
  LEFT JOIN public.profiles pc ON pc.id=c.cancelado_por
  WHERE c.data_lancamento BETWEEN p_from AND p_to AND (v_todas OR c.created_by=v_uid)
 )
 SELECT
  coalesce((SELECT jsonb_agg(jsonb_build_object(
    'id',b.id,'data',b.data_lancamento,'os',b.os,'cliente',b.cliente,'tipo_peca',coalesce(b.categoria_nome,'Sem tipo'),
    'descricao',b.descricao,'quantidade',b.quantidade,'valor_unitario',b.custo_unitario,'valor_total',b.custo_total,
    'devolvido',b.devolvido_total,'status',b.status,'responsavel',b.responsavel_nome,'observacao',b.observacao,
    'motivo_cancelamento',b.motivo_cancelamento,'cancelado_por',b.cancelado_por_nome,
    'pode_cancelar', b.status IN ('registrado','confirmado') AND (v_cancelar OR (v_criar AND b.created_by=v_uid AND b.data_lancamento=v_hoje AND b.status='registrado'))
   ) ORDER BY b.data_lancamento DESC, b.created_at DESC) FROM (SELECT * FROM base ORDER BY data_lancamento DESC, created_at DESC LIMIT 500) b),'[]'::jsonb),
  jsonb_build_object(
   'valor', coalesce((SELECT sum(custo_total-devolvido_total) FROM base WHERE vale),0),
   'quantidade', (SELECT count(*) FROM base WHERE vale),
   'os', (SELECT count(DISTINCT os) FROM base WHERE vale),
   'cancelados', (SELECT count(*) FROM base WHERE status='cancelado'),
   'hoje', coalesce((SELECT sum(custo_total-devolvido_total) FROM base WHERE vale AND data_lancamento=v_hoje),0),
   'por_tipo', coalesce((SELECT jsonb_agg(jsonb_build_object('tipo',x.tipo,'valor',x.valor) ORDER BY x.valor DESC, x.tipo)
                 FROM (SELECT coalesce(categoria_nome,'Sem tipo') AS tipo, sum(custo_total-devolvido_total) AS valor FROM base WHERE vale GROUP BY 1) x),'[]'::jsonb))
 INTO v_itens, v_totais;

 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome) ORDER BY c.ordem, c.nome),'[]'::jsonb) INTO v_cats FROM public.categorias_pecas c WHERE c.ativo;

 RETURN jsonb_build_object('ok',true,'pode_criar',v_criar,'ve_todas',v_todas,'hoje',v_hoje,'tipos_peca',v_cats,'itens',v_itens,'totais',v_totais);
END $function$;

REVOKE ALL ON FUNCTION public.pecas_compra_registrar(uuid,date,text,uuid,numeric,numeric,text,text), public.pecas_compra_cancelar(uuid,text), public.pecas_compras_listar(date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pecas_compra_registrar(uuid,date,text,uuid,numeric,numeric,text,text), public.pecas_compra_cancelar(uuid,text), public.pecas_compras_listar(date,date) TO authenticated, service_role;