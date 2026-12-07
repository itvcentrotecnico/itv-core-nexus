DO $body$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.escalas_verificar(jsonb,jsonb)'::regprocedure) INTO def;
 def:=replace(def,'public.escalas_verificar(','public._escalas_verificar_anterior(');
 def:=replace(def,$s$(p_regras->>'sabado_fechamento')::int ELSE (p_regras->>'fechamento')::int END;$s$,$s$coalesce((p_regras->>'sabado_publico_fechamento')::int,(p_regras->>'sabado_fechamento')::int) ELSE (p_regras->>'fechamento')::int END;$s$);
 def:=replace(def,$s$x->'dias'->n->>'folga'='false' AND$s$,$s$x->'dias'->n->>'excecao' IS NULL AND x->'dias'->n->>'folga'='false' AND$s$);
 def:=replace(def,$s$ FOR n IN 0..5 LOOP
  ab:=$s$,$s$ FOR n IN 0..5 LOOP
  IF p_regras->'excecoes' ? (((p_regras->>'semana_inicio')::date+n)::text) THEN CONTINUE; END IF;
  ab:=$s$);
 EXECUTE def;
 SELECT pg_get_functiondef('public.escalas_gravar(text,date,integer,jsonb,jsonb,boolean)'::regprocedure) INTO def;
 def:=replace(def,$s$  IF NOT public.has_role(auth.uid(),'administrador') THEN RAISE EXCEPTION 'Somente administrador configura parâmetros'; END IF;$s$,'');
 def:=replace(def,$s$(p_regras->>'minimo_sabado')::int<1$s$,$s$(p_regras->>'minimo_sabado')::int<0$s$);
 def:=replace(def,$s$  cfg:=coalesce((SELECT regras FROM escalas_parametros WHERE id),s.regras);$s$,$s$  cfg:=coalesce((SELECT regras FROM escalas_parametros WHERE id),s.regras); IF cfg->>'modelo_versao'='4' THEN cfg:=cfg||jsonb_build_object('semana_inicio',p_inicio,'semana_tipo',public._escalas_v4_tipo(p_inicio)); END IF;$s$);
 EXECUTE def;
 SELECT pg_get_functiondef('public.escalas_salvar_rascunho(date,jsonb,integer)'::regprocedure) INTO def;
 def:=replace(def,' SELECT regras INTO cfg FROM escalas_parametros WHERE id;',$s$ SELECT regras INTO cfg FROM escalas_parametros WHERE id; IF cfg->>'modelo_versao'='4' THEN cfg:=cfg||jsonb_build_object('semana_inicio',p_inicio,'semana_tipo',public._escalas_v4_tipo(p_inicio)); END IF;$s$);
 EXECUTE def;
 SELECT pg_get_functiondef('public.escalas_conferencia_publicacao()'::regprocedure) INTO def;
 def:=replace(def,' NEW.justificativa:=j;', ' SELECT vagas INTO NEW.vagas FROM escalas_semanas WHERE id=NEW.escala_id; NEW.justificativa:=j;');
 EXECUTE def;
 SELECT pg_get_functiondef('public.escalas_ler(date,boolean)'::regprocedure) INTO def;
 def:=replace(def,$s$'validacao',ev.validacao)$s$,$s$'validacao',ev.validacao,'vagas',ev.vagas)$s$);
 EXECUTE def;
 SELECT pg_get_functiondef('public._escalas_v4_gerar(uuid,date)'::regprocedure) INTO def;
 def:=replace(def,'vagas jsonb;','v_vagas jsonb;');
 def:=replace(def,$s$vagas:='[]'$s$,$s$v_vagas:='[]'$s$);
 def:=replace(def,'THEN vagas:=','THEN v_vagas:=');
 def:=replace(def,'vagas=vagas','vagas=v_vagas');
 def:=replace(def,$s$'vagas',vagas$s$,$s$'vagas',v_vagas$s$);
 EXECUTE def;
END $body$;
REVOKE ALL ON FUNCTION public._escalas_verificar_anterior(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.escalas_verificar(p_equipe jsonb,p_regras jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE v jsonb; erros jsonb; alertas jsonb; p jsonb; d jsonb; q jsonb; par jsonb; requerido jsonb; n int; total int; min_dia int; bi int; bf int; dt date; exc text; cfg jsonb;
BEGIN
 IF p_regras->>'modelo_versao' IS DISTINCT FROM '4' THEN RETURN public._escalas_verificar_anterior(p_equipe,p_regras); END IF;
 cfg:=p_regras||jsonb_build_object('intervalo_minimo',30);
 v:=public._escalas_verificar_anterior(p_equipe,cfg); erros:=v->'erros'; alertas:=v->'alertas';
 IF p_regras->>'semana_inicio' IS NULL THEN erros:=erros||jsonb_build_array('Semana de referência obrigatória para o modelo v4.'); RETURN jsonb_build_object('erros',erros,'alertas',alertas); END IF;
 IF (p_regras->>'semana_inicio')::date<date '2026-12-14' THEN erros:=erros||jsonb_build_array('Modelo v4 vigente somente a partir de 14/12/2026.'); END IF;
 FOR requerido IN SELECT * FROM jsonb_array_elements(coalesce(p_regras->'participantes','[]')) LOOP
  IF requerido ? 'ate' AND (p_regras->>'semana_inicio')::date>(requerido->>'ate')::date THEN CONTINUE; END IF;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_equipe) x WHERE x->>'colaborador_id'=requerido->>'colaborador_id') THEN erros:=erros||jsonb_build_array((requerido->>'nome')||': colaborador obrigatório ausente da escala v4.'); END IF;
 END LOOP;
 FOR p IN SELECT * FROM jsonb_array_elements(p_equipe) LOOP
  total:=0;
  IF (p->>'meta')::int<>2520 THEN erros:=erros||jsonb_build_array((p->>'nome')||': a meta é exatamente 42h.'); END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(p->'dias') x WHERE x->>'folga'='true')<>2 THEN erros:=erros||jsonb_build_array((p->>'nome')||': o modelo 5x2 exige duas folgas.'); END IF;
  FOR n IN 0..6 LOOP
   d:=p->'dias'->n; dt:=(p_regras->>'semana_inicio')::date+n; exc:=p_regras->'excecoes'->>dt::text;
   min_dia:=CASE WHEN d->>'folga'='true' THEN 0 ELSE coalesce((d->>'saida')::int-(d->>'entrada')::int-coalesce((d->>'intervalo_fim')::int-(d->>'intervalo_inicio')::int,(d->>'intervalo')::int),0) END;
   total:=total+min_dia;
   IF min_dia>540 THEN erros:=erros||jsonb_build_array((p->>'nome')||': máximo diário de 9h ultrapassado.'); END IF;
   IF n=6 AND d->>'folga' IS DISTINCT FROM 'true' THEN erros:=erros||jsonb_build_array((p->>'nome')||': domingo deve ser folga.'); END IF;
   IF d->>'excecao' IS DISTINCT FROM exc OR (exc IS NOT NULL AND (d->>'abono_minutos')::int IS DISTINCT FROM min_dia) OR (exc IS NULL AND coalesce((d->>'abono_minutos')::int,0)<>0) THEN erros:=erros||jsonb_build_array((p->>'nome')||': feriado/recesso ou horas abonadas inválidos em '||dt); END IF;
   IF d->>'folga'='false' THEN
    bi:=(d->>'intervalo_inicio')::int; bf:=(d->>'intervalo_fim')::int;
    IF n<5 AND (bi IS DISTINCT FROM 720 OR bf IS DISTINCT FROM 780) OR n=5 AND (bi IS DISTINCT FROM 660 OR bf IS DISTINCT FROM 690) THEN erros:=erros||jsonb_build_array((p->>'nome')||': intervalo deve ser 12–13 nos dias úteis e 11–11:30 no sábado.'); END IF;
   END IF;
  END LOOP;
  IF total<>2520 THEN erros:=erros||jsonb_build_array((p->>'nome')||': total semanal deve ser exatamente 42h, incluindo abonos.'); END IF;
 END LOOP;
 FOR par IN SELECT * FROM jsonb_array_elements(coalesce(p_regras->'pares','[]')) LOOP
  SELECT x INTO p FROM jsonb_array_elements(p_equipe) x WHERE x->>'colaborador_id'=par->>0;
  SELECT x INTO q FROM jsonb_array_elements(p_equipe) x WHERE x->>'colaborador_id'=par->>1;
  IF p IS NULL OR q IS NULL THEN CONTINUE; END IF;
  FOR n IN 0..5 LOOP
   dt:=(p_regras->>'semana_inicio')::date+n;
   IF p_regras->'excecoes' ? dt::text THEN CONTINUE; END IF;
   IF par->>2='juntas' AND (p->'dias'->n->>'folga') IS DISTINCT FROM (q->'dias'->n->>'folga') THEN erros:=erros||jsonb_build_array((p->>'nome')||' e '||(q->>'nome')||': dupla logística deve folgar junta.'); END IF;
   IF par->>2='separadas' AND p->'dias'->n->>'folga'='true' AND q->'dias'->n->>'folga'='true' THEN erros:=erros||jsonb_build_array((p->>'nome')||' e '||(q->>'nome')||': não podem folgar juntos.'); END IF;
  END LOOP;
 END LOOP;
 RETURN jsonb_build_object('erros',erros,'alertas',alertas);
END $$;
CREATE FUNCTION public._escalas_v4_parametros_validar() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.regras->>'modelo_versao'='4' AND (coalesce((NEW.regras->>'jornada_semanal')::int,0)<>2520 OR coalesce((NEW.regras->>'max_diario')::int,0)<>540 OR coalesce((NEW.regras->>'minimo_sabado')::int,-1)<>0 OR coalesce((NEW.regras->>'todos_sabado')::boolean,true)) THEN RAISE EXCEPTION 'O modelo v4 requer 42h semanais, máximo de 9h, sem sábado obrigatório nem equipe mínima'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._escalas_v4_parametros_validar() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER escalas_v4_parametros_validar BEFORE INSERT OR UPDATE ON public.escalas_parametros FOR EACH ROW EXECUTE FUNCTION public._escalas_v4_parametros_validar();
UPDATE public.escalas_parametros SET regras=regras||'{"modelo_versao":4,"jornada_semanal":2520,"max_diario":540,"abertura":480,"fechamento":1080,"intervalo_inicio":720,"intervalo_fim":780,"sabado_abertura":480,"sabado_fechamento":870,"sabado_publico_fechamento":780,"sabado_intervalo_inicio":660,"sabado_intervalo_fim":690,"intervalo_minimo":30,"intervalo_apos":360,"domingo_fechado":true,"minimo_sabado":0,"todos_sabado":false,"prioridade_completa":[]}'::jsonb||jsonb_build_object('participantes',(SELECT participantes FROM public.escalas_modelos WHERE id='itv-5x2-42h-v4'),'excecoes',(SELECT excecoes FROM public.escalas_modelos WHERE id='itv-5x2-42h-v4'),'pares','[["fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9","21013ead-ded8-4b18-abd0-02f0689fecd7","separadas"],["9a16f815-909d-4c16-a733-6e608dfee813","21013ead-ded8-4b18-abd0-02f0689fecd7","separadas"],["97f95688-0527-4507-9c3f-a7881ba63ef7","bb1a44ff-0c32-4179-9081-eb3afbe46ad6","juntas"],["460ff1ae-77b7-4166-90b3-144d51470caa","fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9","juntas"]]'::jsonb),updated_at=now() WHERE id=true;
INSERT INTO public.audit_logs(user_id,module_key,action,new_value) VALUES(NULL,'escalas','parametros_v4',jsonb_build_object('regras',(SELECT regras FROM public.escalas_parametros WHERE id),'autorizacao','Caio: Escala 5x2 42h versão 4, vigência 14/12/2026','timezone','America/Manaus'));