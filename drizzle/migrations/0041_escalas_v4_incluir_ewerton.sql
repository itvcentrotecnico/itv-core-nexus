UPDATE public.escalas_modelos SET participantes = participantes || jsonb_build_array(jsonb_build_object('nome','Ewerton','grupo',2,'funcao','Técnico','colaborador_id','e3e6c61a-2556-494b-8f52-9fa72483934c','desde','2026-12-14')), updated_at=now()
WHERE id='itv-5x2-42h-v4' AND NOT participantes @> '[{"colaborador_id":"e3e6c61a-2556-494b-8f52-9fa72483934c"}]';

ALTER TABLE public.escalas_semanas DISABLE TRIGGER escalas_v4_preservar_edicao;
DO $$
DECLARE s record; m public.escalas_modelos; v jsonb; r jsonb;
BEGIN
  SELECT * INTO m FROM public.escalas_modelos WHERE id='itv-5x2-42h-v4';
  FOR s IN SELECT * FROM public.escalas_semanas WHERE origem_modelo=m.id AND NOT edicao_manual AND estado<>'publicada' AND inicio>=date '2026-12-14' ORDER BY inicio LOOP
    r := s.regras || jsonb_build_object('participantes', m.participantes);
    UPDATE public.escalas_semanas SET equipe=public._escalas_v4_equipe(s.inicio), regras=r, revisao=revisao+1, updated_at=now() WHERE id=s.id;
    v := public.escalas_verificar(public._escalas_v4_equipe(s.inicio), r);
    UPDATE public.escalas_semanas SET validacao=v, estado=CASE WHEN jsonb_array_length(v->'erros')=0 THEN 'validada' ELSE 'rascunho' END WHERE id=s.id;
    INSERT INTO public.audit_logs(user_id,module_key,action,old_value,new_value)
    VALUES(m.autorizado_por,'escalas','modelo_v4_incluir_colaborador',jsonb_build_object('inicio',s.inicio,'revisao',s.revisao),
      jsonb_build_object('inicio',s.inicio,'colaborador','Ewerton da Silva Batista','grupo',2,'erros',v->'erros','timezone','America/Manaus'));
  END LOOP;
END $$;
ALTER TABLE public.escalas_semanas ENABLE TRIGGER escalas_v4_preservar_edicao;