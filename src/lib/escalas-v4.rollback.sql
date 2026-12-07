-- Regression check: run in a disposable transaction; production weeks are only read.
BEGIN;
SELECT set_config('request.jwt.claim.sub','d817de41-426f-412b-87b9-dc2f25385bb6',true);
DO $$
DECLARE sid uuid; rev int; e jsonb; a jsonb; b jsonb; antes int;
BEGIN
 SELECT count(*) INTO antes FROM public.escalas_semanas;
 PERFORM public.escalas_v4_gerar('2027-03-28');
 IF (SELECT count(*) FROM public.escalas_semanas)<>antes THEN RAISE EXCEPTION 'Duplicação'; END IF;
 IF EXISTS(SELECT 1 FROM public.escalas_semanas WHERE inicio='2027-03-29') THEN RAISE EXCEPTION 'Semana teste existe: use outra data futura vazia'; END IF;
 PERFORM public.escalas_v4_gerar('2027-04-04');
 SELECT id,revisao,equipe INTO sid,rev,e FROM public.escalas_semanas WHERE inicio='2027-03-29';
 PERFORM public.escalas_gravar('editar','2027-03-29',rev,NULL,NULL,false);
 SELECT revisao INTO rev FROM public.escalas_semanas WHERE id=sid;
 e:=jsonb_set(e,'{0,dias,1,entrada}','540');
 PERFORM public.escalas_salvar_rascunho('2027-03-29',e,rev);
 SELECT jsonb_build_object('manual',edicao_manual,'estado',estado,'equipe',equipe) INTO a FROM public.escalas_semanas WHERE id=sid;
 PERFORM public.escalas_v4_gerar('2027-04-04');
 SELECT jsonb_build_object('manual',edicao_manual,'estado',estado,'equipe',equipe) INTO b FROM public.escalas_semanas WHERE id=sid;
 IF a IS DISTINCT FROM b OR a->>'manual'<>'true' THEN RAISE EXCEPTION 'Edição sobrescrita'; END IF;
 SELECT revisao INTO rev FROM public.escalas_semanas WHERE id=sid;
 PERFORM public.escalas_gravar('validar','2027-03-29',rev,NULL,NULL,false);
 IF EXISTS(SELECT 1 FROM public.escalas_semanas WHERE id=sid AND jsonb_array_length(validacao->'erros')=0) THEN RAISE EXCEPTION '41h aceitas'; END IF;
 PERFORM set_config('request.jwt.claim.sub','caed50d8-e252-4811-802a-90be76d20618',true);
 BEGIN
  PERFORM public.escalas_v4_gerar('2027-03-28'); RAISE EXCEPTION 'TESTE: vendedor autorizado';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Acesso não autorizado' THEN RAISE; END IF; END;
 PERFORM set_config('request.jwt.claim.sub','',true);
 BEGIN
  PERFORM public.escalas_v4_gerar('2027-03-28'); RAISE EXCEPTION 'TESTE: anônimo autorizado';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Acesso não autorizado' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
