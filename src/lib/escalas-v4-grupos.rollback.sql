-- Regression check for groups 0–3 and optional pair rules. Needs a privileged session (private functions); existing weeks are only read.
BEGIN;
DO $$
DECLARE a jsonb; b jsonb; r jsonb; v jsonb; h text; ator uuid; x jsonb;
 thiago text:='9a16f815-909d-4c16-a733-6e608dfee813'; daniel text:='21013ead-ded8-4b18-abd0-02f0689fecd7'; adriano text:='fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9';
BEGIN
 SELECT md5(string_agg(md5(s::text),'' ORDER BY s.id::text)) INTO h FROM public.escalas_semanas s;
 IF public._escalas_v4_tipo('2027-04-05')<>'A' OR public._escalas_v4_tipo('2027-03-29')<>'B' THEN RAISE EXCEPTION 'Tipos de semana inesperados'; END IF;
 a:=public._escalas_v4_equipe('2027-04-05'); b:=public._escalas_v4_equipe('2027-03-29');
 IF jsonb_array_length(a)<>7 OR EXISTS(SELECT 1 FROM jsonb_array_elements(a) e WHERE e->>'nome'='Abias') THEN RAISE EXCEPTION 'Abias deveria sair após 31/12/2026'; END IF;
 IF jsonb_array_length(public._escalas_v4_equipe('2026-12-28'))<>8 THEN RAISE EXCEPTION 'Abias deveria constar até 31/12/2026'; END IF;
 FOR x IN SELECT jsonb_build_object('n',e->>'nome','a',e->>'padrao','b',(SELECT f->>'padrao' FROM jsonb_array_elements(b) f WHERE f->>'colaborador_id'=e->>'colaborador_id')) FROM jsonb_array_elements(a) e LOOP
  IF (x->>'a')||'/'||(x->>'b') IS DISTINCT FROM (CASE x->>'n'
    WHEN 'Thiago Reis' THEN 'P1_aditivo/P1_aditivo' WHEN 'Daniel' THEN 'P1_aditivo/P1_aditivo' WHEN 'Miqueias' THEN 'P1/P1'
    WHEN 'Adriano' THEN 'P2/P2' WHEN 'Ewerton' THEN 'P2/P2'
    WHEN 'Amaral' THEN 'P2/P1' WHEN 'Teylor' THEN 'P1/P2' END) THEN RAISE EXCEPTION 'Padrão incorreto: %', x; END IF;
 END LOOP;
 -- grupo 3: segunda de folga, terça a sábado trabalhando
 SELECT e INTO x FROM jsonb_array_elements(a) e WHERE e->>'colaborador_id'=adriano;
 IF x->'dias'->0->>'folga'<>'true' OR EXISTS(SELECT 1 FROM generate_series(1,5) n WHERE x->'dias'->n->>'folga'<>'false') THEN RAISE EXCEPTION 'Grupo 3 deve folgar só na segunda'; END IF;
 SELECT regras||jsonb_build_object('modelo_versao',4,'participantes',m.participantes,'excecoes',m.excecoes) INTO r FROM public.escalas_parametros p, public.escalas_modelos m WHERE p.id AND m.id='itv-5x2-42h-v4';
 IF r->'pares'<>'[]'::jsonb THEN RAISE EXCEPTION 'Regras gerais ainda têm pares'; END IF;
 -- sem pares: semanas A e B geradas passam; sem a chave pares também
 v:=public.escalas_verificar(a,r||'{"semana_inicio":"2027-04-05","semana_tipo":"A"}'); IF jsonb_array_length(v->'erros')<>0 THEN RAISE EXCEPTION 'Semana A com erros: %', v->'erros'; END IF;
 v:=public.escalas_verificar(b,(r-'pares')||'{"semana_inicio":"2027-03-29","semana_tipo":"B"}'); IF jsonb_array_length(v->'erros')<>0 THEN RAISE EXCEPTION 'Semana B com erros: %', v->'erros'; END IF;
 -- pares só quando informados: Thiago e Daniel folgam juntos no sábado
 v:=public.escalas_verificar(a,r||jsonb_build_object('semana_inicio','2027-04-05','pares',jsonb_build_array(jsonb_build_array(thiago,daniel,'separadas'))));
 IF NOT v->'erros' @> '["Thiago Reis e Daniel: não podem folgar juntos."]' THEN RAISE EXCEPTION 'Par informado não foi conferido'; END IF;
 -- demais checagens seguem: 41h recusadas
 v:=public.escalas_verificar(jsonb_set(a,'{0,dias,1,entrada}','600'),r||'{"semana_inicio":"2027-04-05"}');
 IF jsonb_array_length(v->'erros')=0 THEN RAISE EXCEPTION 'Jornada diferente de 42h aceita'; END IF;
 -- semana nova sem vaga automática; semanas existentes intactas
 SELECT ur.user_id INTO ator FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.role='administrador' AND p.active AND p.status='ativo' LIMIT 1;
 PERFORM public._escalas_v4_gerar(ator,'2027-04-04');
 IF (SELECT vagas FROM public.escalas_semanas WHERE inicio='2027-03-29') IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Vaga automática criada'; END IF;
 IF (SELECT md5(string_agg(md5(s::text),'' ORDER BY s.id::text)) FROM public.escalas_semanas s WHERE inicio<'2027-03-29') IS DISTINCT FROM h THEN RAISE EXCEPTION 'Semana existente alterada'; END IF;
 RAISE NOTICE 'OK % semanas preservadas, hash %', (SELECT count(*) FROM public.escalas_semanas WHERE inicio<'2027-03-29'), h;
END $$;
ROLLBACK;
