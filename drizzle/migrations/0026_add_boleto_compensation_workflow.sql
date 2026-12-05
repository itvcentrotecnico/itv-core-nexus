ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS data_compensacao_prevista date,
  ADD COLUMN IF NOT EXISTS boleto_situacao text,
  ADD COLUMN IF NOT EXISTS verificacao_solicitada_por uuid,
  ADD COLUMN IF NOT EXISTS verificacao_solicitada_em timestamptz,
  ADD COLUMN IF NOT EXISTS resposta_financeiro_por uuid,
  ADD COLUMN IF NOT EXISTS resposta_financeiro_em timestamptz,
  ADD COLUMN IF NOT EXISTS data_compensacao date,
  ADD COLUMN IF NOT EXISTS valor_creditado numeric(12,2),
  ADD COLUMN IF NOT EXISTS conta_bancaria_id uuid REFERENCES public.contas_bancarias(id),
  ADD COLUMN IF NOT EXISTS motivo_nao_compensado text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contas_receber_boleto_situacao_check') THEN
    ALTER TABLE public.contas_receber ADD CONSTRAINT contas_receber_boleto_situacao_check
      CHECK (boleto_situacao IS NULL OR boleto_situacao IN ('aguardando_compensacao','verificacao_solicitada','compensado','nao_compensado'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contas_receber_boleto_data_check') THEN
    ALTER TABLE public.contas_receber ADD CONSTRAINT contas_receber_boleto_data_check
      CHECK (boleto_situacao IS NULL OR data_compensacao_prevista IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS contas_receber_compensacao_responsavel_idx
  ON public.contas_receber (responsavel_id, data_compensacao_prevista)
  WHERE boleto_situacao IS NOT NULL;
CREATE INDEX IF NOT EXISTS contas_receber_compensacao_situacao_idx
  ON public.contas_receber (boleto_situacao, data_compensacao_prevista)
  WHERE boleto_situacao IS NOT NULL;

UPDATE public.contas_receber c
SET data_compensacao_prevista = c.vencimento,
    boleto_situacao = 'aguardando_compensacao'
WHERE c.data_compensacao_prevista IS NULL
  AND EXISTS (
    SELECT 1 FROM public.caixa_lancamentos l
    JOIN public.caixa_pagamentos p ON p.lancamento_id = l.id
    JOIN public.formas_pagamento f ON f.id = p.forma_pagamento_id
    WHERE l.id = c.caixa_lancamento_id AND f.nome = 'Boleto'
  );

CREATE OR REPLACE FUNCTION public.caixa_registrar_lancamento(p_data date, p_os text DEFAULT NULL::text, p_cliente text DEFAULT NULL::text, p_tipo_receita_id uuid DEFAULT NULL::uuid, p_descricao text DEFAULT NULL::text, p_tecnico_id uuid DEFAULT NULL::uuid, p_valor_bruto numeric DEFAULT NULL::numeric, p_desconto numeric DEFAULT 0, p_observacao text DEFAULT NULL::text, p_pagamentos jsonb DEFAULT '[]'::jsonb, p_confirmar_duplicidade boolean DEFAULT false, p_desconto_autorizacao_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_os text := nullif(btrim(coalesce(p_os,'')),'');
  v_valor_final numeric(12,2); v_soma numeric(12,2); v_id uuid; v_dup record; v_pg jsonb;
  v_pct numeric; v_lim numeric; v_aut record; v_forma record; v_parc int; v_cr int := 0; v_res jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok',false,'code','NAO_AUTENTICADO','message','Sua sessão expirou. Entre novamente.'); end if;
  if not public.has_permission(v_uid,'caixa','criar') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para criar lançamentos.');
  end if;
  if p_data is null then return jsonb_build_object('ok',false,'code','DATA_OBRIGATORIA','message','Informe a data do lançamento.'); end if;
  if p_data > ((now() at time zone 'America/Manaus')::date) and not public.has_permission(v_uid,'caixa','administrar') then
    return jsonb_build_object('ok',false,'code','DATA_FUTURA','message','Não é permitido lançar em data futura.');
  end if;
  if public.caixa_periodo_fechado(p_data) and not public.has_permission(v_uid,'caixa','administrar') then
    return jsonb_build_object('ok',false,'code','PERIODO_FECHADO','message','O caixa desta data já foi fechado. Fale com um administrador.');
  end if;
  if p_tipo_receita_id is null or not exists (select 1 from public.tipos_receita t where t.id=p_tipo_receita_id and t.ativo) then
    return jsonb_build_object('ok',false,'code','TIPO_INVALIDO','message','Selecione o tipo de receita.');
  end if;
  if p_valor_bruto is null or p_valor_bruto <= 0 then
    return jsonb_build_object('ok',false,'code','VALOR_OBRIGATORIO','message','Informe o valor bruto.');
  end if;
  if coalesce(p_desconto,0) < 0 then
    return jsonb_build_object('ok',false,'code','DESCONTO_INVALIDO','message','O desconto não pode ser negativo.');
  end if;
  v_valor_final := round(p_valor_bruto,2) - round(coalesce(p_desconto,0),2);
  if v_valor_final < 0 then
    return jsonb_build_object('ok',false,'code','VALOR_FINAL_NEGATIVO','message','O desconto não pode ser maior que o valor bruto.');
  end if;
  if coalesce(p_desconto,0) > 0 then
    v_pct := round(round(coalesce(p_desconto,0),2) / round(p_valor_bruto,2) * 100, 4);
    v_lim := public.desconto_limite(v_uid);
    if v_lim is not null and v_pct > v_lim then
      if p_desconto_autorizacao_id is null then
        return jsonb_build_object('ok',false,'code','DESCONTO_ACIMA_ALCADA','message','Desconto acima da sua alçada. Solicite autorização de um gestor.','percentual',v_pct,'limite',v_lim);
      end if;
      select * into v_aut from public.descontos_autorizacoes d where d.id = p_desconto_autorizacao_id;
      if v_aut is null or v_aut.status <> 'aprovado' or v_aut.lancamento_id is not null then
        return jsonb_build_object('ok',false,'code','AUTORIZACAO_INVALIDA','message','Autorização de desconto inválida, já utilizada ou não aprovada.');
      end if;
      if round(coalesce(p_desconto,0),2) > v_aut.valor_desconto then
        return jsonb_build_object('ok',false,'code','AUTORIZACAO_VALOR','message','O desconto informado é maior que o valor autorizado.');
      end if;
    end if;
  end if;
  if p_tecnico_id is not null and not exists (select 1 from public.profiles pr where pr.id=p_tecnico_id and pr.active) then
    return jsonb_build_object('ok',false,'code','TECNICO_INVALIDO','message','Técnico não encontrado ou inativo.');
  end if;
  if v_os is not null and not p_confirmar_duplicidade then
    select l.id, l.data_lancamento, l.cliente, l.valor_final, pr.full_name as responsavel into v_dup
      from public.caixa_lancamentos l left join public.profiles pr on pr.id = l.responsavel_id
      where l.os = v_os and l.status='ativo' order by l.created_at desc limit 1;
    if v_dup.id is not null then
      return jsonb_build_object('ok',false,'code','OS_DUPLICADA','message','Já existe lançamento ativo para esta OS. Confirme para prosseguir.',
        'existente',jsonb_build_object('os',v_os,'data',v_dup.data_lancamento,'cliente',v_dup.cliente,'valor',v_dup.valor_final,'responsavel',v_dup.responsavel));
    end if;
  end if;
  if p_pagamentos is null or jsonb_typeof(p_pagamentos) <> 'array' or jsonb_array_length(p_pagamentos)=0 then
    return jsonb_build_object('ok',false,'code','PAGAMENTO_OBRIGATORIO','message','Informe ao menos uma forma de pagamento.');
  end if;
  select coalesce(sum(round((pg->>'valor')::numeric,2)),0) into v_soma from jsonb_array_elements(p_pagamentos) as pg;
  if v_soma <> v_valor_final then
    return jsonb_build_object('ok',false,'code','SOMA_PAGAMENTOS','message','A soma dos pagamentos não corresponde ao valor final.','valor_final',v_valor_final,'total_informado',v_soma,'diferenca',v_valor_final-v_soma);
  end if;
  for v_pg in select value from jsonb_array_elements(p_pagamentos) loop
    select * into v_forma from public.formas_pagamento f where f.id=(v_pg->>'forma_pagamento_id')::uuid and f.ativo;
    if v_forma is null then return jsonb_build_object('ok',false,'code','FORMA_INVALIDA','message','Forma de pagamento inválida ou inativa.'); end if;
    if coalesce((v_pg->>'valor')::numeric,0) <= 0 then return jsonb_build_object('ok',false,'code','PAGAMENTO_VALOR','message','Todo pagamento deve ter valor maior que zero.'); end if;
    v_parc := greatest(coalesce((v_pg->>'parcelas')::integer,1),1);
    if v_parc > 1 and not v_forma.permite_parcelamento then
      return jsonb_build_object('ok',false,'code','PARCELAMENTO_NAO_PERMITIDO','message',format('A forma %s não permite parcelamento.',v_forma.nome));
    end if;
    if v_parc > greatest(v_forma.max_parcelas,1) then
      return jsonb_build_object('ok',false,'code','PARCELAS_ACIMA_LIMITE','message',format('A forma %s permite no máximo %sx.',v_forma.nome,greatest(v_forma.max_parcelas,1)));
    end if;
    if v_forma.nome = 'Boleto' then
      if nullif(v_pg->>'data_compensacao','') is null then
        return jsonb_build_object('ok',false,'code','COMPENSACAO_OBRIGATORIA','message','Informe a data de compensação prevista do boleto.');
      end if;
      if (v_pg->>'data_compensacao')::date < p_data then
        return jsonb_build_object('ok',false,'code','COMPENSACAO_INVALIDA','message','A compensação prevista não pode ser anterior à data do lançamento.');
      end if;
    end if;
  end loop;
  insert into public.caixa_lancamentos (
    data_lancamento,os,cliente,tipo_receita_id,descricao,tecnico_id,responsavel_id,valor_bruto,desconto,receita_liquida,observacao,
    alerta_duplicidade,desconto_autorizacao_id,created_by,updated_by
  ) values (
    p_data,v_os,nullif(btrim(coalesce(p_cliente,'')),''),p_tipo_receita_id,nullif(btrim(coalesce(p_descricao,'')),''),p_tecnico_id,
    v_uid,round(p_valor_bruto,2),round(coalesce(p_desconto,0),2),v_valor_final,nullif(btrim(coalesce(p_observacao,'')),''),
    (v_os is not null and p_confirmar_duplicidade),p_desconto_autorizacao_id,v_uid,v_uid
  ) returning id into v_id;
  v_res := public.caixa_pagamentos_gravar(v_id,p_data,p_pagamentos,v_uid);
  if not (v_res->>'ok')::boolean then
    raise exception using errcode='P0001',message=coalesce(v_res->>'message','Não foi possível calcular a taxa de recebimento.'),detail=v_res::text;
  end if;
  insert into public.contas_receber (
    cliente,os,descricao,origem,competencia,data_emissao,vencimento,valor_original,observacao,responsavel_id,created_by,updated_by,
    caixa_lancamento_id,documento,data_compensacao_prevista,boleto_situacao
  )
  select coalesce(nullif(btrim(coalesce(p_cliente,'')),''),'Cliente não informado'),v_os,
    format('%s — recebimento em %s',coalesce(v_os,'Lançamento de caixa'),f.nome),'caixa',date_trunc('month',p_data)::date,p_data,
    p_data+make_interval(days=>greatest(f.prazo_liquidacao_dias,0))::interval,round((pg->>'valor')::numeric,2),
    'Gerado automaticamente pelo Caixa Diário: valor faturado ainda não recebido.',v_uid,v_uid,v_uid,v_id,
    nullif(btrim(coalesce(pg->>'documento','')),''),
    CASE WHEN f.nome='Boleto' THEN (pg->>'data_compensacao')::date END,
    CASE WHEN f.nome='Boleto' THEN 'aguardando_compensacao' END
    from jsonb_array_elements(p_pagamentos) as pg
    join public.formas_pagamento f on f.id=(pg->>'forma_pagamento_id')::uuid
    where f.liquidacao_imediata=false;
  get diagnostics v_cr=row_count;
  if p_desconto_autorizacao_id is not null then
    update public.descontos_autorizacoes set lancamento_id=v_id,utilizado_em=now() where id=p_desconto_autorizacao_id and lancamento_id is null;
  end if;
  perform public.registrar_auditoria('caixa','criar',null,(select to_jsonb(l) from public.caixa_lancamentos l where l.id=v_id));
  return jsonb_build_object('ok',true,'id',v_id,'valor_final',v_valor_final,'contas_receber_geradas',v_cr);
exception when sqlstate 'P0001' then
  return jsonb_build_object('ok',false,'code','TAXA_NAO_CONFIGURADA','message',SQLERRM);
end; $function$;

CREATE OR REPLACE FUNCTION public.caixa_registrar_faturado(p_data date, p_tipo_receita_id uuid, p_valor_bruto numeric, p_cliente_cnpj_id uuid, p_boletos jsonb, p_os text DEFAULT NULL::text, p_descricao text DEFAULT NULL::text, p_tecnico_id uuid DEFAULT NULL::uuid, p_desconto numeric DEFAULT 0, p_observacao text DEFAULT NULL::text, p_data_emissao date DEFAULT NULL::date, p_nota_fiscal text DEFAULT NULL::text, p_responsavel_id uuid DEFAULT NULL::uuid, p_confirmar_duplicidade boolean DEFAULT false, p_desconto_autorizacao_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_uid uuid:=auth.uid(); v_cli record; v_forma uuid; v_final numeric(12,2); v_soma numeric(12,2);
  v_res jsonb; v_id uuid; v_b jsonb; v_n int; v_i int:=0; v_resp uuid;
begin
  if v_uid is null or not public.has_permission(v_uid,'caixa','criar') then
    return jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para registrar vendas faturadas.');
  end if;
  select * into v_cli from public.clientes_cnpj where id=p_cliente_cnpj_id and ativo;
  if v_cli.id is null then return jsonb_build_object('ok',false,'code','CNPJ_OBRIGATORIO','message','Selecione ou cadastre a empresa (CNPJ).'); end if;
  select id into v_forma from public.formas_pagamento where nome='Boleto' and ativo and not liquidacao_imediata limit 1;
  if v_forma is null then return jsonb_build_object('ok',false,'code','FORMA_BOLETO_AUSENTE','message','Forma de pagamento "Boleto" não configurada.'); end if;
  if p_boletos is null or jsonb_typeof(p_boletos)<>'array' or jsonb_array_length(p_boletos)=0 then
    return jsonb_build_object('ok',false,'code','BOLETO_OBRIGATORIO','message','Informe ao menos um boleto.');
  end if;
  v_final:=round(coalesce(p_valor_bruto,0),2)-round(coalesce(p_desconto,0),2);
  for v_b in select value from jsonb_array_elements(p_boletos) loop
    if nullif(v_b->>'vencimento','') is null then return jsonb_build_object('ok',false,'code','VENCIMENTO_OBRIGATORIO','message','Informe o vencimento de todos os boletos.'); end if;
    if coalesce((v_b->>'valor')::numeric,0)<=0 then return jsonb_build_object('ok',false,'code','BOLETO_VALOR','message','Todo boleto deve ter valor maior que zero.'); end if;
    if (v_b->>'vencimento')::date<p_data then return jsonb_build_object('ok',false,'code','VENCIMENTO_INVALIDO','message','O vencimento não pode ser anterior à data da venda.'); end if;
    if nullif(v_b->>'data_compensacao','') is null then return jsonb_build_object('ok',false,'code','COMPENSACAO_OBRIGATORIA','message','Informe a data de compensação prevista de todos os boletos.'); end if;
    if (v_b->>'data_compensacao')::date<p_data then return jsonb_build_object('ok',false,'code','COMPENSACAO_INVALIDA','message','A compensação prevista não pode ser anterior à data da venda.'); end if;
  end loop;
  select coalesce(sum(round((b->>'valor')::numeric,2)),0) into v_soma from jsonb_array_elements(p_boletos) b;
  if v_soma<>v_final then
    return jsonb_build_object('ok',false,'code','SOMA_BOLETOS','message','A soma dos boletos precisa ser igual ao valor faturado.','valor_final',v_final,'total_informado',v_soma,'diferenca',v_final-v_soma);
  end if;
  v_resp:=coalesce(p_responsavel_id,v_uid);
  if not exists(select 1 from public.profiles where id=v_resp and active) then
    return jsonb_build_object('ok',false,'code','RESPONSAVEL_INVALIDO','message','Responsável pelo acompanhamento inválido.');
  end if;
  v_res:=public.caixa_registrar_lancamento(p_data,p_os,v_cli.razao_social,p_tipo_receita_id,p_descricao,p_tecnico_id,p_valor_bruto,p_desconto,p_observacao,
    jsonb_build_array(jsonb_build_object('forma_pagamento_id',v_forma,'valor',v_final,'parcelas',1,'data_compensacao',p_boletos->0->>'data_compensacao')),
    p_confirmar_duplicidade,p_desconto_autorizacao_id);
  if not coalesce((v_res->>'ok')::boolean,false) then return v_res; end if;
  v_id:=(v_res->>'id')::uuid;
  update public.caixa_lancamentos set condicao_recebimento='faturado' where id=v_id;
  delete from public.contas_receber where caixa_lancamento_id=v_id and not exists(select 1 from public.contas_receber_recebimentos r where r.conta_receber_id=contas_receber.id);
  v_n:=jsonb_array_length(p_boletos);
  for v_b in select value from jsonb_array_elements(p_boletos) loop
    v_i:=v_i+1;
    insert into public.contas_receber(cliente,os,descricao,origem,competencia,data_emissao,vencimento,valor_original,observacao,responsavel_id,created_by,updated_by,
      caixa_lancamento_id,cliente_cnpj_id,documento,nota_fiscal,parcela_atual,parcela_total,grupo_parcela,data_compensacao_prevista,boleto_situacao)
    values(v_cli.razao_social,nullif(btrim(coalesce(p_os,'')),''),format('%s — boleto %s/%s',coalesce(nullif(btrim(coalesce(p_os,'')),''),coalesce(nullif(btrim(coalesce(p_descricao,'')),''),'Venda faturada')),v_i,v_n),
      'caixa',date_trunc('month',p_data)::date,coalesce(p_data_emissao,p_data),(v_b->>'vencimento')::date,round((v_b->>'valor')::numeric,2),nullif(btrim(coalesce(v_b->>'observacao','')),''),
      v_resp,v_uid,v_uid,v_id,v_cli.id,nullif(btrim(coalesce(v_b->>'documento','')),''),nullif(btrim(coalesce(p_nota_fiscal,'')),''),v_i,v_n,
      case when v_n>1 then v_id end,(v_b->>'data_compensacao')::date,'aguardando_compensacao');
  end loop;
  perform public.registrar_auditoria('caixa','faturado_boleto',null,jsonb_build_object('lancamento_id',v_id,'empresa',v_cli.razao_social,'cnpj',v_cli.cnpj,'os',p_os,
    'valor',v_final,'data_faturamento',p_data,'boletos',p_boletos,'responsavel',v_resp,'nota_fiscal',p_nota_fiscal));
  return jsonb_build_object('ok',true,'id',v_id,'valor_final',v_final,'boletos',v_n);
end $function$;

CREATE OR REPLACE FUNCTION public.boleto_compensacao_painel()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$
DECLARE v_uid uuid:=auth.uid(); v_fin boolean; v_hoje date:=(now() AT TIME ZONE 'America/Manaus')::date; v_itens jsonb; v_totais jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_permission(v_uid,'caixa','visualizar') OR public.has_permission(v_uid,'financeiro','visualizar')) THEN
    RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO');
  END IF;
  v_fin:=public.has_permission(v_uid,'financeiro','visualizar');
  WITH base AS (
    SELECT c.id,c.cliente,c.os,c.descricao,c.documento,c.valor_original,c.responsavel_id,pr.full_name responsavel,
      c.data_compensacao_prevista,c.boleto_situacao,c.verificacao_solicitada_em,c.resposta_financeiro_em,
      c.data_compensacao,c.valor_creditado,c.motivo_nao_compensado,c.status::text status_conta,
      (c.valor_original-coalesce((SELECT sum(r.valor) FROM public.contas_receber_recebimentos r WHERE r.conta_receber_id=c.id),0))::numeric(12,2) saldo
    FROM public.contas_receber c LEFT JOIN public.profiles pr ON pr.id=c.responsavel_id
    WHERE c.boleto_situacao IS NOT NULL AND (v_fin OR c.responsavel_id=v_uid)
  )
  SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.data_compensacao_prevista,b.cliente),'[]'::jsonb),
    jsonb_build_object(
      'para_pedir',count(*) FILTER(WHERE b.data_compensacao_prevista<=v_hoje AND b.boleto_situacao IN ('aguardando_compensacao','nao_compensado') AND b.status_conta NOT IN ('recebido','cancelado')),
      'valor_para_pedir',coalesce(sum(b.saldo) FILTER(WHERE b.data_compensacao_prevista<=v_hoje AND b.boleto_situacao IN ('aguardando_compensacao','nao_compensado') AND b.status_conta NOT IN ('recebido','cancelado')),0),
      'para_verificar',count(*) FILTER(WHERE b.boleto_situacao='verificacao_solicitada' AND b.status_conta NOT IN ('recebido','cancelado')),
      'valor_para_verificar',coalesce(sum(b.saldo) FILTER(WHERE b.boleto_situacao='verificacao_solicitada' AND b.status_conta NOT IN ('recebido','cancelado')),0)
    ) INTO v_itens,v_totais FROM base b;
  RETURN jsonb_build_object('ok',true,'hoje',v_hoje,'financeiro',v_fin,'itens',v_itens,'totais',v_totais);
END $$;

CREATE OR REPLACE FUNCTION public.boleto_compensacao_pedir(p_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
DECLARE v_uid uuid:=auth.uid(); v_id uuid; v_conta public.contas_receber%rowtype; v_old jsonb; v_n integer:=0;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid,'caixa','criar') THEN
    RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Você não tem permissão para pedir verificação de boletos.');
  END IF;
  FOREACH v_id IN ARRAY coalesce(p_ids,'{}'::uuid[]) LOOP
    SELECT * INTO v_conta FROM public.contas_receber WHERE id=v_id FOR UPDATE;
    IF NOT FOUND OR v_conta.responsavel_id<>v_uid OR v_conta.boleto_situacao IS NULL OR v_conta.status IN ('recebido','cancelado') THEN CONTINUE; END IF;
    IF v_conta.data_compensacao_prevista>(now() AT TIME ZONE 'America/Manaus')::date THEN CONTINUE; END IF;
    IF v_conta.boleto_situacao NOT IN ('aguardando_compensacao','nao_compensado') THEN CONTINUE; END IF;
    v_old:=to_jsonb(v_conta);
    UPDATE public.contas_receber SET boleto_situacao='verificacao_solicitada',verificacao_solicitada_por=v_uid,
      verificacao_solicitada_em=now(),resposta_financeiro_por=NULL,resposta_financeiro_em=NULL,motivo_nao_compensado=NULL,updated_by=v_uid,updated_at=now() WHERE id=v_id;
    PERFORM public.registrar_auditoria('caixa','boleto_verificacao_pedir',v_old,(SELECT to_jsonb(c) FROM public.contas_receber c WHERE c.id=v_id));
    v_n:=v_n+1;
  END LOOP;
  IF v_n=0 THEN RETURN jsonb_build_object('ok',false,'code','NENHUM_BOLETO','message','Nenhum boleto próprio e pendente foi selecionado.'); END IF;
  RETURN jsonb_build_object('ok',true,'total',v_n);
END $$;

CREATE OR REPLACE FUNCTION public.boleto_compensacao_responder(p_conta_id uuid,p_resultado text,p_data date DEFAULT NULL,p_valor numeric DEFAULT NULL,p_conta_bancaria_id uuid DEFAULT NULL,p_motivo text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
DECLARE v_uid uuid:=auth.uid(); v_conta public.contas_receber%rowtype; v_old jsonb; v_forma uuid; v_res jsonb;
  v_recebido numeric(12,2); v_saldo numeric(12,2); v_lanc uuid; v_pag uuid; v_hoje date:=(now() AT TIME ZONE 'America/Manaus')::date;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid,'financeiro','receber') THEN
    RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Somente o Financeiro pode responder a compensação.');
  END IF;
  IF p_resultado NOT IN ('compensado','nao_compensado') THEN RETURN jsonb_build_object('ok',false,'code','RESULTADO_INVALIDO','message','Resultado inválido.'); END IF;
  SELECT * INTO v_conta FROM public.contas_receber WHERE id=p_conta_id FOR UPDATE;
  IF NOT FOUND OR v_conta.boleto_situacao IS NULL THEN RETURN jsonb_build_object('ok',false,'code','NAO_ENCONTRADO','message','Boleto não encontrado.'); END IF;
  IF v_conta.boleto_situacao='compensado' THEN RETURN jsonb_build_object('ok',true,'id',p_conta_id,'saldo',0,'ja_compensado',true); END IF;
  IF v_conta.status IN ('recebido','cancelado') THEN RETURN jsonb_build_object('ok',false,'code','CONTA_ENCERRADA','message','Esta conta já está recebida ou cancelada.'); END IF;
  v_old:=to_jsonb(v_conta);
  IF p_resultado='nao_compensado' THEN
    IF nullif(btrim(coalesce(p_motivo,'')),'') IS NULL THEN RETURN jsonb_build_object('ok',false,'code','MOTIVO_OBRIGATORIO','message','Informe o motivo da não compensação.'); END IF;
    UPDATE public.contas_receber SET boleto_situacao='nao_compensado',motivo_nao_compensado=btrim(p_motivo),resposta_financeiro_por=v_uid,
      resposta_financeiro_em=now(),updated_by=v_uid,updated_at=now() WHERE id=p_conta_id;
    PERFORM public.registrar_auditoria('financeiro','boleto_nao_compensado',v_old,(SELECT to_jsonb(c) FROM public.contas_receber c WHERE c.id=p_conta_id));
    RETURN jsonb_build_object('ok',true,'id',p_conta_id,'saldo',v_conta.valor_original);
  END IF;
  IF p_data IS NULL OR p_data>v_hoje OR p_valor IS NULL OR p_valor<=0 OR p_conta_bancaria_id IS NULL THEN
    RETURN jsonb_build_object('ok',false,'code','DADOS_OBRIGATORIOS','message','Informe data válida, valor creditado e conta bancária.');
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.contas_bancarias WHERE id=p_conta_bancaria_id AND ativo) THEN
    RETURN jsonb_build_object('ok',false,'code','CONTA_INVALIDA','message','Conta bancária inválida ou inativa.');
  END IF;
  SELECT coalesce(sum(r.valor),0) INTO v_recebido FROM public.contas_receber_recebimentos r WHERE r.conta_receber_id=p_conta_id;
  v_saldo:=v_conta.valor_original-v_recebido;
  IF round(p_valor,2)<>v_saldo THEN RETURN jsonb_build_object('ok',false,'code','VALOR_DIFERENTE','message','Para compensar, informe o saldo integral da conta.','saldo',v_saldo); END IF;
  SELECT id INTO v_forma FROM public.formas_pagamento WHERE nome='Boleto' AND ativo LIMIT 1;
  IF v_forma IS NULL THEN RETURN jsonb_build_object('ok',false,'code','FORMA_BOLETO_AUSENTE','message','Forma Boleto não configurada.'); END IF;
  v_res:=public.contas_receber_receber(p_conta_id,p_data,p_valor,v_forma,'Compensação de boleto confirmada pelo Financeiro.',v_conta.documento);
  IF NOT coalesce((v_res->>'ok')::boolean,false) THEN RETURN v_res; END IF;
  v_lanc:=(v_res->>'caixa_lancamento_id')::uuid;
  SELECT p.id INTO v_pag FROM public.caixa_pagamentos p WHERE p.lancamento_id=v_lanc;
  INSERT INTO public.recebimentos_conferencias(caixa_pagamento_id,status,valor_liquido_real,data_credito,motivo,conta_bancaria_id,conferido_por,conferido_em,itens_conferidos,itens_divergentes)
  VALUES(v_pag,'conferido',round(p_valor,2),p_data,'Compensação confirmada pelo Financeiro.',p_conta_bancaria_id,v_uid,now(),ARRAY['os','valor','metodo']::text[],NULL)
  ON CONFLICT(caixa_pagamento_id) DO UPDATE SET status='conferido',valor_liquido_real=EXCLUDED.valor_liquido_real,data_credito=EXCLUDED.data_credito,
    conta_bancaria_id=EXCLUDED.conta_bancaria_id,conferido_por=v_uid,conferido_em=now(),itens_conferidos=EXCLUDED.itens_conferidos,itens_divergentes=NULL;
  UPDATE public.contas_receber SET boleto_situacao='compensado',data_compensacao=p_data,valor_creditado=round(p_valor,2),conta_bancaria_id=p_conta_bancaria_id,
    motivo_nao_compensado=NULL,resposta_financeiro_por=v_uid,resposta_financeiro_em=now(),updated_by=v_uid,updated_at=now() WHERE id=p_conta_id;
  PERFORM public.registrar_auditoria('financeiro','boleto_compensado',v_old,(SELECT to_jsonb(c) FROM public.contas_receber c WHERE c.id=p_conta_id));
  RETURN jsonb_build_object('ok',true,'id',p_conta_id,'caixa_lancamento_id',v_lanc,'saldo',v_res->'saldo');
END $$;

CREATE OR REPLACE FUNCTION public.cr_boletos_painel()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_uid uuid:=auth.uid(); v_hoje date:=(now() at time zone 'America/Manaus')::date; v_itens jsonb; v_res jsonb;
begin
  if v_uid is null or not(public.has_permission(v_uid,'caixa','visualizar') or public.has_permission(v_uid,'financeiro','visualizar')) then return jsonb_build_object('ok',false,'code','SEM_PERMISSAO'); end if;
  with base as(
    select c.id,c.cliente,c.os,c.descricao,c.valor_original,c.data_emissao,c.vencimento,c.status::text status_db,c.documento,c.nota_fiscal,c.renegociado,
      c.parcela_atual,c.parcela_total,c.caixa_lancamento_id,c.responsavel_id,pr.full_name responsavel,cc.cnpj,cc.nome_fantasia,cc.id cliente_cnpj_id,
      c.data_compensacao_prevista,c.boleto_situacao,c.motivo_nao_compensado,l.grupo_receita::text grupo_receita,l.data_lancamento data_faturamento,
      coalesce((select sum(r.valor) from public.contas_receber_recebimentos r where r.conta_receber_id=c.id),0)::numeric(12,2) recebido,
      (select max(r.data_recebimento) from public.contas_receber_recebimentos r where r.conta_receber_id=c.id) ultimo_recebimento
    from public.contas_receber c left join public.profiles pr on pr.id=c.responsavel_id left join public.clientes_cnpj cc on cc.id=c.cliente_cnpj_id
    left join public.caixa_lancamentos l on l.id=c.caixa_lancamento_id where c.cliente_cnpj_id is not null or c.origem='caixa'
  ),st as(
    select b.*,b.valor_original-b.recebido saldo,b.vencimento-v_hoje dias,
      case when b.status_db='cancelado' then 'cancelado' when b.status_db='recebido' then 'recebido' when b.vencimento<v_hoje then 'vencido'
        when b.vencimento=v_hoje then 'vence_hoje' when b.status_db='parcialmente_recebido' then 'parcial' when b.renegociado then 'renegociado' else 'a_receber' end status
    from base b
  )
  select coalesce(jsonb_agg(to_jsonb(st) order by(st.status in('recebido','cancelado')),st.vencimento),'[]'::jsonb),jsonb_build_object(
    'a_receber',coalesce(sum(saldo) filter(where status_db in('pendente','parcialmente_recebido')),0),
    'vence_hoje',coalesce(sum(saldo) filter(where status_db in('pendente','parcialmente_recebido') and dias=0),0),
    'vence_7',coalesce(sum(saldo) filter(where status_db in('pendente','parcialmente_recebido') and dias between 0 and 7),0),
    'vencido',coalesce(sum(saldo) filter(where status_db in('pendente','parcialmente_recebido') and dias<0),0),
    'qtd_vencidos',count(*) filter(where status_db in('pendente','parcialmente_recebido') and dias<0),
    'recebido_mes',coalesce((select sum(r.valor) from public.contas_receber_recebimentos r join public.contas_receber c2 on c2.id=r.conta_receber_id where date_trunc('month',r.data_recebimento)=date_trunc('month',v_hoje)),0)
  ) into v_itens,v_res from st;
  return jsonb_build_object('ok',true,'hoje',v_hoje,'itens',v_itens,'totais',v_res);
end $function$;

CREATE OR REPLACE FUNCTION public.fin_conferencias_listar(p_inicio date,p_fim date,p_conta uuid DEFAULT NULL::uuid,p_status text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT has_permission(auth.uid(),'financeiro','visualizar') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  RETURN coalesce((SELECT jsonb_agg(x ORDER BY x.data,x.os) FROM(
    SELECT p.id pagamento_id,l.id lancamento_id,l.data_lancamento data,l.os,l.cliente,f.nome forma,p.adquirente,p.canal,p.parcelas,p.valor bruto,
      p.taxa_valor taxa_prevista,p.taxa_percentual,p.valor_liquido liquido_previsto,(l.data_lancamento+coalesce(f.prazo_liquidacao_dias,0)) data_prevista_credito,
      coalesce(c.conta_bancaria_id,fin_conta_do_pagamento(p.forma_pagamento_id,p.adquirente)) conta_id,cb.nome conta,coalesce(c.status,'pendente') status,
      c.valor_liquido_real,c.data_credito,c.motivo,c.itens_conferidos,c.itens_divergentes,
      CASE WHEN c.valor_liquido_real IS NOT NULL THEN c.valor_liquido_real-p.valor_liquido END diferenca,c.conferido_em,pr.full_name conferido_por,f.eh_dinheiro,
      EXISTS(SELECT 1 FROM caixa_fechamentos fe WHERE fe.data_referencia=l.data_lancamento AND fe.status='fechado') dia_fechado
    FROM caixa_pagamentos p
    JOIN caixa_lancamentos l ON l.id=p.lancamento_id AND l.status='ativo'
    LEFT JOIN contas_receber cr ON cr.id=l.liquida_conta_receber_id
    LEFT JOIN formas_pagamento f ON f.id=p.forma_pagamento_id
    LEFT JOIN recebimentos_conferencias c ON c.caixa_pagamento_id=p.id
    LEFT JOIN contas_bancarias cb ON cb.id=coalesce(c.conta_bancaria_id,fin_conta_do_pagamento(p.forma_pagamento_id,p.adquirente))
    LEFT JOIN profiles pr ON pr.id=c.conferido_por
    WHERE l.data_lancamento BETWEEN p_inicio AND p_fim AND (l.liquida_conta_receber_id IS NULL OR cr.boleto_situacao='compensado')
  )x WHERE(p_conta IS NULL OR x.conta_id=p_conta) AND(p_status IS NULL OR x.status=p_status)),'[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.fin_conferir(p_ids uuid[],p_status text,p_valor_liquido numeric DEFAULT NULL::numeric,p_data_credito date DEFAULT NULL::date,p_motivo text DEFAULT NULL::text,p_itens_conferidos text[] DEFAULT NULL::text[],p_itens_divergentes text[] DEFAULT NULL::text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid:=auth.uid(); v_id uuid; v_old jsonb; v_pag record; v_n int:=0; v_valor numeric(12,2); v_data date; v_motivo text; v_conta uuid;
BEGIN
  IF v_uid IS NULL OR NOT has_permission(v_uid,'financeiro','editar') THEN RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para conferir recebimentos.'); END IF;
  IF(p_status NOT IN('pendente','conferido','divergente')) OR coalesce(array_length(p_ids,1),0)=0 THEN RETURN jsonb_build_object('ok',false,'message','Selecione recebimentos e uma situação válida.'); END IF;
  IF p_status='conferido' AND(p_itens_conferidos IS NULL OR coalesce(array_length(p_itens_conferidos,1),0)<>3 OR NOT(p_itens_conferidos @> ARRAY['os','valor','metodo']::text[])) THEN RETURN jsonb_build_object('ok',false,'message','Confirme OS, valor e método de pagamento.'); END IF;
  IF p_status='divergente' AND(p_itens_divergentes IS NULL OR coalesce(array_length(p_itens_divergentes,1),0)=0 OR NOT(p_itens_divergentes <@ ARRAY['os','valor','metodo']::text[])) THEN RETURN jsonb_build_object('ok',false,'message','Selecione qual item divergiu: OS, valor ou método.'); END IF;
  IF p_status='divergente' AND nullif(btrim(coalesce(p_motivo,'')),'') IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Informe o motivo da divergência.'); END IF;
  IF p_valor_liquido IS NOT NULL AND array_length(p_ids,1)>1 THEN RETURN jsonb_build_object('ok',false,'message','Valor creditado informado só vale para um recebimento por vez.'); END IF;
  IF p_valor_liquido IS NOT NULL AND p_valor_liquido<0 THEN RETURN jsonb_build_object('ok',false,'message','Valor creditado inválido.'); END IF;
  FOREACH v_id IN ARRAY p_ids LOOP
    SELECT p.*,l.data_lancamento,l.status lstatus INTO v_pag FROM caixa_pagamentos p JOIN caixa_lancamentos l ON l.id=p.lancamento_id WHERE p.id=v_id;
    IF NOT FOUND OR v_pag.lstatus<>'ativo' THEN CONTINUE; END IF;
    SELECT to_jsonb(c) INTO v_old FROM recebimentos_conferencias c WHERE caixa_pagamento_id=v_id;
    v_valor:=CASE WHEN p_status='pendente' THEN NULL ELSE round(coalesce(p_valor_liquido,CASE WHEN p_status='conferido' THEN v_pag.valor_liquido END),2) END;
    v_data:=CASE WHEN p_status='pendente' THEN NULL ELSE coalesce(p_data_credito,(now() AT TIME ZONE 'America/Manaus')::date) END;
    v_motivo:=nullif(btrim(coalesce(p_motivo,'')),'') ;
    v_conta:=coalesce((SELECT c.conta_bancaria_id FROM recebimentos_conferencias c WHERE c.caixa_pagamento_id=v_id),fin_conta_do_pagamento(v_pag.forma_pagamento_id,v_pag.adquirente));
    INSERT INTO recebimentos_conferencias(caixa_pagamento_id,status,valor_liquido_real,data_credito,motivo,conta_bancaria_id,conferido_por,conferido_em,itens_conferidos,itens_divergentes)
    VALUES(v_id,p_status,v_valor,v_data,v_motivo,v_conta,v_uid,now(),CASE WHEN p_status='conferido' THEN ARRAY['os','valor','metodo']::text[] ELSE NULL END,CASE WHEN p_status='divergente' THEN p_itens_divergentes ELSE NULL END)
    ON CONFLICT(caixa_pagamento_id) DO UPDATE SET status=EXCLUDED.status,valor_liquido_real=EXCLUDED.valor_liquido_real,data_credito=EXCLUDED.data_credito,
      motivo=EXCLUDED.motivo,conta_bancaria_id=EXCLUDED.conta_bancaria_id,conferido_por=v_uid,conferido_em=now(),itens_conferidos=EXCLUDED.itens_conferidos,itens_divergentes=EXCLUDED.itens_divergentes;
    PERFORM registrar_auditoria('financeiro','conferir_recebimento',v_old,(SELECT to_jsonb(c) FROM recebimentos_conferencias c WHERE caixa_pagamento_id=v_id));
    v_n:=v_n+1;
  END LOOP;
  RETURN jsonb_build_object('ok',true,'total',v_n);
END $function$;

REVOKE EXECUTE ON FUNCTION public.boleto_compensacao_painel() FROM public,anon;
REVOKE EXECUTE ON FUNCTION public.boleto_compensacao_pedir(uuid[]) FROM public,anon;
REVOKE EXECUTE ON FUNCTION public.boleto_compensacao_responder(uuid,text,date,numeric,uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.boleto_compensacao_painel() TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.boleto_compensacao_pedir(uuid[]) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.boleto_compensacao_responder(uuid,text,date,numeric,uuid,text) TO authenticated,service_role;
