-- 1. escalas_verificar (v4): pares vêm apenas de p_regras->'pares'; padrão = lista vazia.
CREATE OR REPLACE FUNCTION public.escalas_verificar(p_equipe jsonb, p_regras jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE v jsonb; erros jsonb; alertas jsonb; p jsonb; d jsonb; q jsonb; par jsonb; requerido jsonb; n int; total int; min_dia int; bi int; bf int; dt date; exc text; cfg jsonb;
BEGIN
 IF p_regras->>'modelo_versao' IS DISTINCT FROM '4' THEN RETURN public._escalas_verificar_anterior(p_equipe,p_regras); END IF;
 p_regras:=p_regras||jsonb_build_object('excecoes','{"2026-12-25":"Feriado nacional","2027-01-01":"Feriado nacional","2027-01-02":"Recesso remunerado"}'::jsonb,'pares',CASE WHEN jsonb_typeof(p_regras->'pares')='array' THEN p_regras->'pares' ELSE '[]'::jsonb END); cfg:=p_regras||jsonb_build_object('intervalo_minimo',30);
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
END $function$;

-- 2. Gerador: grupo 3 = sempre P2 (folga fixa na segunda).
CREATE OR REPLACE FUNCTION public._escalas_v4_equipe(p_inicio date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE m public.escalas_modelos; p jsonb; a jsonb; dias jsonb; e jsonb:='[]'; d jsonb; n int; g int; perfil text; tipo text; dt date; exc text; en int; sa int; bi int; bf int;
BEGIN
 SELECT * INTO STRICT m FROM escalas_modelos WHERE id='itv-5x2-42h-v4'; tipo:=_escalas_v4_tipo(p_inicio);
 FOR p IN SELECT * FROM jsonb_array_elements(m.participantes) LOOP
  IF p ? 'ate' AND p_inicio>(p->>'ate')::date THEN CONTINUE; END IF;
  g:=(p->>'grupo')::int;
  IF g IS NULL OR g NOT IN (0,1,2,3) THEN RAISE EXCEPTION 'Grupo de escala inválido para %', p->>'nome'; END IF;
  -- 0 = sempre P1 (folga fixa no sábado); 1 = P1 na semana A; 2 = P1 na semana B; 3 = sempre P2 (folga fixa na segunda)
  perfil:=CASE WHEN g=3 THEN 'P2' WHEN g=0 OR (g=1 AND tipo='A') OR (g=2 AND tipo='B') THEN CASE WHEN coalesce((p->>'aditivo')::boolean,false) THEN 'P1_aditivo' ELSE 'P1' END ELSE 'P2' END;
  dias:='[]';
  FOR n IN 0..6 LOOP
   a:=m.padroes->perfil->n; dt:=p_inicio+n; exc:=m.excecoes->>dt::text;
   IF a='null'::jsonb THEN d:=jsonb_build_object('folga',true,'entrada',NULL,'saida',NULL,'intervalo',0);
   ELSE en:=(a->>0)::int; sa:=(a->>1)::int; bi:=CASE WHEN n=5 THEN 660 ELSE 720 END; bf:=CASE WHEN n=5 THEN 690 ELSE 780 END;
    d:=jsonb_build_object('folga',false,'entrada',en,'saida',sa,'intervalo',bf-bi,'intervalo_inicio',bi,'intervalo_fim',bf);
   END IF;
   IF exc IS NOT NULL THEN d:=d||jsonb_build_object('excecao',exc,'abono_minutos',CASE WHEN a='null'::jsonb THEN 0 ELSE sa-en-(bf-bi) END); END IF;
   dias:=dias||jsonb_build_array(d);
  END LOOP;
  e:=e||jsonb_build_array((p-'ate'-'aditivo')||jsonb_build_object('meta',2520,'padrao',perfil,'dias',dias));
 END LOOP;
 RETURN e;
END $function$;

-- 3. Gerador de semanas: sem vaga automática "Motorista Grupo 2 – A DEFINIR".
CREATE OR REPLACE FUNCTION public._escalas_v4_gerar(p_ator uuid, p_ate date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE m public.escalas_modelos; s public.escalas_semanas; ini date; tipo text; r jsonb; e jsonb; v jsonb; v_vagas jsonb; out_rows jsonb:='[]'; msg text; old_sub text:=current_setting('request.jwt.claim.sub',true); old_claims text:=current_setting('request.jwt.claims',true);
BEGIN
 IF p_ator IS NULL OR NOT public.has_permission(p_ator,'escalas','administrar') OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=p_ator AND active AND status='ativo') THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
 IF p_ate IS NULL OR p_ate<date '2026-12-14' OR p_ate>date '2026-12-14'+730 THEN RAISE EXCEPTION 'Período inválido (máximo dois anos)'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('escalas:v4:gerar'));
 PERFORM set_config('request.jwt.claim.sub',p_ator::text,true); PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',p_ator,'role','authenticated')::text,true);
 SELECT * INTO STRICT m FROM escalas_modelos WHERE id='itv-5x2-42h-v4';
 ini:=m.vigencia;
 WHILE ini<=p_ate LOOP
  PERFORM pg_advisory_xact_lock(hashtext('escala:'||ini)); SELECT * INTO s FROM escalas_semanas WHERE inicio=ini FOR UPDATE;
  IF s.id IS NOT NULL AND (s.origem_modelo IS DISTINCT FROM m.id OR s.edicao_manual OR s.estado='publicada') THEN out_rows:=out_rows||jsonb_build_array(jsonb_build_object('inicio',ini,'tipo',_escalas_v4_tipo(ini),'estado',s.estado,'preservada',true)); ini:=ini+7; CONTINUE; END IF;
  tipo:=_escalas_v4_tipo(ini); v_vagas:='[]';
  IF s.id IS NULL THEN
   e:=_escalas_v4_equipe(ini); PERFORM escalas_salvar_rascunho(ini,e,NULL);
   SELECT regras INTO r FROM escalas_parametros WHERE id; r:=r||jsonb_build_object('semana_inicio',ini,'semana_tipo',tipo,'modelo_versao',4,'participantes',m.participantes,'excecoes',m.excecoes);
   UPDATE escalas_semanas SET regras=r,origem_modelo=m.id,semana_tipo=tipo,edicao_manual=false,vagas=v_vagas,justificativa=m.justificativa WHERE inicio=ini;
   SELECT * INTO s FROM escalas_semanas WHERE inicio=ini; v:=escalas_verificar(s.equipe,s.regras);
   UPDATE escalas_semanas SET estado=CASE WHEN jsonb_array_length(v->'erros')=0 THEN 'validada' ELSE 'rascunho' END,validacao=v WHERE id=s.id;
  END IF;
  SELECT * INTO s FROM escalas_semanas WHERE inicio=ini; msg:=NULL;
  BEGIN
   IF s.estado<>'validada' THEN RAISE EXCEPTION 'Corrija as inconsistências da jornada antes de publicar'; END IF;
   PERFORM escalas_publicar_confirmado(ini,s.revisao,m.justificativa);
  EXCEPTION WHEN OTHERS THEN msg:=SQLERRM;
  END;
  UPDATE escalas_semanas SET bloqueio_publicacao=msg,edicao_manual=false WHERE id=s.id;
  INSERT INTO audit_logs(user_id,module_key,action,new_value) VALUES(p_ator,'escalas','modelo_v4_gerar',jsonb_build_object('inicio',ini,'tipo',tipo,'bloqueio',msg,'vagas',v_vagas,'justificativa',m.justificativa,'timezone','America/Manaus'));
  SELECT * INTO s FROM escalas_semanas WHERE id=s.id;
  out_rows:=out_rows||jsonb_build_array(jsonb_build_object('inicio',ini,'tipo',tipo,'estado',s.estado,'bloqueio',msg)); ini:=ini+7;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true); PERFORM set_config('request.jwt.claims',coalesce(old_claims,'{}'),true);
 RETURN jsonb_build_object('semanas',out_rows);
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true); PERFORM set_config('request.jwt.claims',coalesce(old_claims,'{}'),true); RAISE;
END $function$;

-- 4. Participantes do modelo (padroes, excecoes e vigencia permanecem) e pares das regras gerais, com auditoria.
INSERT INTO public.audit_logs(user_id,module_key,action,old_value,new_value)
SELECT NULL,'escalas','modelo_v4_participantes',jsonb_build_object('participantes',m.participantes,'pares',(SELECT regras->'pares' FROM public.escalas_parametros WHERE id)),
 jsonb_build_object('motivo','Escala final aprovada: grupo 3 (folga fixa na segunda), sem regras fixas de pares e sem vaga de motorista','pares','[]'::jsonb)
FROM public.escalas_modelos m WHERE m.id='itv-5x2-42h-v4';

UPDATE public.escalas_modelos SET participantes='[
 {"nome":"Thiago Reis","funcao":"Gerente","colaborador_id":"9a16f815-909d-4c16-a733-6e608dfee813","grupo":0,"aditivo":true},
 {"nome":"Daniel","funcao":"Vendedor comercial","colaborador_id":"21013ead-ded8-4b18-abd0-02f0689fecd7","grupo":0,"aditivo":true},
 {"nome":"Miqueias","funcao":"Técnico","colaborador_id":"9e9e1193-de35-4e2b-9f5d-79cdab8afd68","grupo":0},
 {"nome":"Adriano","funcao":"Auxiliar Operacional","colaborador_id":"fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9","grupo":3},
 {"nome":"Ewerton","funcao":"Técnico","colaborador_id":"e3e6c61a-2556-494b-8f52-9fa72483934c","grupo":3,"desde":"2026-12-14"},
 {"nome":"Amaral","funcao":"Motorista entregador","colaborador_id":"97f95688-0527-4507-9c3f-a7881ba63ef7","grupo":2},
 {"nome":"Teylor","funcao":"Auxiliar Logístico","colaborador_id":"bb1a44ff-0c32-4179-9081-eb3afbe46ad6","grupo":1},
 {"nome":"Abias","funcao":"Motorista entregador","colaborador_id":"460ff1ae-77b7-4166-90b3-144d51470caa","grupo":1,"ate":"2026-12-31"}
]'::jsonb WHERE id='itv-5x2-42h-v4';

UPDATE public.escalas_parametros SET regras=regras||jsonb_build_object('pares','[]'::jsonb) WHERE id AND regras ? 'pares';