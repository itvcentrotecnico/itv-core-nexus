ALTER TABLE public.producao_tecnica ADD COLUMN IF NOT EXISTS retorno_garantia boolean NOT NULL DEFAULT false;
ALTER TABLE public.regras_comissao ADD COLUMN IF NOT EXISTS modalidade text;
ALTER TABLE public.regras_comissao ADD CONSTRAINT regras_comissao_modalidade_chk CHECK (modalidade IS NULL OR modalidade='premio_faixa');
ALTER TABLE public.comissoes ADD COLUMN IF NOT EXISTS premio_mes date, ADD COLUMN IF NOT EXISTS premio_quantidade integer, ADD COLUMN IF NOT EXISTS premio_faixa jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS comissoes_premio_mes_uk ON public.comissoes(tecnico_id, premio_mes) WHERE premio_mes IS NOT NULL AND status<>'cancelada';

CREATE TABLE public.regras_comissao_faixas(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  regra_id uuid NOT NULL REFERENCES public.regras_comissao(id) ON DELETE CASCADE,
  minimo integer NOT NULL CHECK (minimo>=0),
  maximo integer CHECK (maximo IS NULL OR maximo>=minimo),
  valor numeric(12,2) NOT NULL CHECK (valor>=0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(regra_id, minimo)
);
GRANT SELECT ON public.regras_comissao_faixas TO authenticated;
GRANT ALL ON public.regras_comissao_faixas TO service_role;
ALTER TABLE public.regras_comissao_faixas ENABLE ROW LEVEL SECURITY;
CREATE POLICY regras_comissao_faixas_select ON public.regras_comissao_faixas FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.regras_comissao r WHERE r.id=regra_id AND (r.tecnico_id=(select auth.uid()) OR public.has_permission((select auth.uid()),'comissoes','visualizar'))));

INSERT INTO public.folha_tipos_lancamento(nome,natureza,ativo,ordem)
SELECT 'Prêmio por desempenho','provento',true,36 WHERE NOT EXISTS (SELECT 1 FROM public.folha_tipos_lancamento WHERE nome='Prêmio por desempenho');

CREATE OR REPLACE FUNCTION public._ultimo_dia_util(p_mes date) RETURNS date LANGUAGE sql IMMUTABLE AS $$
  SELECT max(d)::date FROM generate_series(date_trunc('month',p_mes), date_trunc('month',p_mes)+interval '1 month - 1 day', interval '1 day') d WHERE extract(isodow FROM d) BETWEEN 1 AND 5
$$;

CREATE OR REPLACE FUNCTION public._premio_faixa(p_regra uuid, p_qtd integer) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object(
    'atual', (SELECT jsonb_build_object('minimo',f.minimo,'maximo',f.maximo,'valor',f.valor) FROM regras_comissao_faixas f WHERE f.regra_id=p_regra AND p_qtd>=f.minimo AND (f.maximo IS NULL OR p_qtd<=f.maximo) ORDER BY f.minimo DESC LIMIT 1),
    'proxima', (SELECT jsonb_build_object('minimo',f.minimo,'maximo',f.maximo,'valor',f.valor,'faltam',f.minimo-p_qtd) FROM regras_comissao_faixas f WHERE f.regra_id=p_regra AND f.minimo>p_qtd AND f.valor>coalesce((SELECT f2.valor FROM regras_comissao_faixas f2 WHERE f2.regra_id=p_regra AND p_qtd>=f2.minimo AND (f2.maximo IS NULL OR p_qtd<=f2.maximo) ORDER BY f2.minimo DESC LIMIT 1),0) ORDER BY f.minimo LIMIT 1))
$$;
REVOKE EXECUTE ON FUNCTION public._premio_faixa(uuid,integer) FROM public, anon;

CREATE OR REPLACE FUNCTION public._premio_contagem(p_tecnico uuid, p_mes date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT jsonb_build_object(
   'validados', count(*) FILTER (WHERE status='validado' AND NOT retorno_garantia),
   'pendentes', count(*) FILTER (WHERE status='enviado_validacao' AND NOT retorno_garantia),
   'garantia', count(*) FILTER (WHERE status='validado' AND retorno_garantia))
  FROM producao_tecnica WHERE tecnico_id=p_tecnico AND data_execucao BETWEEN date_trunc('month',p_mes)::date AND (date_trunc('month',p_mes)+interval '1 month - 1 day')::date
$$;
REVOKE EXECUTE ON FUNCTION public._premio_contagem(uuid,date) FROM public, anon;

-- Salvar regra de prêmio por faixa
CREATE OR REPLACE FUNCTION public.premio_regra_salvar(p_regra_id uuid, p_tecnico_id uuid, p_inicio date, p_fim date, p_faixas jsonb, p_ativo boolean DEFAULT true, p_observacao text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid:=auth.uid(); v_old jsonb; v_id uuid; f jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid,'comissoes','administrar') THEN RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para configurar regras de comissão.'); END IF;
  IF p_tecnico_id IS NULL OR p_inicio IS NULL OR (p_fim IS NOT NULL AND p_fim<p_inicio) THEN RETURN jsonb_build_object('ok',false,'message','Informe técnico e vigência válida.'); END IF;
  IF p_faixas IS NULL OR jsonb_typeof(p_faixas)<>'array' THEN RETURN jsonb_build_object('ok',false,'message','Informe as faixas.'); END IF;
  IF EXISTS (SELECT 1 FROM regras_comissao r WHERE r.modalidade='premio_faixa' AND r.ativo AND r.tecnico_id=p_tecnico_id AND r.id IS DISTINCT FROM p_regra_id AND coalesce(p_ativo,true)
     AND daterange(r.inicio_vigencia, coalesce(r.fim_vigencia,'infinity'::date),'[]') && daterange(p_inicio, coalesce(p_fim,'infinity'::date),'[]')) THEN
    RETURN jsonb_build_object('ok',false,'message','Já existe regra de prêmio ativa para este técnico nesse período.'); END IF;
  IF p_regra_id IS NOT NULL THEN
    SELECT to_jsonb(r)||jsonb_build_object('faixas',(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.minimo) FROM regras_comissao_faixas x WHERE x.regra_id=r.id)) INTO v_old FROM regras_comissao r WHERE r.id=p_regra_id AND r.modalidade='premio_faixa';
    IF v_old IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Regra não encontrada.'); END IF;
    UPDATE regras_comissao SET tecnico_id=p_tecnico_id,inicio_vigencia=p_inicio,fim_vigencia=p_fim,ativo=coalesce(p_ativo,true),observacao=p_observacao,updated_by=v_uid WHERE id=p_regra_id;
    v_id:=p_regra_id; DELETE FROM regras_comissao_faixas WHERE regra_id=v_id;
  ELSE
    INSERT INTO regras_comissao(tecnico_id,tipo_regra,modalidade,inicio_vigencia,fim_vigencia,ativo,observacao,created_by,updated_by)
    VALUES(p_tecnico_id,'personalizada','premio_faixa',p_inicio,p_fim,coalesce(p_ativo,true),p_observacao,v_uid,v_uid) RETURNING id INTO v_id;
  END IF;
  FOR f IN SELECT * FROM jsonb_array_elements(p_faixas) LOOP
    INSERT INTO regras_comissao_faixas(regra_id,minimo,maximo,valor) VALUES(v_id,(f->>'minimo')::int,nullif(f->>'maximo','')::int,round((f->>'valor')::numeric,2));
  END LOOP;
  IF EXISTS (SELECT 1 FROM regras_comissao_faixas a JOIN regras_comissao_faixas b ON a.regra_id=b.regra_id AND a.id<>b.id AND int4range(a.minimo,coalesce(a.maximo,2147483646),'[]') && int4range(b.minimo,coalesce(b.maximo,2147483646),'[]') WHERE a.regra_id=v_id) THEN
    RAISE EXCEPTION 'As faixas não podem se sobrepor.'; END IF;
  PERFORM public.registrar_auditoria('comissoes','premio_regra_salvar',v_old,
    (SELECT to_jsonb(r)||jsonb_build_object('faixas',(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.minimo) FROM regras_comissao_faixas x WHERE x.regra_id=r.id)) FROM regras_comissao r WHERE r.id=v_id));
  RETURN jsonb_build_object('ok',true,'id',v_id);
END $$;

-- Apuração (núcleo)
CREATE OR REPLACE FUNCTION public._premio_apurar(p_mes date, p_ator uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_ini date:=date_trunc('month',p_mes)::date; v_fim date:=(date_trunc('month',p_mes)+interval '1 month - 1 day')::date; r record; v_qtd int; v_fx jsonb; v_valor numeric(12,2); c public.comissoes; out_rows jsonb:='[]';
BEGIN
  FOR r IN SELECT * FROM regras_comissao WHERE modalidade='premio_faixa' AND ativo AND inicio_vigencia<=v_fim AND coalesce(fim_vigencia,'infinity'::date)>=v_ini AND EXISTS (SELECT 1 FROM regras_comissao_faixas f WHERE f.regra_id=regras_comissao.id) LOOP
    v_qtd:=(_premio_contagem(r.tecnico_id,v_ini)->>'validados')::int;
    v_fx:=_premio_faixa(r.id,v_qtd)->'atual'; v_valor:=coalesce((v_fx->>'valor')::numeric,0);
    SELECT * INTO c FROM comissoes WHERE tecnico_id=r.tecnico_id AND premio_mes=v_ini AND status<>'cancelada' FOR UPDATE;
    IF c.id IS NULL THEN
      IF v_valor>0 THEN
        INSERT INTO comissoes(data_referencia,os,tecnico_id,regra_comissao_id,tipo_regra,base_calculo,valor_calculado,ajuste_total,valor_final,status,observacao,created_by,updated_by,premio_mes,premio_quantidade,premio_faixa)
        VALUES(_ultimo_dia_util(v_ini),'PREMIO-'||to_char(v_ini,'YYYY-MM'),r.tecnico_id,r.id,'personalizada',v_qtd,v_valor,0,v_valor,'gerada','Prêmio por desempenho '||to_char(v_ini,'MM/YYYY')||' · '||v_qtd||' TVs validadas',p_ator,p_ator,v_ini,v_qtd,v_fx)
        RETURNING * INTO c;
        PERFORM public.registrar_auditoria('comissoes','premio_apurar',NULL,to_jsonb(c));
      END IF;
    ELSIF c.status IN ('gerada','pendente_conferencia','conferida') AND (c.premio_quantidade IS DISTINCT FROM v_qtd OR c.valor_calculado IS DISTINCT FROM v_valor) THEN
      IF v_valor < -coalesce(c.ajuste_total,0) THEN RAISE EXCEPTION 'Prêmio de % ficaria menor que os descontos já lançados; revise os descontos.', r.tecnico_id; END IF;
      UPDATE comissoes SET base_calculo=v_qtd,valor_calculado=v_valor,valor_final=round(v_valor+coalesce(ajuste_total,0),2),premio_quantidade=v_qtd,premio_faixa=v_fx,updated_by=p_ator,
        observacao='Prêmio por desempenho '||to_char(v_ini,'MM/YYYY')||' · '||v_qtd||' TVs validadas' WHERE id=c.id;
      PERFORM public.registrar_auditoria('comissoes','premio_reapurar',to_jsonb(c),(SELECT to_jsonb(x) FROM comissoes x WHERE x.id=c.id));
    END IF;
    out_rows:=out_rows||jsonb_build_array(jsonb_build_object('tecnico_id',r.tecnico_id,'quantidade',v_qtd,'valor',v_valor,'comissao_id',c.id));
    c:=NULL;
  END LOOP;
  RETURN jsonb_build_object('ok',true,'mes',v_ini,'apurados',out_rows);
END $$;
REVOKE EXECUTE ON FUNCTION public._premio_apurar(date,uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.premio_desempenho_apurar(p_mes date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_permission(auth.uid(),'comissoes','aprovar') OR public.has_permission(auth.uid(),'comissoes','administrar')) THEN
    RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para apurar prêmios.'); END IF;
  IF p_mes IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Informe o mês.'); END IF;
  RETURN public._premio_apurar(p_mes, auth.uid());
END $$;

-- Rotina agendada: só age no último dia útil (America/Manaus)
CREATE OR REPLACE FUNCTION public.premio_desempenho_rolagem() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_hoje date:=(now() AT TIME ZONE 'America/Manaus')::date; v jsonb;
BEGIN
  IF v_hoje<>_ultimo_dia_util(v_hoje) THEN RETURN jsonb_build_object('ok',true,'executado',false); END IF;
  v:=public._premio_apurar(v_hoje,NULL);
  INSERT INTO audit_logs(user_id,module_key,action,new_value) VALUES(NULL,'comissoes','premio_apuracao_automatica',v||jsonb_build_object('timezone','America/Manaus'));
  RETURN v;
END $$;
REVOKE EXECUTE ON FUNCTION public.premio_desempenho_rolagem() FROM public, anon, authenticated;

-- Desconto autorizado (limitado ao prêmio)
CREATE OR REPLACE FUNCTION public.premio_desconto_lancar(p_comissao_id uuid, p_valor numeric, p_motivo text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid:=auth.uid(); c public.comissoes; v_aj uuid;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_permission(v_uid,'comissoes','editar') OR public.has_permission(v_uid,'comissoes','aprovar')) THEN RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para lançar descontos no prêmio.'); END IF;
  SELECT * INTO c FROM comissoes WHERE id=p_comissao_id FOR UPDATE;
  IF c.id IS NULL OR c.premio_mes IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Prêmio não encontrado.'); END IF;
  IF c.status IN ('paga','cancelada') THEN RETURN jsonb_build_object('ok',false,'message','Prêmio pago ou cancelado não aceita desconto.'); END IF;
  IF EXISTS (SELECT 1 FROM folha_lancamentos l WHERE l.origem='comissao_tecnica' AND l.referencia_id=c.id AND l.cancelado_em IS NULL) THEN RETURN jsonb_build_object('ok',false,'message','O prêmio já foi importado na folha; lance o desconto na folha.'); END IF;
  IF p_valor IS NULL OR p_valor<=0 THEN RETURN jsonb_build_object('ok',false,'message','Informe um valor maior que zero.'); END IF;
  IF nullif(btrim(coalesce(p_motivo,'')),'') IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Informe o motivo do desconto.'); END IF;
  IF round(p_valor,2) > coalesce(c.valor_final,0) THEN RETURN jsonb_build_object('ok',false,'message','O desconto não pode ultrapassar o valor restante do prêmio ('||to_char(coalesce(c.valor_final,0),'FM999G990D00')||').'); END IF;
  INSERT INTO comissao_ajustes(comissao_id,tipo,valor,motivo,created_by) VALUES(c.id,'desconto',-round(p_valor,2),'Desconto Autorizado: '||btrim(p_motivo),v_uid) RETURNING id INTO v_aj;
  UPDATE comissoes SET updated_by=v_uid, valor_aprovado=CASE WHEN status='aprovada' THEN valor_final ELSE valor_aprovado END WHERE id=c.id;
  PERFORM public.registrar_auditoria('comissoes','premio_desconto_autorizado',to_jsonb(c),(SELECT to_jsonb(x) FROM comissoes x WHERE x.id=c.id)||jsonb_build_object('motivo',btrim(p_motivo),'valor',round(p_valor,2)));
  RETURN jsonb_build_object('ok',true,'ajuste_id',v_aj);
END $$;

-- Proteção: nenhum ajuste deixa um prêmio negativo
CREATE OR REPLACE FUNCTION public._premio_ajuste_limite() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.comissoes;
BEGIN
  SELECT * INTO c FROM comissoes WHERE id=NEW.comissao_id;
  IF c.premio_mes IS NOT NULL AND coalesce(c.valor_calculado,0)+coalesce((SELECT sum(valor) FROM comissao_ajustes WHERE comissao_id=c.id AND id<>NEW.id),0)+NEW.valor<0 THEN
    RAISE EXCEPTION 'Os descontos não podem ultrapassar o valor do prêmio.'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER premio_ajuste_limite BEFORE INSERT OR UPDATE ON public.comissao_ajustes FOR EACH ROW EXECUTE FUNCTION public._premio_ajuste_limite();

-- Painel do técnico
CREATE OR REPLACE FUNCTION public.premio_desempenho_painel(p_tecnico_id uuid DEFAULT NULL, p_mes date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid:=auth.uid(); v_tec uuid:=coalesce(p_tecnico_id,auth.uid()); v_mes date:=date_trunc('month',coalesce(p_mes,(now() AT TIME ZONE 'America/Manaus')::date))::date; r public.regras_comissao; v_cont jsonb; v_fx jsonb;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Sua sessão expirou.'); END IF;
  IF v_tec<>v_uid AND NOT public.has_permission(v_uid,'comissoes','visualizar') THEN RETURN jsonb_build_object('ok',false,'message','Você só pode ver o seu próprio prêmio.'); END IF;
  SELECT * INTO r FROM regras_comissao WHERE modalidade='premio_faixa' AND ativo AND tecnico_id=v_tec AND inicio_vigencia<=(v_mes+interval '1 month - 1 day')::date AND coalesce(fim_vigencia,'infinity'::date)>=v_mes ORDER BY inicio_vigencia DESC LIMIT 1;
  v_cont:=_premio_contagem(v_tec,v_mes);
  IF r.id IS NULL THEN RETURN jsonb_build_object('ok',true,'regra',NULL,'mes',v_mes,'contagem',v_cont); END IF;
  v_fx:=_premio_faixa(r.id,(v_cont->>'validados')::int);
  RETURN jsonb_build_object('ok',true,'mes',v_mes,'contagem',v_cont,'faixa',v_fx->'atual','proxima',v_fx->'proxima',
    'regra',jsonb_build_object('id',r.id,'inicio',r.inicio_vigencia,'fim',r.fim_vigencia,'faixas',(SELECT coalesce(jsonb_agg(jsonb_build_object('minimo',f.minimo,'maximo',f.maximo,'valor',f.valor) ORDER BY f.minimo),'[]') FROM regras_comissao_faixas f WHERE f.regra_id=r.id)),
    'apuracao',_ultimo_dia_util(v_mes),
    'comissao',(SELECT jsonb_build_object('id',c.id,'status',c.status,'valor_final',c.valor_final,'ajuste_total',c.ajuste_total) FROM comissoes c WHERE c.tecnico_id=v_tec AND c.premio_mes=v_mes AND c.status<>'cancelada'));
END $$;

-- Marcar retorno em garantia
CREATE OR REPLACE FUNCTION public.producao_marcar_garantia(p_id uuid, p_garantia boolean, p_motivo text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_uid uuid:=auth.uid(); v_old public.producao_tecnica;
BEGIN
  IF v_uid IS NULL OR NOT public.has_permission(v_uid,'producao','validar') THEN RETURN jsonb_build_object('ok',false,'message','Você não tem permissão para esta marcação.'); END IF;
  SELECT * INTO v_old FROM producao_tecnica WHERE id=p_id FOR UPDATE;
  IF v_old.id IS NULL THEN RETURN jsonb_build_object('ok',false,'message','Produção não encontrada.'); END IF;
  UPDATE producao_tecnica SET retorno_garantia=coalesce(p_garantia,false), updated_at=now() WHERE id=p_id;
  PERFORM public.registrar_auditoria('producao','marcar_retorno_garantia',to_jsonb(v_old),jsonb_build_object('id',p_id,'retorno_garantia',coalesce(p_garantia,false),'motivo',p_motivo));
  RETURN jsonb_build_object('ok',true);
END $$;

REVOKE EXECUTE ON FUNCTION public.premio_regra_salvar(uuid,uuid,date,date,jsonb,boolean,text), public.premio_desempenho_apurar(date), public.premio_desconto_lancar(uuid,numeric,text), public.premio_desempenho_painel(uuid,date), public.producao_marcar_garantia(uuid,boolean,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.premio_regra_salvar(uuid,uuid,date,date,jsonb,boolean,text), public.premio_desempenho_apurar(date), public.premio_desconto_lancar(uuid,numeric,text), public.premio_desempenho_painel(uuid,date), public.producao_marcar_garantia(uuid,boolean,text) TO authenticated;

-- Folha: comissões comuns ficam como estavam; prêmio aprovado do mês anterior entra como "Prêmio por desempenho"
CREATE OR REPLACE FUNCTION public.folha_importar_automaticos(p_competencia_id uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  v_comp public.folha_competencias%rowtype; v_colab record; v_salario numeric(12,2); v_tipo_salario uuid; v_ben record; v_tipo_ben uuid; v_adi record; v_tipo_adi uuid; v_com record; v_tipo_com uuid; v_tipo_premio uuid; v_importados int := 0; v_fim_mes date;
begin
  if not public.folha_acesso() or not (public.has_permission(auth.uid(),'folha','criar') or public.has_permission(auth.uid(),'folha','editar')) then return jsonb_build_object('ok',false,'message','Acesso restrito à folha.'); end if;
  select * into v_comp from public.folha_competencias where id = p_competencia_id for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'NAO_ENCONTRADO', 'message', 'Competência não encontrada.'); end if;
  if v_comp.status not in ('aberta', 'em_conferencia') then
    return jsonb_build_object('ok', false, 'code', 'COMPETENCIA_BLOQUEADA', 'message', 'A competência não permite mais alterações automáticas.');
  end if;
  v_fim_mes := (date_trunc('month', v_comp.competencia) + interval '1 month - 1 day')::date;
  select id into v_tipo_salario from public.folha_tipos_lancamento where nome = 'Salário' limit 1;
  select id into v_tipo_adi from public.folha_tipos_lancamento where nome = 'Adiantamento' limit 1;
  select id into v_tipo_com from public.folha_tipos_lancamento where nome = 'Comissão' limit 1;
  select id into v_tipo_premio from public.folha_tipos_lancamento where nome = 'Prêmio por desempenho' limit 1;

  for v_colab in
    select c.* from public.colaboradores c
    where c.status in ('ativo', 'ferias')
      and (c.data_admissao is null or c.data_admissao <= v_fim_mes)
      and (c.desligado_em is null or c.desligado_em >= v_comp.competencia)
  loop
    insert into public.folha_colaboradores (competencia_id, colaborador_id) values (p_competencia_id, v_colab.id) on conflict (competencia_id, colaborador_id) do nothing;

    select s.valor into v_salario from public.colaborador_salarios s
     where s.colaborador_id = v_colab.id and s.inicio_vigencia <= v_fim_mes and (s.fim_vigencia is null or s.fim_vigencia >= v_comp.competencia)
     order by s.inicio_vigencia desc limit 1;
    if v_salario is not null and v_salario > 0 and not exists (
      select 1 from public.folha_lancamentos l where l.competencia_id = p_competencia_id and l.colaborador_id = v_colab.id and l.origem = 'salario' and l.cancelado_em is null
    ) then
      insert into public.folha_lancamentos (competencia_id, colaborador_id, tipo_lancamento_id, natureza, descricao, valor, origem, created_by)
      values (p_competencia_id, v_colab.id, v_tipo_salario, 'provento', 'Salário base da competência', v_salario, 'salario', auth.uid());
      v_importados := v_importados + 1;
    end if;

    for v_ben in
      select * from public.colaborador_beneficios b where b.colaborador_id = v_colab.id and b.ativo and b.inicio_vigencia <= v_fim_mes and (b.fim_vigencia is null or b.fim_vigencia >= v_comp.competencia)
    loop
      select id into v_tipo_ben from public.folha_tipos_lancamento
       where nome = case v_ben.tipo when 'vale_transporte' then 'Vale Transporte' when 'vale_alimentacao' then 'Vale Alimentação' when 'ajuda_custo' then 'Ajuda de Custo' else 'Outros Proventos' end limit 1;
      if not exists (
        select 1 from public.folha_lancamentos l where l.competencia_id = p_competencia_id and l.colaborador_id = v_colab.id and l.origem = 'beneficio' and l.referencia_id = v_ben.id and l.cancelado_em is null
      ) then
        insert into public.folha_lancamentos (competencia_id, colaborador_id, tipo_lancamento_id, natureza, descricao, valor, origem, referencia_id, created_by)
        values (p_competencia_id, v_colab.id, v_tipo_ben, 'provento', coalesce(v_ben.descricao, initcap(replace(v_ben.tipo, '_', ' '))), v_ben.valor, 'beneficio', v_ben.id, auth.uid());
        v_importados := v_importados + 1;
      end if;
    end loop;

    for v_adi in
      select * from public.colaborador_adiantamentos a where a.colaborador_id = v_colab.id and a.status = 'pendente' and a.competencia_desconto = v_comp.competencia
    loop
      if not exists (select 1 from public.folha_lancamentos l where l.competencia_id = p_competencia_id and l.origem = 'adiantamento' and l.referencia_id = v_adi.id and l.cancelado_em is null) then
        insert into public.folha_lancamentos (competencia_id, colaborador_id, tipo_lancamento_id, natureza, descricao, valor, origem, referencia_id, created_by)
        values (p_competencia_id, v_colab.id, v_tipo_adi, 'desconto', 'Desconto de adiantamento: ' || v_adi.motivo, v_adi.valor, 'adiantamento', v_adi.id, auth.uid());
        update public.colaborador_adiantamentos set status = 'descontado' where id = v_adi.id;
        v_importados := v_importados + 1;
      end if;
    end loop;

    if v_colab.user_id is not null then
      for v_com in
        select cm.id, coalesce(cm.valor_aprovado, cm.valor_final, 0) as valor, cm.premio_mes, cm.premio_quantidade from public.comissoes cm
         where cm.tecnico_id = v_colab.user_id and cm.status = 'aprovada'
           and ((cm.premio_mes is null and cm.data_referencia between v_comp.competencia and v_fim_mes)
             or cm.premio_mes = (date_trunc('month', v_comp.competencia) - interval '1 month')::date)
      loop
        if v_com.valor > 0 and not exists (select 1 from public.folha_lancamentos l where l.origem = 'comissao_tecnica' and l.referencia_id = v_com.id) then
          insert into public.folha_lancamentos (competencia_id, colaborador_id, tipo_lancamento_id, natureza, descricao, valor, origem, referencia_id, created_by)
          values (p_competencia_id, v_colab.id,
            case when v_com.premio_mes is null then v_tipo_com else v_tipo_premio end, 'provento',
            case when v_com.premio_mes is null then 'Comissão técnica (importada do módulo Comissões)'
                 else 'Prêmio por desempenho ' || to_char(v_com.premio_mes,'MM/YYYY') || ' (' || v_com.premio_quantidade || ' TVs validadas)' end,
            v_com.valor, 'comissao_tecnica', v_com.id, auth.uid());
          v_importados := v_importados + 1;
        end if;
      end loop;
    end if;
  end loop;

  insert into public.folha_tipos_lancamento(nome,natureza,ativo,ordem) select 'Comissão de entrega','provento',true,35 where not exists(select 1 from public.folha_tipos_lancamento where nome='Comissão de entrega');
  insert into public.folha_colaboradores(competencia_id,colaborador_id)
  select distinct p_competencia_id,ce.entregador_id from public.comissoes_entrega ce join public.caixa_lancamentos cx on cx.id=ce.caixa_lancamento_id join public.colaboradores c on c.id=ce.entregador_id
  where ce.status='validada' and ce.avaliacao_status<>'aguardando' and cx.data_lancamento between v_comp.competencia and v_fim_mes on conflict(competencia_id,colaborador_id) do nothing;
  insert into public.folha_lancamentos(competencia_id,colaborador_id,tipo_lancamento_id,natureza,descricao,valor,origem,referencia_id,created_by)
  select p_competencia_id,ce.entregador_id,(select id from public.folha_tipos_lancamento where nome='Comissão de entrega' limit 1),'provento','Comissão de entrega · OS '||ce.os,ce.valor,'comissao_entrega',ce.id,auth.uid()
  from public.comissoes_entrega ce join public.caixa_lancamentos cx on cx.id=ce.caixa_lancamento_id
  where ce.status='validada' and ce.avaliacao_status<>'aguardando' and cx.data_lancamento between v_comp.competencia and v_fim_mes
  and not exists(select 1 from public.folha_lancamentos l where l.origem='comissao_entrega' and l.referencia_id=ce.id and l.cancelado_em is null);
  get diagnostics v_salario = row_count;
  v_importados:=v_importados+v_salario::int;
  perform public.registrar_auditoria('folha','importar_automaticos',null,jsonb_build_object('competencia_id',p_competencia_id,'importados',v_importados));
  return jsonb_build_object('ok', true, 'importados', v_importados);
end;$function$;