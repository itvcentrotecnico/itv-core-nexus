CREATE TABLE public.escalas_modelos (
 id text PRIMARY KEY, vigencia date NOT NULL, participantes jsonb NOT NULL, padroes jsonb NOT NULL, excecoes jsonb NOT NULL, justificativa text NOT NULL, ativo boolean NOT NULL DEFAULT false, autorizado_por uuid REFERENCES public.profiles(id), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.escalas_modelos TO authenticated;
GRANT ALL ON public.escalas_modelos TO service_role;
ALTER TABLE public.escalas_modelos ENABLE ROW LEVEL SECURITY;
CREATE POLICY escalas_modelos_gestao ON public.escalas_modelos FOR SELECT TO authenticated USING(public.has_permission(auth.uid(),'escalas','administrar'));
ALTER TABLE public.escalas_semanas ADD COLUMN origem_modelo text REFERENCES public.escalas_modelos(id), ADD COLUMN semana_tipo text CHECK(semana_tipo IN ('A','B')), ADD COLUMN edicao_manual boolean NOT NULL DEFAULT true, ADD COLUMN vagas jsonb NOT NULL DEFAULT '[]', ADD COLUMN bloqueio_publicacao text;
ALTER TABLE public.escalas_versoes ADD COLUMN vagas jsonb NOT NULL DEFAULT '[]';
INSERT INTO public.escalas_modelos(id,vigencia,participantes,padroes,excecoes,justificativa) VALUES (
 'itv-5x2-42h-v4','2026-12-14',
 '[{"colaborador_id":"21013ead-ded8-4b18-abd0-02f0689fecd7","nome":"Daniel","funcao":"Vendedor comercial","grupo":1,"aditivo":true},{"colaborador_id":"97f95688-0527-4507-9c3f-a7881ba63ef7","nome":"Amaral","funcao":"Motorista entregador","grupo":1},{"colaborador_id":"bb1a44ff-0c32-4179-9081-eb3afbe46ad6","nome":"Teylor","funcao":"Auxiliar Logístico","grupo":1},{"colaborador_id":"9a16f815-909d-4c16-a733-6e608dfee813","nome":"Thiago Reis","funcao":"Gerente","grupo":2,"aditivo":true},{"colaborador_id":"460ff1ae-77b7-4166-90b3-144d51470caa","nome":"Abias","funcao":"Motorista entregador","grupo":2,"ate":"2026-12-31"},{"colaborador_id":"fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9","nome":"Adriano","funcao":"Auxiliar Operacional","grupo":2},{"colaborador_id":"9e9e1193-de35-4e2b-9f5d-79cdab8afd68","nome":"Miqueias","funcao":"Técnico","grupo":0}]',
 '{"P1":[[480,1020],[540,1080],[480,1080],[540,1080],[480,1080],null,null],"P1_aditivo":[[480,1080],[540,1080],[540,1080],[540,1080],[480,1080],null,null],"P2":[null,[480,1080],[480,1080],[480,1080],[480,1080],[480,870],null]}',
 '{"2026-12-25":"Feriado nacional","2027-01-01":"Feriado nacional","2027-01-02":"Recesso remunerado"}',
 'Escala 5x2 42h — versão 4 (EC 141/2026), vigência 14/12/2026');
CREATE FUNCTION public._escalas_v4_tipo(p_inicio date) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN ((p_inicio-date '2026-12-14')/7)%2=0 THEN 'A' ELSE 'B' END $$;
REVOKE ALL ON FUNCTION public._escalas_v4_tipo(date) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public._escalas_v4_equipe(p_inicio date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.escalas_modelos; p jsonb; a jsonb; dias jsonb; e jsonb:='[]'; d jsonb; n int; perfil text; tipo text; dt date; exc text; en int; sa int; bi int; bf int;
BEGIN
 SELECT * INTO STRICT m FROM escalas_modelos WHERE id='itv-5x2-42h-v4'; tipo:=_escalas_v4_tipo(p_inicio);
 FOR p IN SELECT * FROM jsonb_array_elements(m.participantes) LOOP
  IF p ? 'ate' AND p_inicio>(p->>'ate')::date THEN CONTINUE; END IF;
  perfil:=CASE WHEN (p->>'grupo')::int=0 OR ((p->>'grupo')::int=1 AND tipo='A') OR ((p->>'grupo')::int=2 AND tipo='B') THEN CASE WHEN coalesce((p->>'aditivo')::boolean,false) THEN 'P1_aditivo' ELSE 'P1' END ELSE 'P2' END;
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
END $$;
REVOKE ALL ON FUNCTION public._escalas_v4_equipe(date) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public._escalas_v4_manual() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF OLD.origem_modelo IS NOT NULL AND (NEW.equipe IS DISTINCT FROM OLD.equipe OR NEW.regras IS DISTINCT FROM OLD.regras OR (OLD.estado='publicada' AND NEW.estado='rascunho')) THEN NEW.edicao_manual:=true; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public._escalas_v4_manual() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER escalas_v4_preservar_edicao BEFORE UPDATE ON public.escalas_semanas FOR EACH ROW EXECUTE FUNCTION public._escalas_v4_manual();
CREATE FUNCTION public._escalas_v4_gerar(p_ator uuid,p_ate date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.escalas_modelos; s public.escalas_semanas; ini date; tipo text; r jsonb; e jsonb; v jsonb; vagas jsonb; out_rows jsonb:='[]'; msg text; old_sub text:=current_setting('request.jwt.claim.sub',true); old_claims text:=current_setting('request.jwt.claims',true);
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
  tipo:=_escalas_v4_tipo(ini); vagas:='[]';
  IF ini>date '2026-12-31' THEN vagas:=jsonb_build_array(jsonb_build_object('nome','A DEFINIR','funcao','Motorista Grupo 2','dia',CASE WHEN tipo='B' THEN 0 ELSE 5 END,'motivo','Substituição de Abias após 31/12/2026')); END IF;
  IF s.id IS NULL THEN
   e:=_escalas_v4_equipe(ini); PERFORM escalas_salvar_rascunho(ini,e,NULL);
   SELECT regras INTO r FROM escalas_parametros WHERE id; r:=r||jsonb_build_object('semana_inicio',ini,'semana_tipo',tipo,'modelo_versao',4,'participantes',m.participantes,'excecoes',m.excecoes);
   UPDATE escalas_semanas SET regras=r,origem_modelo=m.id,semana_tipo=tipo,edicao_manual=false,vagas=vagas,justificativa=m.justificativa WHERE inicio=ini;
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
  INSERT INTO audit_logs(user_id,module_key,action,new_value) VALUES(p_ator,'escalas','modelo_v4_gerar',jsonb_build_object('inicio',ini,'tipo',tipo,'bloqueio',msg,'vagas',vagas,'justificativa',m.justificativa,'timezone','America/Manaus'));
  SELECT * INTO s FROM escalas_semanas WHERE id=s.id;
  out_rows:=out_rows||jsonb_build_array(jsonb_build_object('inicio',ini,'tipo',tipo,'estado',s.estado,'bloqueio',msg)); ini:=ini+7;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true); PERFORM set_config('request.jwt.claims',coalesce(old_claims,'{}'),true);
 RETURN jsonb_build_object('semanas',out_rows);
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true); PERFORM set_config('request.jwt.claims',coalesce(old_claims,'{}'),true); RAISE;
END $$;
REVOKE ALL ON FUNCTION public._escalas_v4_gerar(uuid,date) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.escalas_v4_gerar(p_ate date DEFAULT '2027-03-28') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'escalas','administrar') THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
 r:=_escalas_v4_gerar(auth.uid(),p_ate);
 UPDATE escalas_modelos SET ativo=true,autorizado_por=auth.uid(),updated_at=now() WHERE id='itv-5x2-42h-v4';
 INSERT INTO audit_logs(user_id,module_key,action,new_value) VALUES(auth.uid(),'escalas','autorizar_modelo_v4',jsonb_build_object('ate',p_ate,'justificativa','Escala 5x2 42h — versão 4 (EC 141/2026), vigência 14/12/2026'));
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.escalas_v4_gerar(date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.escalas_v4_gerar(date) TO authenticated,service_role;
CREATE FUNCTION public.escalas_v4_rolagem() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.escalas_modelos; hoje date:=(now() AT TIME ZONE 'America/Manaus')::date; segunda date;
BEGIN
 SELECT * INTO m FROM escalas_modelos WHERE id='itv-5x2-42h-v4' AND ativo;
 IF m.id IS NULL THEN RETURN jsonb_build_object('ativo',false); END IF;
 segunda:=hoje-(extract(isodow FROM hoje)::int-1);
 RETURN _escalas_v4_gerar(m.autorizado_por,greatest(date '2027-03-28',segunda+56));
END $$;
REVOKE ALL ON FUNCTION public.escalas_v4_rolagem() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.escalas_v4_rolagem() TO service_role;
CREATE FUNCTION public.escalas_v4_painel() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(),'escalas','administrar') THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
 RETURN jsonb_build_object('modelo',(SELECT to_jsonb(m) FROM escalas_modelos m WHERE id='itv-5x2-42h-v4'),'semanas',coalesce((SELECT jsonb_agg(jsonb_build_object('inicio',s.inicio,'tipo',s.semana_tipo,'estado',s.estado,'manual',s.edicao_manual,'bloqueio',s.bloqueio_publicacao) ORDER BY s.inicio) FROM escalas_semanas s WHERE s.origem_modelo='itv-5x2-42h-v4'),'[]'));
END $$;
REVOKE ALL ON FUNCTION public.escalas_v4_painel() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.escalas_v4_painel() TO authenticated,service_role;