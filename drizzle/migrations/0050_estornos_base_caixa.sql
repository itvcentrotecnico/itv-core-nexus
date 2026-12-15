-- ============ 1. Estrutura ============
ALTER TABLE public.caixa_estornos
  ADD COLUMN registro_id uuid,
  ADD COLUMN data_estorno date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Manaus')::date),
  ADD COLUMN motivo_codigo text NOT NULL DEFAULT 'outro',
  ADD COLUMN status text NOT NULL DEFAULT 'ativo',
  ADD COLUMN cancelado_em timestamptz,
  ADD COLUMN cancelado_por uuid REFERENCES public.profiles(id),
  ADD COLUMN motivo_cancelamento text,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN updated_by uuid REFERENCES public.profiles(id);

ALTER TABLE public.caixa_estornos
  ADD CONSTRAINT caixa_estornos_motivo_codigo_chk CHECK (motivo_codigo IN ('desistencia_cliente','cobranca_duplicidade','erro_lancamento','servico_nao_executado','garantia_retorno','outro')),
  ADD CONSTRAINT caixa_estornos_status_chk CHECK (status IN ('ativo','cancelado')),
  ADD CONSTRAINT caixa_estornos_forma_chk CHECK (forma_estorno IS NULL OR forma_estorno IN ('pix','dinheiro','cartao','credito_loja'));

CREATE UNIQUE INDEX IF NOT EXISTS caixa_estornos_registro_uidx ON public.caixa_estornos(registro_id) WHERE registro_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS caixa_estornos_data_estorno_idx ON public.caixa_estornos(data_estorno);
CREATE INDEX IF NOT EXISTS caixa_estornos_lancamento_idx ON public.caixa_estornos(lancamento_id);
CREATE INDEX IF NOT EXISTS caixa_estornos_responsavel_idx ON public.caixa_estornos(responsavel_id);

ALTER TABLE public.caixa_fechamentos
  ADD COLUMN estornos_total numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN estornos_dinheiro numeric(12,2) NOT NULL DEFAULT 0;

-- ============ 2. Permissões ============
INSERT INTO public.modules(key,label,sort_order)
SELECT 'estornos','Estornos',3 WHERE NOT EXISTS (SELECT 1 FROM public.modules WHERE key='estornos');

INSERT INTO public.role_permissions(role,module_key,action)
SELECT v.role::public.app_role,'estornos',v.action::public.permission_action
FROM (VALUES
 ('adm_operacional','visualizar'),('adm_operacional','criar'),('adm_operacional','editar'),('adm_operacional','cancelar'),
 ('adm_financeiro','visualizar'),('adm_financeiro','criar'),('adm_financeiro','editar'),('adm_financeiro','cancelar'),
 ('vendedor','visualizar'),('vendedor','criar'),('vendedor','editar_propria')
) v(role,action)
WHERE NOT EXISTS (SELECT 1 FROM public.role_permissions rp WHERE rp.role=v.role::public.app_role AND rp.module_key='estornos' AND rp.action=v.action::public.permission_action);

INSERT INTO public.audit_logs(user_id,module_key,action,new_value)
VALUES (NULL,'admin-permissoes','estornos_permissoes_iniciais',
 '{"adm_operacional":["visualizar","criar","editar","cancelar"],"adm_financeiro":["visualizar","criar","editar","cancelar"],"vendedor":["visualizar","criar","editar_propria"],"motivo":"Aba Estornos aprovada em 15/12/2026"}'::jsonb);

DROP POLICY IF EXISTS caixa_estornos_insert ON public.caixa_estornos;
DROP POLICY IF EXISTS caixa_estornos_select ON public.caixa_estornos;
CREATE POLICY caixa_estornos_select ON public.caixa_estornos FOR SELECT TO authenticated
  USING ((SELECT public.has_permission((SELECT auth.uid()),'estornos','visualizar')));

-- ============ 3. Fontes internas ============
CREATE OR REPLACE FUNCTION public._estornos_total(p_from date, p_to date, p_grupo text DEFAULT NULL)
 RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT coalesce(sum(e.valor),0)::numeric(12,2)
   FROM public.caixa_estornos e JOIN public.caixa_lancamentos l ON l.id=e.lancamento_id
  WHERE e.status='ativo' AND e.data_estorno BETWEEN p_from AND p_to
    AND (p_grupo IS NULL OR l.grupo_receita::text=p_grupo)
$function$;

CREATE OR REPLACE FUNCTION public._estornos_linhas(p_from date, p_to date)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
 SELECT jsonb_build_object(
   'total', coalesce(sum(e.valor),0)::numeric(12,2),
   'servicos', coalesce(sum(e.valor) FILTER (WHERE l.grupo_receita='servicos'),0)::numeric(12,2),
   'venda_tv', coalesce(sum(e.valor) FILTER (WHERE l.grupo_receita='venda_tv'),0)::numeric(12,2),
   'acessorios', coalesce(sum(e.valor) FILTER (WHERE l.grupo_receita='acessorios'),0)::numeric(12,2),
   'sem_classificacao', coalesce(sum(e.valor) FILTER (WHERE l.grupo_receita IS NULL),0)::numeric(12,2),
   'dinheiro', coalesce(sum(e.valor) FILTER (WHERE e.forma_estorno='dinheiro'),0)::numeric(12,2),
   'quantidade', count(e.id))
   FROM public.caixa_estornos e JOIN public.caixa_lancamentos l ON l.id=e.lancamento_id
  WHERE e.status='ativo' AND e.data_estorno BETWEEN p_from AND p_to
$function$;

CREATE OR REPLACE FUNCTION public._estornos_motivo_label(p_codigo text)
 RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$
 SELECT CASE p_codigo
  WHEN 'desistencia_cliente' THEN 'Desistência do cliente'
  WHEN 'cobranca_duplicidade' THEN 'Cobrança em duplicidade'
  WHEN 'erro_lancamento' THEN 'Erro de lançamento'
  WHEN 'servico_nao_executado' THEN 'Serviço não executado'
  WHEN 'garantia_retorno' THEN 'Garantia/retorno'
  WHEN 'outro' THEN 'Outro' END
$function$;

CREATE OR REPLACE FUNCTION public._estornos_validar(p_valor numeric, p_motivo text, p_forma text, p_obs text)
 RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$
 SELECT CASE
  WHEN p_valor IS NULL OR round(p_valor,2)<=0 THEN jsonb_build_object('ok',false,'code','VALOR_INVALIDO','message','Informe um valor de estorno maior que zero.')
  WHEN public._estornos_motivo_label(p_motivo) IS NULL THEN jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Selecione o motivo do estorno.')
  WHEN p_forma IS NULL OR p_forma NOT IN ('pix','dinheiro','cartao','credito_loja') THEN jsonb_build_object('ok',false,'code','FORMA_OBRIGATORIA','message','Selecione a forma de devolução.')
  WHEN p_motivo='outro' AND nullif(btrim(coalesce(p_obs,'')),'') IS NULL THEN jsonb_build_object('ok',false,'code','OBSERVACAO_OBRIGATORIA','message','Para o motivo "Outro", descreva o motivo na observação.')
 END
$function$;

-- ============ 4. RPCs de estorno ============
CREATE OR REPLACE FUNCTION public.estornos_buscar_lancamento(p_termo text DEFAULT NULL, p_id uuid DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_termo text := lower(nullif(btrim(coalesce(p_termo,'')),'')); v_itens jsonb;
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 IF NOT (public.has_permission(v_uid,'estornos','criar') OR public.has_permission(v_uid,'estornos','editar') OR public.has_permission(v_uid,'estornos','editar_propria') OR public.has_permission(v_uid,'caixa','estornar')) THEN
  RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para lançar estornos.');
 END IF;
 IF p_id IS NULL AND (v_termo IS NULL OR length(v_termo)<2) THEN RETURN jsonb_build_object('ok',true,'itens','[]'::jsonb); END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.data_lancamento DESC, t.created_at DESC),'[]'::jsonb) INTO v_itens FROM (
  SELECT l.id, l.data_lancamento, l.os, l.cliente, l.descricao, l.grupo_receita, l.valor_final, l.created_at,
         l.responsavel_id AS vendedor_id,
         (SELECT p.full_name FROM public.profiles p WHERE p.id=l.responsavel_id) AS vendedor,
         coalesce(x.estornado,0)::numeric(12,2) AS estornado,
         (l.valor_final-coalesce(x.estornado,0))::numeric(12,2) AS saldo,
         EXISTS(SELECT 1 FROM public.comissoes_entrega ce WHERE ce.caixa_lancamento_id=l.id AND ce.status::text<>'cancelada') AS comissao_entrega,
         EXISTS(SELECT 1 FROM public.contas_receber cr WHERE cr.caixa_lancamento_id=l.id AND cr.status::text IN ('pendente','parcialmente_recebido')) AS conta_receber_aberta
    FROM public.caixa_lancamentos l
    LEFT JOIN LATERAL (SELECT sum(e.valor) AS estornado FROM public.caixa_estornos e WHERE e.lancamento_id=l.id AND e.status='ativo') x ON true
   WHERE l.status='ativo' AND l.liquida_conta_receber_id IS NULL
     AND CASE WHEN p_id IS NOT NULL THEN l.id=p_id
              ELSE strpos(lower(coalesce(l.os::text,'')),v_termo)>0 OR strpos(lower(coalesce(l.cliente,'')),v_termo)>0 END
   ORDER BY l.data_lancamento DESC, l.created_at DESC
   LIMIT 20) t;
 RETURN jsonb_build_object('ok',true,'itens',v_itens);
END $function$;

CREATE OR REPLACE FUNCTION public.estornos_registrar(p_registro_id uuid, p_lancamento_id uuid, p_data date, p_valor numeric, p_motivo_codigo text, p_forma text, p_observacao text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
 v_uid uuid := auth.uid();
 v_hoje date := (now() AT TIME ZONE 'America/Manaus')::date;
 v_data date := coalesce(p_data,(now() AT TIME ZONE 'America/Manaus')::date);
 v_valor numeric(12,2);
 v_obs text := nullif(btrim(coalesce(p_observacao,'')),'');
 v_err jsonb; v_l public.caixa_lancamentos%rowtype; v_ex public.caixa_estornos%rowtype;
 v_ja numeric(12,2); v_saldo numeric(12,2); v_id uuid;
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 IF NOT (public.has_permission(v_uid,'estornos','criar') OR public.has_permission(v_uid,'caixa','estornar')) THEN
  RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para lançar estornos.');
 END IF;
 IF p_registro_id IS NULL OR p_lancamento_id IS NULL THEN RETURN jsonb_build_object('ok',false,'code','DADOS_INCOMPLETOS','message','Selecione o lançamento a estornar.'); END IF;
 v_err := public._estornos_validar(p_valor,p_motivo_codigo,p_forma,v_obs);
 IF v_err IS NOT NULL THEN RETURN v_err; END IF;
 v_valor := round(p_valor,2);

 SELECT * INTO v_l FROM public.caixa_lancamentos WHERE id=p_lancamento_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO','message','Lançamento não encontrado.'); END IF;

 SELECT * INTO v_ex FROM public.caixa_estornos WHERE registro_id=p_registro_id;
 IF FOUND THEN
  IF v_ex.responsavel_id<>v_uid OR v_ex.lancamento_id<>p_lancamento_id THEN
   RETURN jsonb_build_object('ok',false,'code','REGISTRO_INVALIDO','message','Não foi possível confirmar este estorno. Atualize a página e tente novamente.');
  END IF;
  RETURN jsonb_build_object('ok',true,'id',v_ex.id,'valor',v_ex.valor,'repetido',true);
 END IF;

 IF v_l.status<>'ativo' THEN RETURN jsonb_build_object('ok',false,'code','LANCAMENTO_INATIVO','message','Somente lançamentos ativos podem receber estorno.'); END IF;
 IF v_l.liquida_conta_receber_id IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'code','RECEBIMENTO_BOLETO','message','Este lançamento é o recebimento de um boleto. Estorne a venda original.'); END IF;
 IF v_data>v_hoje THEN RETURN jsonb_build_object('ok',false,'code','DATA_FUTURA','message','A data do estorno não pode ser futura.'); END IF;
 IF v_data<v_l.data_lancamento THEN RETURN jsonb_build_object('ok',false,'code','DATA_ANTERIOR','message','A data do estorno não pode ser anterior à data do lançamento.'); END IF;
 IF public.caixa_periodo_fechado(v_data) THEN
  RETURN jsonb_build_object('ok',false,'code','PERIODO_FECHADO','message','O caixa do dia '||to_char(v_data,'DD/MM/YYYY')||' já está fechado. Reabra o caixa para lançar o estorno nessa data.');
 END IF;

 SELECT coalesce(sum(valor),0) INTO v_ja FROM public.caixa_estornos WHERE lancamento_id=v_l.id AND status='ativo';
 v_saldo := v_l.valor_final - v_ja;
 IF v_valor>v_saldo THEN
  RETURN jsonb_build_object('ok',false,'code','VALOR_ACIMA_SALDO','saldo',v_saldo,
   'message','O valor passa do saldo disponível para estorno deste lançamento (R$ '||replace(to_char(v_saldo,'FM999999990.00'),'.',',')||').');
 END IF;

 INSERT INTO public.caixa_estornos(registro_id,lancamento_id,data_estorno,valor,motivo_codigo,motivo,forma_estorno,observacao,responsavel_id,updated_by)
 VALUES (p_registro_id,v_l.id,v_data,v_valor,p_motivo_codigo,public._estornos_motivo_label(p_motivo_codigo),p_forma,v_obs,v_uid,v_uid)
 RETURNING id INTO v_id;

 PERFORM public.registrar_auditoria('estornos','criar',NULL,
  (SELECT to_jsonb(e)||jsonb_build_object('lancamento_os',v_l.os,'lancamento_cliente',v_l.cliente,'lancamento_valor_final',v_l.valor_final) FROM public.caixa_estornos e WHERE e.id=v_id));

 RETURN jsonb_build_object('ok',true,'id',v_id,'valor',v_valor,'saldo',v_saldo-v_valor);
END $function$;

CREATE OR REPLACE FUNCTION public.estornos_atualizar(p_id uuid, p_data date, p_valor numeric, p_motivo_codigo text, p_forma text, p_observacao text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
 v_uid uuid := auth.uid();
 v_hoje date := (now() AT TIME ZONE 'America/Manaus')::date;
 v_obs text := nullif(btrim(coalesce(p_observacao,'')),'');
 v_e public.caixa_estornos%rowtype; v_l public.caixa_lancamentos%rowtype; v_old jsonb;
 v_gestor boolean; v_proprio boolean; v_fechado boolean; v_fin boolean;
 v_data date; v_valor numeric(12,2); v_err jsonb; v_outros numeric(12,2); v_saldo numeric(12,2);
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 SELECT * INTO v_e FROM public.caixa_estornos WHERE id=p_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO','message','Estorno não encontrado.'); END IF;
 SELECT * INTO v_l FROM public.caixa_lancamentos WHERE id=v_e.lancamento_id FOR UPDATE;
 SELECT * INTO v_e FROM public.caixa_estornos WHERE id=p_id FOR UPDATE;

 v_gestor := public.has_permission(v_uid,'estornos','editar');
 v_proprio := v_e.responsavel_id=v_uid AND public.has_permission(v_uid,'estornos','editar_propria');
 IF NOT (v_gestor OR v_proprio) THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você só pode editar os estornos que lançou.'); END IF;
 IF v_e.status<>'ativo' THEN RETURN jsonb_build_object('ok',false,'code','JA_CANCELADO','message','Este estorno está cancelado e não pode ser editado.'); END IF;

 v_fechado := public.caixa_periodo_fechado(v_e.data_estorno);
 IF NOT v_gestor AND v_fechado THEN RETURN jsonb_build_object('ok',false,'code','PERIODO_FECHADO','message','O caixa deste dia já foi fechado. Fale com a gerência para corrigir o estorno.'); END IF;

 v_err := public._estornos_validar(p_valor,p_motivo_codigo,p_forma,v_obs);
 IF v_err IS NOT NULL THEN RETURN v_err; END IF;
 v_valor := round(p_valor,2);
 v_data := coalesce(p_data,v_e.data_estorno);
 v_fin := v_data<>v_e.data_estorno OR v_valor<>v_e.valor OR p_forma IS DISTINCT FROM v_e.forma_estorno;

 IF v_fin THEN
  IF v_fechado OR public.caixa_periodo_fechado(v_data) THEN
   RETURN jsonb_build_object('ok',false,'code','PERIODO_FECHADO','message','Para alterar valor, data ou forma de devolução, o caixa do dia precisa ser reaberto.');
  END IF;
  IF v_data>v_hoje THEN RETURN jsonb_build_object('ok',false,'code','DATA_FUTURA','message','A data do estorno não pode ser futura.'); END IF;
  IF v_data<v_l.data_lancamento THEN RETURN jsonb_build_object('ok',false,'code','DATA_ANTERIOR','message','A data do estorno não pode ser anterior à data do lançamento.'); END IF;
  SELECT coalesce(sum(valor),0) INTO v_outros FROM public.caixa_estornos WHERE lancamento_id=v_l.id AND status='ativo' AND id<>v_e.id;
  v_saldo := v_l.valor_final - v_outros;
  IF v_valor>v_saldo THEN
   RETURN jsonb_build_object('ok',false,'code','VALOR_ACIMA_SALDO','saldo',v_saldo,
    'message','O valor passa do saldo disponível para estorno deste lançamento (R$ '||replace(to_char(v_saldo,'FM999999990.00'),'.',',')||').');
  END IF;
 END IF;

 IF NOT v_fin AND p_motivo_codigo=v_e.motivo_codigo AND v_obs IS NOT DISTINCT FROM v_e.observacao THEN
  RETURN jsonb_build_object('ok',true,'id',v_e.id,'alterado',false);
 END IF;

 v_old := to_jsonb(v_e);
 UPDATE public.caixa_estornos SET data_estorno=v_data, valor=v_valor, motivo_codigo=p_motivo_codigo,
   motivo=public._estornos_motivo_label(p_motivo_codigo), forma_estorno=p_forma, observacao=v_obs,
   updated_at=now(), updated_by=v_uid
  WHERE id=v_e.id;
 PERFORM public.registrar_auditoria('estornos','editar',v_old,(SELECT to_jsonb(e) FROM public.caixa_estornos e WHERE e.id=v_e.id));
 RETURN jsonb_build_object('ok',true,'id',v_e.id,'alterado',true);
END $function$;

CREATE OR REPLACE FUNCTION public.estornos_cancelar(p_id uuid, p_motivo text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_e public.caixa_estornos%rowtype; v_old jsonb; v_motivo text := nullif(btrim(coalesce(p_motivo,'')),'');
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 SELECT * INTO v_e FROM public.caixa_estornos WHERE id=p_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO','message','Estorno não encontrado.'); END IF;
 PERFORM 1 FROM public.caixa_lancamentos WHERE id=v_e.lancamento_id FOR UPDATE;
 SELECT * INTO v_e FROM public.caixa_estornos WHERE id=p_id FOR UPDATE;
 IF NOT (public.has_permission(v_uid,'estornos','cancelar')
         OR (v_e.responsavel_id=v_uid AND public.has_permission(v_uid,'estornos','editar_propria'))) THEN
  RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você só pode cancelar os estornos que lançou.');
 END IF;
 IF v_e.status<>'ativo' THEN RETURN jsonb_build_object('ok',false,'code','JA_CANCELADO','message','Este estorno já está cancelado.'); END IF;
 IF v_motivo IS NULL THEN RETURN jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo do cancelamento.'); END IF;
 IF public.caixa_periodo_fechado(v_e.data_estorno) THEN
  RETURN jsonb_build_object('ok',false,'code','PERIODO_FECHADO','message','O caixa do dia '||to_char(v_e.data_estorno,'DD/MM/YYYY')||' já está fechado. Reabra o caixa para cancelar este estorno.');
 END IF;
 v_old := to_jsonb(v_e);
 UPDATE public.caixa_estornos SET status='cancelado', cancelado_em=now(), cancelado_por=v_uid, motivo_cancelamento=v_motivo, updated_at=now(), updated_by=v_uid WHERE id=v_e.id;
 PERFORM public.registrar_auditoria('estornos','cancelar',v_old,(SELECT to_jsonb(e) FROM public.caixa_estornos e WHERE e.id=v_e.id));
 RETURN jsonb_build_object('ok',true,'id',v_e.id);
END $function$;

CREATE OR REPLACE FUNCTION public.estornos_listar(p_from date, p_to date, p_vendedor uuid DEFAULT NULL, p_motivo text DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_ged boolean; v_gcan boolean; v_prop boolean; v_itens jsonb; v_tot jsonb; v_vend jsonb;
BEGIN
 IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
 IF NOT public.has_permission(v_uid,'estornos','visualizar') THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para ver os estornos.'); END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from OR p_to-p_from>731 THEN RETURN jsonb_build_object('ok',false,'code','PERIODO_INVALIDO','message','Informe um período válido de até dois anos.'); END IF;
 v_ged := public.has_permission(v_uid,'estornos','editar');
 v_gcan := public.has_permission(v_uid,'estornos','cancelar');
 v_prop := public.has_permission(v_uid,'estornos','editar_propria');

 WITH base AS (
  SELECT e.id, e.data_estorno, e.valor, e.motivo_codigo, e.motivo, e.forma_estorno, e.observacao, e.status, e.created_at,
         e.cancelado_em, e.motivo_cancelamento, e.cancelado_por, e.responsavel_id, e.lancamento_id,
         l.data_lancamento, l.os, l.cliente, l.descricao, l.grupo_receita, l.valor_final, l.responsavel_id AS vendedor_id,
         public.caixa_periodo_fechado(e.data_estorno) AS dia_fechado
    FROM public.caixa_estornos e JOIN public.caixa_lancamentos l ON l.id=e.lancamento_id
   WHERE e.data_estorno BETWEEN p_from AND p_to
     AND (p_vendedor IS NULL OR l.responsavel_id=p_vendedor)
     AND (p_motivo IS NULL OR e.motivo_codigo=p_motivo)
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',b.id,'data_estorno',b.data_estorno,'valor',b.valor,'motivo_codigo',b.motivo_codigo,'motivo',b.motivo,
    'forma_estorno',b.forma_estorno,'observacao',b.observacao,'status',b.status,'created_at',b.created_at,
    'cancelado_em',b.cancelado_em,'motivo_cancelamento',b.motivo_cancelamento,
    'cancelado_por',(SELECT p.full_name FROM public.profiles p WHERE p.id=b.cancelado_por),
    'responsavel_id',b.responsavel_id,
    'responsavel',(SELECT p.full_name FROM public.profiles p WHERE p.id=b.responsavel_id),
    'lancamento',jsonb_build_object('id',b.lancamento_id,'data_lancamento',b.data_lancamento,'os',b.os,'cliente',b.cliente,
       'descricao',b.descricao,'grupo_receita',b.grupo_receita,'valor_final',b.valor_final,'vendedor_id',b.vendedor_id,
       'vendedor',(SELECT p.full_name FROM public.profiles p WHERE p.id=b.vendedor_id),
       'estornado',(SELECT coalesce(sum(x.valor),0) FROM public.caixa_estornos x WHERE x.lancamento_id=b.lancamento_id AND x.status='ativo')),
    'comissao_entrega',EXISTS(SELECT 1 FROM public.comissoes_entrega ce WHERE ce.caixa_lancamento_id=b.lancamento_id AND ce.status::text<>'cancelada'),
    'conta_receber_aberta',EXISTS(SELECT 1 FROM public.contas_receber cr WHERE cr.caixa_lancamento_id=b.lancamento_id AND cr.status::text IN ('pendente','parcialmente_recebido')),
    'dia_fechado',b.dia_fechado,
    'pode_editar',b.status='ativo' AND (v_ged OR (v_prop AND b.responsavel_id=v_uid AND NOT b.dia_fechado)),
    'pode_editar_valores',b.status='ativo' AND NOT b.dia_fechado AND (v_ged OR (v_prop AND b.responsavel_id=v_uid)),
    'pode_cancelar',b.status='ativo' AND NOT b.dia_fechado AND (v_gcan OR (v_prop AND b.responsavel_id=v_uid))
   ) ORDER BY b.data_estorno DESC, b.created_at DESC),'[]'::jsonb),
   jsonb_build_object(
    'quantidade',count(*) FILTER (WHERE b.status='ativo'),
    'valor',coalesce(sum(b.valor) FILTER (WHERE b.status='ativo'),0),
    'dinheiro',coalesce(sum(b.valor) FILTER (WHERE b.status='ativo' AND b.forma_estorno='dinheiro'),0),
    'cancelados',count(*) FILTER (WHERE b.status='cancelado'),
    'servicos',coalesce(sum(b.valor) FILTER (WHERE b.status='ativo' AND b.grupo_receita='servicos'),0),
    'venda_tv',coalesce(sum(b.valor) FILTER (WHERE b.status='ativo' AND b.grupo_receita='venda_tv'),0),
    'acessorios',coalesce(sum(b.valor) FILTER (WHERE b.status='ativo' AND b.grupo_receita='acessorios'),0))
   INTO v_itens, v_tot
   FROM base b;

 SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) ORDER BY t.nome),'[]'::jsonb) INTO v_vend FROM (
  SELECT DISTINCT p.id, p.full_name AS nome
    FROM public.caixa_estornos e JOIN public.caixa_lancamentos l ON l.id=e.lancamento_id JOIN public.profiles p ON p.id=l.responsavel_id) t;

 RETURN jsonb_build_object('ok',true,'itens',v_itens,'totais',v_tot,'vendedores',v_vend,
  'pode_criar',public.has_permission(v_uid,'estornos','criar') OR public.has_permission(v_uid,'caixa','estornar'));
END $function$;

CREATE OR REPLACE FUNCTION public.estornos_historico(p_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid();
BEGIN
 IF v_uid IS NULL OR NOT public.has_permission(v_uid,'estornos','visualizar') THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para ver os estornos.'); END IF;
 RETURN jsonb_build_object('ok',true,'itens',coalesce((
  SELECT jsonb_agg(jsonb_build_object('acao',a.action,'quando',a.created_at,
     'usuario',(SELECT p.full_name FROM public.profiles p WHERE p.id=a.user_id),'antes',a.old_value,'depois',a.new_value) ORDER BY a.created_at)
    FROM public.audit_logs a
   WHERE a.module_key='estornos' AND (a.new_value->>'id'=p_id::text OR a.old_value->>'id'=p_id::text)),'[]'::jsonb));
END $function$;

REVOKE ALL ON FUNCTION public._estornos_total(date,date,text), public._estornos_linhas(date,date), public._estornos_motivo_label(text), public._estornos_validar(numeric,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._estornos_total(date,date,text), public._estornos_linhas(date,date), public._estornos_motivo_label(text), public._estornos_validar(numeric,text,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.estornos_buscar_lancamento(text,uuid), public.estornos_registrar(uuid,uuid,date,numeric,text,text,text), public.estornos_atualizar(uuid,date,numeric,text,text,text), public.estornos_cancelar(uuid,text), public.estornos_listar(date,date,uuid,text), public.estornos_historico(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estornos_buscar_lancamento(text,uuid), public.estornos_registrar(uuid,uuid,date,numeric,text,text,text), public.estornos_atualizar(uuid,date,numeric,text,text,text), public.estornos_cancelar(uuid,text), public.estornos_listar(date,date,uuid,text), public.estornos_historico(uuid) TO authenticated, service_role;

-- ============ 5. Proteção do lançamento com estorno ativo ============
CREATE OR REPLACE FUNCTION public.caixa_lancamento_estornos_validar()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_status text; v_final numeric(12,2); v_est numeric(12,2);
BEGIN
 SELECT l.status::text, l.valor_final INTO v_status, v_final FROM public.caixa_lancamentos l WHERE l.id=NEW.id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(sum(e.valor),0) INTO v_est FROM public.caixa_estornos e WHERE e.lancamento_id=NEW.id AND e.status='ativo';
 IF v_est=0 THEN RETURN NULL; END IF;
 IF v_status<>'ativo' THEN RAISE EXCEPTION 'Este lançamento possui estornos ativos. Cancele os estornos antes de cancelar o lançamento.'; END IF;
 IF v_final<v_est THEN RAISE EXCEPTION 'O valor do lançamento não pode ficar abaixo do total já estornado.'; END IF;
 RETURN NULL;
END $function$;
REVOKE ALL ON FUNCTION public.caixa_lancamento_estornos_validar() FROM PUBLIC, anon, authenticated;

CREATE CONSTRAINT TRIGGER caixa_lancamentos_estornos_validar
 AFTER UPDATE ON public.caixa_lancamentos
 DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION public.caixa_lancamento_estornos_validar();

-- ============ 6. Fechamento do Caixa ============
CREATE OR REPLACE FUNCTION public.caixa_fechamento_sync_tg()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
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
  elsif tg_table_name = 'caixa_estornos' then
    if tg_op <> 'DELETE' then v_new := new.data_estorno; end if;
    if tg_op <> 'INSERT' then v_old := old.data_estorno; end if;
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

CREATE TRIGGER zz_caixa_estornos_fechamento_sync
 AFTER INSERT OR UPDATE OR DELETE ON public.caixa_estornos
 FOR EACH ROW EXECUTE FUNCTION public.caixa_fechamento_sync_tg();

CREATE OR REPLACE FUNCTION public._caixa_fechamento_recalcular(p_data date)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_old public.caixa_fechamentos%rowtype;
  v_fat numeric(12,2); v_taxas numeric(12,2); v_liq numeric(12,2);
  v_ini numeric(12,2); v_sup numeric(12,2); v_san numeric(12,2); v_ent numeric(12,2);
  v_est numeric(12,2); v_est_din numeric(12,2);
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

  select coalesce(sum(e.valor),0), coalesce(sum(e.valor) filter (where e.forma_estorno='dinheiro'),0)
    into v_est, v_est_din
    from public.caixa_estornos e
   where e.status='ativo' and e.data_estorno = p_data;

  v_esperado := v_ini + v_ent + v_sup - v_san - v_est_din;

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
       or v_old.estornos_total is distinct from v_est
       or v_old.estornos_dinheiro is distinct from v_est_din
       or v_old.dinheiro_esperado is distinct from v_esperado
       or v_old.resumo_pagamentos is distinct from v_resumo then
      update public.caixa_fechamentos set
        faturamento_total = v_fat, taxas_total = v_taxas, receita_liquida = v_liq,
        saldo_inicial = v_ini, entradas_dinheiro = v_ent, suprimentos = v_sup, sangrias = v_san,
        estornos_total = v_est, estornos_dinheiro = v_est_din,
        dinheiro_esperado = v_esperado, resumo_pagamentos = v_resumo
      where id = v_old.id;

      insert into public.audit_logs (user_id, module_key, action, old_value, new_value)
      values (auth.uid(), 'caixa', 'fechamento_recalculado', to_jsonb(v_old),
              (select to_jsonb(f) from public.caixa_fechamentos f where f.id = v_old.id));
    end if;
  end loop;
end; $function$;

CREATE OR REPLACE FUNCTION public.caixa_fechar(p_data_referencia date, p_dinheiro_informado numeric, p_observacao text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_faturamento numeric(12,2); v_taxas numeric(12,2); v_liquida numeric(12,2);
  v_ini numeric(12,2); v_sup numeric(12,2); v_san numeric(12,2); v_ent numeric(12,2);
  v_est numeric(12,2); v_est_din numeric(12,2);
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

  select coalesce(sum(e.valor),0), coalesce(sum(e.valor) filter (where e.forma_estorno='dinheiro'),0)
    into v_est, v_est_din
    from public.caixa_estornos e
   where e.status='ativo' and e.data_estorno = p_data_referencia;

  v_esperado := v_ini + v_ent + v_sup - v_san - v_est_din;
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
    saldo_inicial, entradas_dinheiro, suprimentos, sangrias, motivo_diferenca,
    estornos_total, estornos_dinheiro
  ) values (
    p_data_referencia, v_uid, v_faturamento, v_taxas, v_liquida,
    v_esperado, round(p_dinheiro_informado,2), v_resumo, nullif(btrim(coalesce(p_observacao,'')),''),
    v_ini, v_ent, v_sup, v_san, case when v_diferenca <> 0 then nullif(btrim(coalesce(p_observacao,'')),'') end,
    v_est, v_est_din
  ) returning id into v_id;

  perform public.registrar_auditoria('caixa','fechar',null,(select to_jsonb(f) from public.caixa_fechamentos f where f.id=v_id));

  return jsonb_build_object('ok',true,'id',v_id,'faturamento_total',v_faturamento,'receita_liquida',v_liquida,
    'saldo_inicial',v_ini,'entradas_dinheiro',v_ent,'suprimentos',v_sup,'sangrias',v_san,
    'estornos_total',v_est,'estornos_dinheiro',v_est_din,
    'dinheiro_esperado',v_esperado,'dinheiro_informado',round(p_dinheiro_informado,2),'diferenca',v_diferenca);
end; $function$;

CREATE OR REPLACE FUNCTION public.caixa_fisico_resumo(p_data date)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid();
  v_ini numeric(12,2); v_sup numeric(12,2); v_san numeric(12,2); v_ent numeric(12,2);
  v_est numeric(12,2); v_est_din numeric(12,2);
begin
  if v_uid is null or not public.has_permission(v_uid,'caixa','visualizar') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO');
  end if;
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

  select coalesce(sum(e.valor),0), coalesce(sum(e.valor) filter (where e.forma_estorno='dinheiro'),0)
    into v_est, v_est_din
    from public.caixa_estornos e
   where e.status='ativo' and e.data_estorno = p_data;

  return jsonb_build_object('ok',true,
    'saldo_inicial',v_ini,'entradas_dinheiro',v_ent,'suprimentos',v_sup,'sangrias',v_san,
    'estornos_total',v_est,'estornos_dinheiro',v_est_din,
    'saldo_esperado', v_ini + v_ent + v_sup - v_san - v_est_din);
end; $function$;

-- ============ 7. Ação antiga do Caixa passa a usar o novo fluxo ============
CREATE OR REPLACE FUNCTION public.caixa_estornar_lancamento(p_id uuid, p_motivo text, p_forma_estorno text DEFAULT NULL::text, p_observacao text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_saldo numeric(12,2);
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 'NAO_AUTENTICADO', 'message', 'Sua sessão expirou. Entre novamente.');
  end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then
    return jsonb_build_object('ok', false, 'code', 'MOTIVO_OBRIGATORIO', 'message', 'Informe o motivo do estorno.');
  end if;
  select l.valor_final - coalesce((select sum(e.valor) from public.caixa_estornos e where e.lancamento_id=l.id and e.status='ativo'),0)
    into v_saldo from public.caixa_lancamentos l where l.id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADO', 'message', 'Lançamento não encontrado.');
  end if;
  -- Estorno total do saldo, na data de hoje; o lançamento continua ativo.
  return public.estornos_registrar(gen_random_uuid(), p_id, null, v_saldo, 'outro',
    lower(nullif(btrim(coalesce(p_forma_estorno,'')),'')),
    concat_ws(' — ', btrim(p_motivo), nullif(btrim(coalesce(p_observacao,'')),'')));
end; $function$;

-- ============ 8. Indicadores do Caixa e da Visão Geral (líquidos de estornos) ============
CREATE OR REPLACE FUNCTION public.caixa_indicadores(p_from date, p_to date)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v record; e jsonb; v_est numeric(12,2);
begin
  if auth.uid() is null or not public.has_permission(auth.uid(), 'dashboard', 'visualizar') then
    return jsonb_build_object('ok', false, 'code', 'SEM_PERMISSAO');
  end if;
  select count(*) as qtd,
         coalesce(sum(l.valor_bruto), 0) as bruto,
         coalesce(sum(l.desconto), 0) as descontos,
         coalesce(sum(l.valor_final), 0) as faturamento,
         coalesce(sum(l.taxas_total), 0) as taxas,
         coalesce(sum(l.receita_liquida), 0) as liquida,
         count(distinct l.os) filter (where l.os is not null) as os_faturadas,
         coalesce(sum(l.valor_final) filter (where l.grupo_receita='servicos'), 0) as servicos,
         coalesce(sum(l.valor_final) filter (where l.grupo_receita='acessorios'), 0) as acessorios,
         coalesce(sum(l.valor_final) filter (where l.grupo_receita='venda_tv'), 0) as venda_tv,
         coalesce(sum(l.valor_final) filter (where l.grupo_receita is null), 0) as sem_class,
         count(*) filter (where l.grupo_receita='servicos') as qtd_servicos,
         count(*) filter (where l.grupo_receita is null) as qtd_sem_class
    into v
    from public.caixa_lancamentos l
   where l.status = 'ativo' and l.liquida_conta_receber_id is null and l.data_lancamento between p_from and p_to;
  e := public._estornos_linhas(p_from, p_to);
  v_est := (e->>'total')::numeric;
  return jsonb_build_object(
    'ok', true, 'quantidade', v.qtd, 'faturamento_bruto', v.bruto, 'descontos', v.descontos,
    'faturamento_antes_estornos', v.faturamento, 'estornos', v_est, 'estornos_quantidade', (e->>'quantidade')::int,
    'faturamento_final', v.faturamento - v_est, 'taxas', v.taxas, 'receita_liquida', v.liquida - v_est,
    'os_faturadas', v.os_faturadas,
    'ticket_medio', case when v.qtd > 0 then round((v.faturamento - v_est) / v.qtd, 2) else 0 end,
    'receita_servicos', v.servicos - (e->>'servicos')::numeric,
    'receita_acessorios', v.acessorios - (e->>'acessorios')::numeric,
    'receita_venda_tv', v.venda_tv - (e->>'venda_tv')::numeric,
    'receita_sem_classificacao', v.sem_class - (e->>'sem_classificacao')::numeric,
    'quantidade_servicos', v.qtd_servicos,
    'quantidade_sem_classificacao', v.qtd_sem_class,
    'ticket_medio_servicos', case when v.qtd_servicos > 0 then round((v.servicos - (e->>'servicos')::numeric) / v.qtd_servicos, 2) else 0 end
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.caixa_agg(p_from date, p_to date)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'inicio', p_from,
    'fim', p_to,
    'faturamento_antes_estornos', coalesce(sum(l.valor_final), 0),
    'estornos', x.estornos,
    'faturamento', coalesce(sum(l.valor_final), 0) - x.estornos,
    'bruto', coalesce(sum(l.valor_bruto), 0),
    'descontos', coalesce(sum(l.desconto), 0),
    'taxas', coalesce(sum(l.taxas_total), 0),
    'liquida', coalesce(sum(l.receita_liquida), 0) - x.estornos,
    'quantidade', count(l.id),
    'ticket', case when count(l.id) > 0 then round((coalesce(sum(l.valor_final),0) - x.estornos) / count(l.id), 2) else 0 end,
    'os_qtd', count(distinct l.os) filter (where l.os is not null),
    'os_valor', coalesce(sum(l.valor_final) filter (where l.os is not null), 0),
    'ticket_os', case when count(distinct l.os) filter (where l.os is not null) > 0
                      then round(coalesce(sum(l.valor_final) filter (where l.os is not null),0)
                                 / count(distinct l.os) filter (where l.os is not null), 2)
                      else 0 end
  )
  from (select public._estornos_total(p_from, p_to) as estornos) x
  left join public.caixa_lancamentos l
    on l.status = 'ativo' and l.liquida_conta_receber_id is null
   and l.data_lancamento between p_from and p_to
  group by x.estornos;
$function$;
