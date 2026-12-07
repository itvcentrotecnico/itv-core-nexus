CREATE OR REPLACE FUNCTION public._escalas_v4_manual() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF OLD.origem_modelo IS NOT NULL AND (NEW.equipe IS DISTINCT FROM OLD.equipe OR NEW.regras IS DISTINCT FROM OLD.regras OR (OLD.estado IN ('validada','publicada') AND NEW.estado='rascunho')) THEN NEW.edicao_manual:=true; END IF;
 RETURN NEW;
END $$;
DO $body$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.escalas_verificar(jsonb,jsonb)'::regprocedure) INTO def;
 def:=replace(def,$s$ cfg:=p_regras||jsonb_build_object('intervalo_minimo',30);$s$,$s$ p_regras:=p_regras||jsonb_build_object('excecoes','{"2026-12-25":"Feriado nacional","2027-01-01":"Feriado nacional","2027-01-02":"Recesso remunerado"}'::jsonb,'pares','[["fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9","21013ead-ded8-4b18-abd0-02f0689fecd7","separadas"],["9a16f815-909d-4c16-a733-6e608dfee813","21013ead-ded8-4b18-abd0-02f0689fecd7","separadas"],["97f95688-0527-4507-9c3f-a7881ba63ef7","bb1a44ff-0c32-4179-9081-eb3afbe46ad6","juntas"],["460ff1ae-77b7-4166-90b3-144d51470caa","fd8c3ffd-4644-4ed0-92b4-35a33a37dcb9","juntas"]]'::jsonb); cfg:=p_regras||jsonb_build_object('intervalo_minimo',30);$s$);
 EXECUTE def;
END $body$;