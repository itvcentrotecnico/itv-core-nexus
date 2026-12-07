DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public._escalas_verificar_anterior(jsonb,jsonb)'::regprocedure) INTO def;
 def:=replace(def,'FOR t IN ab..fe LOOP','FOR t IN ab..fe BY 15 LOOP');
 EXECUTE def;
END $$;