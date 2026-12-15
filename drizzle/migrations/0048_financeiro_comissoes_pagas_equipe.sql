ALTER TABLE public.folha_pagamentos
  ADD COLUMN IF NOT EXISTS lancamento_id uuid REFERENCES public.folha_lancamentos(id);
COMMENT ON COLUMN public.folha_pagamentos.lancamento_id IS 'Lançamento específico quitado; usado pelo registro rápido de comissão paga.';
CREATE INDEX IF NOT EXISTS folha_pagamentos_lancamento_idx ON public.folha_pagamentos(lancamento_id);
CREATE UNIQUE INDEX IF NOT EXISTS folha_pagamento_lancamento_unico
  ON public.folha_pagamentos(lancamento_id)
  WHERE lancamento_id IS NOT NULL AND estorno_de_id IS NULL;

CREATE OR REPLACE FUNCTION public._folha_grupo_comissao(p_colaborador_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN lower(coalesce(ca.nome,'')) LIKE '%gerente%' OR lower(coalesce(s.nome,'')) LIKE '%administração%' THEN 'Gerência'
    WHEN lower(coalesce(ca.nome,'')) LIKE '%técnico%' OR lower(coalesce(s.nome,'')) LIKE '%laboratório%' THEN 'Técnicos'
    WHEN lower(coalesce(ca.nome,'')) LIKE '%motorista%' OR lower(coalesce(ca.nome,'')) LIKE '%entregador%' OR lower(coalesce(s.nome,'')) LIKE '%logística%' THEN 'Motoristas'
    WHEN lower(coalesce(ca.nome,'')) LIKE '%vendedor%' OR lower(coalesce(ca.nome,'')) LIKE '%vendas%' OR lower(coalesce(s.nome,'')) LIKE '%vendas%' THEN 'Vendedores'
    ELSE NULL
  END
  FROM public.colaboradores c
  LEFT JOIN public.cargos ca ON ca.id = c.cargo_id
  LEFT JOIN public.setores s ON s.id = c.setor_id
  WHERE c.id = p_colaborador_id AND c.status IN ('ativo','ferias');
$$;

CREATE OR REPLACE FUNCTION public._folha_recalcular_item_pago()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.folha_colaboradores fc
  SET status = CASE
    WHEN x.total - x.pago <= 0.009 THEN 'pago'::public.folha_item_status
    ELSE 'parcialmente_pago'::public.folha_item_status
  END
  FROM (
    SELECT
      public.folha_item_total(NEW.competencia_id, NEW.colaborador_id) AS total,
      coalesce((SELECT sum(p.valor) FROM public.folha_pagamentos p
        WHERE p.competencia_id = NEW.competencia_id AND p.colaborador_id = NEW.colaborador_id),0) AS pago
  ) x
  WHERE fc.competencia_id = NEW.competencia_id
    AND fc.colaborador_id = NEW.colaborador_id
    AND x.pago > 0
    AND fc.status IS DISTINCT FROM CASE
      WHEN x.total - x.pago <= 0.009 THEN 'pago'::public.folha_item_status
      ELSE 'parcialmente_pago'::public.folha_item_status
    END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS folha_lancamento_recalcular_pagamento ON public.folha_lancamentos;
CREATE TRIGGER folha_lancamento_recalcular_pagamento
AFTER INSERT OR UPDATE OF valor, cancelado_em ON public.folha_lancamentos
FOR EACH ROW EXECUTE FUNCTION public._folha_recalcular_item_pago();

CREATE OR REPLACE FUNCTION public.folha_comissao_paga_registrar(
  p_registro_id uuid,
  p_colaborador_id uuid,
  p_competencia date,
  p_data_pagamento date,
  p_valor numeric,
  p_descricao text,
  p_forma_pagamento_id uuid,
  p_observacao text,
  p_comprovante_path text,
  p_conta_bancaria_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_grupo text;
  v_comp public.folha_competencias%rowtype;
  v_tipo uuid;
  v_lancamento uuid;
  v_pagamento uuid;
  v_total numeric(12,2);
  v_pago numeric(12,2);
  v_criada boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.');
  END IF;
  IF NOT public.folha_acesso()
     OR NOT public.has_permission(v_uid,'folha','criar')
     OR NOT public.has_permission(v_uid,'folha','pagar') THEN
    RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Somente o Financeiro autorizado pode registrar comissões pagas.');
  END IF;
  IF p_registro_id IS NULL OR p_competencia IS NULL
     OR p_competencia <> date_trunc('month',p_competencia)::date THEN
    RETURN jsonb_build_object('ok',false,'code','COMPETENCIA_INVALIDA','message','Informe uma competência válida.');
  END IF;
  IF p_valor IS NULL OR round(p_valor,2) <= 0 OR nullif(btrim(coalesce(p_descricao,'')),'') IS NULL THEN
    RETURN jsonb_build_object('ok',false,'code','DADOS_INVALIDOS','message','Informe a descrição e um valor maior que zero.');
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.contas_bancarias WHERE id=p_conta_bancaria_id AND ativo)
     OR NOT EXISTS(SELECT 1 FROM public.formas_pagamento WHERE id=p_forma_pagamento_id AND ativo) THEN
    RETURN jsonb_build_object('ok',false,'code','PAGAMENTO_INVALIDO','message','Selecione uma forma de pagamento e uma conta de saída ativas.');
  END IF;
  IF p_comprovante_path IS NOT NULL AND p_comprovante_path NOT LIKE 'folha/%' THEN
    RETURN jsonb_build_object('ok',false,'code','COMPROVANTE_INVALIDO','message','O comprovante deve pertencer à pasta da folha.');
  END IF;

  v_grupo := public._folha_grupo_comissao(p_colaborador_id);
  IF v_grupo IS NULL THEN
    RETURN jsonb_build_object('ok',false,'code','COLABORADOR_FORA_DAS_EQUIPES','message','Selecione um colaborador ativo da Gerência, Técnicos, Motoristas ou Vendedores.');
  END IF;

  SELECT l.id, p.id INTO v_lancamento, v_pagamento
  FROM public.folha_lancamentos l
  LEFT JOIN public.folha_pagamentos p ON p.lancamento_id=l.id AND p.estorno_de_id IS NULL
  WHERE l.id=p_registro_id AND l.origem='comissao_paga_manual';
  IF v_lancamento IS NOT NULL THEN
    IF v_pagamento IS NOT NULL THEN
      RETURN jsonb_build_object('ok',true,'id',v_pagamento,'lancamento_id',v_lancamento,'idempotente',true,'message','Esta comissão já estava registrada.');
    END IF;
    RETURN jsonb_build_object('ok',false,'code','REGISTRO_INCOMPLETO','message','Este registro já existe sem pagamento. Solicite uma conferência ao administrador.');
  END IF;

  INSERT INTO public.folha_competencias(competencia,observacao,created_by)
  VALUES(p_competencia,'Competência criada pelo lançamento rápido de comissão paga; complementar a folha antes da aprovação.',v_uid)
  ON CONFLICT (competencia) DO NOTHING
  RETURNING * INTO v_comp;
  v_criada := FOUND;
  IF NOT v_criada THEN
    SELECT * INTO v_comp FROM public.folha_competencias WHERE competencia=p_competencia FOR UPDATE;
  END IF;
  IF v_comp.status = 'fechada' THEN
    RETURN jsonb_build_object('ok',false,'code','COMPETENCIA_FECHADA','message','A competência está fechada. Reabra-a antes de lançar a comissão.');
  END IF;

  v_total := public.folha_item_total(v_comp.id,p_colaborador_id) + round(p_valor,2);
  SELECT coalesce(sum(valor),0) INTO v_pago FROM public.folha_pagamentos
  WHERE competencia_id=v_comp.id AND colaborador_id=p_colaborador_id;
  IF v_total - v_pago < round(p_valor,2) - 0.009 THEN
    RETURN jsonb_build_object('ok',false,'code','SALDO_INSUFICIENTE','message','Os descontos e pagamentos existentes deixam saldo menor que esta comissão. Revise a folha antes de registrar.');
  END IF;

  SELECT id INTO v_tipo FROM public.folha_tipos_lancamento WHERE nome='Comissão' AND ativo LIMIT 1;
  IF v_tipo IS NULL THEN
    RETURN jsonb_build_object('ok',false,'code','TIPO_COMISSAO_AUSENTE','message','O tipo Comissão não está ativo na folha.');
  END IF;

  INSERT INTO public.folha_colaboradores(competencia_id,colaborador_id)
  VALUES(v_comp.id,p_colaborador_id)
  ON CONFLICT (competencia_id,colaborador_id) DO NOTHING;

  INSERT INTO public.folha_lancamentos(
    id,competencia_id,colaborador_id,tipo_lancamento_id,natureza,descricao,valor,origem,observacao,created_by
  ) VALUES(
    p_registro_id,v_comp.id,p_colaborador_id,v_tipo,'provento',
    'Comissão paga · '||v_grupo||' · '||btrim(p_descricao),round(p_valor,2),
    'comissao_paga_manual',nullif(btrim(coalesce(p_observacao,'')),''),v_uid
  ) RETURNING id INTO v_lancamento;

  INSERT INTO public.folha_pagamentos(
    competencia_id,colaborador_id,lancamento_id,data_pagamento,valor,forma_pagamento_id,
    observacao,comprovante_path,created_by,conta_bancaria_id
  ) VALUES(
    v_comp.id,p_colaborador_id,v_lancamento,
    coalesce(p_data_pagamento,(now() AT TIME ZONE 'America/Manaus')::date),round(p_valor,2),
    p_forma_pagamento_id,nullif(btrim(coalesce(p_observacao,'')),''),
    nullif(btrim(coalesce(p_comprovante_path,'')),''),v_uid,p_conta_bancaria_id
  ) RETURNING id INTO v_pagamento;

  UPDATE public.folha_colaboradores
  SET status = CASE
    WHEN v_total - v_pago - round(p_valor,2) <= 0.009 THEN 'pago'::public.folha_item_status
    ELSE 'parcialmente_pago'::public.folha_item_status
  END
  WHERE competencia_id=v_comp.id AND colaborador_id=p_colaborador_id;

  UPDATE public.folha_competencias SET status='paga'
  WHERE id=v_comp.id AND status='aprovada'
    AND NOT EXISTS(SELECT 1 FROM public.folha_colaboradores WHERE competencia_id=v_comp.id AND status<>'pago');
  UPDATE public.folha_competencias SET status='aprovada'
  WHERE id=v_comp.id AND status='paga'
    AND EXISTS(SELECT 1 FROM public.folha_colaboradores WHERE competencia_id=v_comp.id AND status<>'pago');

  PERFORM public.registrar_auditoria('folha','comissao_paga_manual',NULL,jsonb_build_object(
    'pagamento_id',v_pagamento,'lancamento_id',v_lancamento,'competencia_id',v_comp.id,
    'competencia',p_competencia,'competencia_criada',v_criada,'colaborador_id',p_colaborador_id,
    'equipe',v_grupo,'descricao',btrim(p_descricao),'valor',round(p_valor,2),
    'data_pagamento',coalesce(p_data_pagamento,(now() AT TIME ZONE 'America/Manaus')::date),
    'conta_bancaria_id',p_conta_bancaria_id,'forma_pagamento_id',p_forma_pagamento_id
  ));

  RETURN jsonb_build_object('ok',true,'id',v_pagamento,'lancamento_id',v_lancamento,
    'competencia_id',v_comp.id,'equipe',v_grupo,'valor',round(p_valor,2));
END;
$$;

CREATE OR REPLACE FUNCTION public.folha_abrir_competencia(p_competencia date,p_observacao text,p_confirmar_sem_salario boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
DECLARE
  v_id uuid;
  v_status public.folha_competencia_status;
  r jsonb;
  pend jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
  IF NOT public.folha_acesso() OR NOT public.has_permission(auth.uid(),'folha','criar') THEN
    RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Sem permissão para abrir a folha.');
  END IF;
  IF p_competencia IS NULL OR p_competencia<>date_trunc('month',p_competencia)::date THEN
    RETURN jsonb_build_object('ok',false,'code','COMPETENCIA_INVALIDA','message','Competência inválida.');
  END IF;

  SELECT id,status INTO v_id,v_status FROM public.folha_competencias WHERE competencia=p_competencia;
  IF v_id IS NOT NULL THEN
    IF v_status NOT IN ('aberta','em_conferencia') THEN
      RETURN jsonb_build_object('ok',false,'code','COMPETENCIA_EXISTENTE','message','Já existe folha aprovada ou fechada para esta competência.');
    END IF;
    pend:=public.folha_salarios_pendentes(p_competencia);
    IF (pend->>'clt')::int>0 THEN
      RETURN jsonb_build_object('ok',false,'code','SALARIO_CLT_AUSENTE','message','Defina o salário de todos os CLT antes de completar a competência.');
    END IF;
    IF (pend->>'outros')::int>0 AND NOT p_confirmar_sem_salario THEN
      RETURN jsonb_build_object('ok',false,'code','CONFIRMACAO_SALARIO','message','Confirme explicitamente os colaboradores não CLT sem salário.');
    END IF;
    r:=public.folha_importar_automaticos(v_id);
    IF NOT coalesce((r->>'ok')::boolean,false) THEN RETURN r; END IF;
    PERFORM public.registrar_auditoria('folha','completar',NULL,jsonb_build_object('competencia_id',v_id,'competencia',p_competencia,'importados',r->'importados'));
    RETURN jsonb_build_object('ok',true,'id',v_id,'existente',true,'importados',r->'importados','message','A competência existente foi complementada; as comissões pagas foram preservadas.');
  END IF;

  PERFORM set_config('app.folha_confirmar_sem_salario',CASE WHEN p_confirmar_sem_salario THEN '1' ELSE '0' END,true);
  r:=public.folha_abrir_competencia(p_competencia,p_observacao);
  PERFORM set_config('app.folha_confirmar_sem_salario','0',true);
  RETURN r;
END;
$$;

CREATE OR REPLACE FUNCTION public.folha_estornar_pagamento(p_pagamento_id uuid, p_motivo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_pag public.folha_pagamentos%rowtype;
  v_comp public.folha_competencias%rowtype;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); END IF;
  IF NOT public.folha_acesso() OR NOT public.has_permission(v_uid,'folha','estornar') THEN
    RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para estornar pagamentos da folha.');
  END IF;
  SELECT * INTO v_pag FROM public.folha_pagamentos WHERE id=p_pagamento_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO','message','Pagamento não encontrado.'); END IF;
  IF v_pag.estorno_de_id IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'code','MOVIMENTO_ESTORNO','message','Este registro já é um estorno.'); END IF;
  IF EXISTS(SELECT 1 FROM public.folha_pagamentos WHERE estorno_de_id=p_pagamento_id) THEN
    RETURN jsonb_build_object('ok',false,'code','JA_ESTORNADO','message','Pagamento já estornado.');
  END IF;
  SELECT * INTO v_comp FROM public.folha_competencias WHERE id=v_pag.competencia_id FOR UPDATE;
  IF v_comp.status='fechada' THEN RETURN jsonb_build_object('ok',false,'code','COMPETENCIA_FECHADA','message','Competência fechada. Reabra-a para estornar.'); END IF;
  IF p_motivo IS NULL OR btrim(p_motivo)='' THEN RETURN jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo do estorno.'); END IF;

  INSERT INTO public.folha_pagamentos(
    competencia_id,colaborador_id,lancamento_id,data_pagamento,valor,forma_pagamento_id,
    observacao,estorno_de_id,motivo_estorno,created_by,conta_bancaria_id
  ) VALUES(
    v_pag.competencia_id,v_pag.colaborador_id,v_pag.lancamento_id,
    (now() AT TIME ZONE 'America/Manaus')::date,-v_pag.valor,v_pag.forma_pagamento_id,
    'Estorno de pagamento',p_pagamento_id,btrim(p_motivo),v_uid,v_pag.conta_bancaria_id
  );

  UPDATE public.folha_colaboradores SET status='aprovado'
  WHERE competencia_id=v_pag.competencia_id AND colaborador_id=v_pag.colaborador_id AND status='pago';
  UPDATE public.folha_competencias SET status='aprovada' WHERE id=v_pag.competencia_id AND status='paga';

  PERFORM public.registrar_auditoria('folha','estorno_pagamento',to_jsonb(v_pag),jsonb_build_object('motivo',p_motivo));
  RETURN jsonb_build_object('ok',true);
END;
$$;

CREATE OR REPLACE FUNCTION public._folha_comissoes_custo(p_from date,p_to date,p_origem text)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=public
AS $$
  SELECT coalesce(sum(l.valor * least(1,greatest(0,coalesce(p.pago,0))/nullif(public.folha_item_total(l.competencia_id,l.colaborador_id),0))),0)::numeric(12,2)
  FROM public.folha_lancamentos l
  JOIN public.folha_competencias fc ON fc.id=l.competencia_id
  LEFT JOIN LATERAL(SELECT sum(valor) pago FROM public.folha_pagamentos WHERE competencia_id=l.competencia_id AND colaborador_id=l.colaborador_id)p ON true
  WHERE l.origem=p_origem AND l.cancelado_em IS NULL AND fc.competencia BETWEEN p_from AND p_to;
$$;

DO $$
DECLARE d text; anterior text; novo text;
BEGIN
  d:=pg_get_functiondef('public.dre_gerencial(date,date)'::regprocedure);
  anterior:=$old$SELECT coalesce(sum(p.valor),0) INTO folha FROM public.folha_pagamentos p JOIN public.folha_competencias fc ON fc.id=p.competencia_id WHERE fc.status IN ('aprovada','paga','fechada') AND fc.competencia BETWEEN p_from AND p_to;$old$;
  novo:=$new$SELECT coalesce(sum(p.valor),0) INTO folha FROM public.folha_pagamentos p JOIN public.folha_competencias fc ON fc.id=p.competencia_id WHERE fc.competencia BETWEEN p_from AND p_to;$new$;
  IF position(anterior IN d)=0 THEN RAISE EXCEPTION 'DRE diferente da versão inspecionada'; END IF;
  d:=replace(d,anterior,novo);
  EXECUTE d;
END;
$$;

REVOKE ALL ON FUNCTION public._folha_grupo_comissao(uuid),public._folha_recalcular_item_pago() FROM public,anon,authenticated;
REVOKE ALL ON FUNCTION public._folha_comissoes_custo(date,date,text) FROM public,anon,authenticated;
REVOKE ALL ON FUNCTION public.folha_comissao_paga_registrar(uuid,uuid,date,date,numeric,text,uuid,text,text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.folha_comissao_paga_registrar(uuid,uuid,date,date,numeric,text,uuid,text,text,uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.folha_abrir_competencia(date,text,boolean),public.folha_estornar_pagamento(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.folha_abrir_competencia(date,text,boolean),public.folha_estornar_pagamento(uuid,text) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public._folha_comissoes_custo(date,date,text) TO service_role;