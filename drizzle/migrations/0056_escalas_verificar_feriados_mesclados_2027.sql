CREATE OR REPLACE FUNCTION public.escalas_verificar(p_equipe jsonb, p_regras jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE v jsonb; erros jsonb; alertas jsonb; p jsonb; d jsonb; q jsonb; par jsonb; requerido jsonb; n int; total int; min_dia int; bi int; bf int; dt date; exc text; cfg jsonb; ab int;
 -- Lista padrão de feriados/recessos; as exceções da própria semana são mescladas por cima (a da semana prevalece).
 padrao jsonb:='{"2026-12-25":"Feriado nacional","2027-01-01":"Feriado nacional","2027-01-02":"Recesso remunerado","2027-03-26":"Sexta-feira Santa","2027-04-21":"Tiradentes","2027-05-01":"Dia do Trabalho","2027-05-27":"Corpus Christi","2027-09-07":"Independência","2027-10-12":"N. Sra. Aparecida","2027-11-02":"Finados","2027-11-15":"Proclamação da República","2027-11-20":"Consciência Negra","2027-12-08":"N. Sra. da Conceição","2027-12-25":"Natal"}';
BEGIN
 IF p_regras->>'modelo_versao' IS DISTINCT FROM '4' THEN RETURN public._escalas_verificar_anterior(p_equipe,p_regras); END IF;
 p_regras:=p_regras||jsonb_build_object('excecoes',padrao||CASE WHEN jsonb_typeof(p_regras->'excecoes')='object' THEN p_regras->'excecoes' ELSE '{}'::jsonb END,'pares',CASE WHEN jsonb_typeof(p_regras->'pares')='array' THEN p_regras->'pares' ELSE '[]'::jsonb END); cfg:=p_regras||jsonb_build_object('intervalo_minimo',30);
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
   d:=p->'dias'->n; dt:=(p_regras->>'semana_inicio')::date+n; exc:=p_regras->'excecoes'->>dt::text; ab:=(d->>'abono_minutos')::int;
   min_dia:=CASE WHEN d->>'folga'='true' THEN 0 ELSE coalesce((d->>'saida')::int-(d->>'entrada')::int-coalesce((d->>'intervalo_fim')::int-(d->>'intervalo_inicio')::int,(d->>'intervalo')::int),0) END;
   total:=total+min_dia;
   IF min_dia>540 THEN erros:=erros||jsonb_build_array((p->>'nome')||': máximo diário de 9h ultrapassado.'); END IF;
   IF n=6 AND d->>'folga' IS DISTINCT FROM 'true' THEN erros:=erros||jsonb_build_array((p->>'nome')||': domingo deve ser folga.'); END IF;
   -- Feriado: (a) a folga da semana coincide com o feriado, sem abono; ou (b) dia de trabalho com as horas do dia abonadas.
   IF (exc IS NULL AND (d->>'excecao' IS NOT NULL OR coalesce(ab,0)<>0))
      OR (exc IS NOT NULL AND (d->>'excecao' IS DISTINCT FROM exc OR NOT coalesce((d->>'folga'='true' AND coalesce(ab,0)=0) OR (d->>'folga'='false' AND ab=min_dia),false)))
   THEN erros:=erros||jsonb_build_array((p->>'nome')||': feriado/recesso ou horas abonadas inválidos em '||dt); END IF;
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
END $function$;