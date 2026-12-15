-- Teste do lançamento rápido de comissão paga. Todos os registros são desfeitos.
BEGIN;
DO $$
DECLARE
  uid uuid;
  admin_uid uuid;
  banco uuid;
  forma uuid;
  comp uuid;
  reg uuid;
  pag uuid;
  pag2 uuid;
  tipo_salario uuid;
  tecnico uuid;
  financeiro_colab uuid;
  r jsonb;
  colaborador uuid;
  i int;
  grupos text[] := ARRAY['Gerência','Técnicos','Motoristas','Vendedores'];
  cargos text[] := ARRAY['Gerente','Técnico','Motorista / Entregador','Especialista de Vendas'];
BEGIN
  SELECT ur.user_id INTO uid
  FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
  WHERE ur.role='adm_financeiro' AND p.active AND p.status='ativo'
  ORDER BY ur.user_id LIMIT 1;
  SELECT ur.user_id INTO admin_uid
  FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
  WHERE ur.role='administrador' AND p.active AND p.status='ativo'
  ORDER BY ur.user_id LIMIT 1;
  IF uid IS NULL OR admin_uid IS NULL THEN RAISE EXCEPTION 'Perfis ativos de Financeiro e Administrador necessários'; END IF;
  PERFORM set_config('request.jwt.claim.sub',uid::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
  SELECT id INTO banco FROM public.contas_bancarias WHERE ativo ORDER BY nome LIMIT 1;
  SELECT id INTO forma FROM public.formas_pagamento WHERE ativo ORDER BY ordem LIMIT 1;
  IF banco IS NULL OR forma IS NULL THEN RAISE EXCEPTION 'Conta e forma ativas necessárias'; END IF;

  FOR i IN 1..4 LOOP
    INSERT INTO public.colaboradores(nome,status,tipo_vinculo,cargo_id,setor_id,created_by)
    SELECT 'ROLLBACK COMISSAO '||grupos[i],'ativo','PJ',ca.id,ca.setor_id,uid
    FROM public.cargos ca WHERE ca.nome=cargos[i] ORDER BY ca.ordem LIMIT 1
    RETURNING id INTO colaborador;
    IF i=2 THEN tecnico:=colaborador; END IF;
    reg:=gen_random_uuid();
    r:=public.folha_comissao_paga_registrar(reg,colaborador,'2099-01-01','2099-01-15',i*100,'Teste '||grupos[i],forma,'Sem dados reais',NULL,banco);
    IF NOT coalesce((r->>'ok')::boolean,false) OR r->>'equipe'<>grupos[i] THEN
      RAISE EXCEPTION 'Falha no grupo %: %',grupos[i],r;
    END IF;
    IF i=1 THEN pag:=r.id; END IF;
  END LOOP;

  SELECT id INTO comp FROM public.folha_competencias WHERE competencia='2099-01-01';
  IF comp IS NULL OR (SELECT count(*) FROM public.folha_lancamentos WHERE competencia_id=comp AND origem='comissao_paga_manual')<>4 THEN
    RAISE EXCEPTION 'Quatro comissões manuais não foram preservadas';
  END IF;
  IF (SELECT count(*) FROM public.folha_lancamentos WHERE competencia_id=comp AND origem='salario')<>0 THEN
    RAISE EXCEPTION 'O atalho importou salários indevidamente';
  END IF;
  IF (SELECT sum(valor) FROM public.folha_pagamentos WHERE competencia_id=comp)<>1000 THEN
    RAISE EXCEPTION 'Total pago incorreto';
  END IF;

  -- Repetir a mesma operação devolve o pagamento original, sem duplicar.
  SELECT colaborador_id INTO colaborador FROM public.folha_pagamentos WHERE id=pag;
  SELECT lancamento_id INTO reg FROM public.folha_pagamentos WHERE id=pag;
  r:=public.folha_comissao_paga_registrar(reg,colaborador,'2099-01-01','2099-01-15',100,'Teste Gerência',forma,'Sem dados reais',NULL,banco);
  pag2:=r.id;
  IF NOT coalesce((r->>'ok')::boolean,false) OR NOT coalesce((r->>'idempotente')::boolean,false) OR pag2<>pag THEN
    RAISE EXCEPTION 'Idempotência falhou: %',r;
  END IF;
  IF (SELECT count(*) FROM public.folha_pagamentos WHERE competencia_id=comp)<>4 THEN
    RAISE EXCEPTION 'Repetição duplicou pagamento';
  END IF;

  -- O próprio Financeiro não é uma das equipes beneficiárias.
  SELECT c.id INTO financeiro_colab FROM public.colaboradores c JOIN public.cargos ca ON ca.id=c.cargo_id
  WHERE ca.nome='Financeiro' AND c.status='ativo' LIMIT 1;
  IF financeiro_colab IS NOT NULL THEN
    r:=public.folha_comissao_paga_registrar(gen_random_uuid(),financeiro_colab,'2099-01-01','2099-01-15',50,'Fora do escopo',forma,NULL,NULL,banco);
    IF coalesce((r->>'ok')::boolean,false) OR r->>'code'<>'COLABORADOR_FORA_DAS_EQUIPES' THEN
      RAISE EXCEPTION 'Equipe fora do escopo foi aceita: %',r;
    END IF;
  END IF;

  -- Pagamentos reais entram no DRE mesmo antes da aprovação da folha completa.
  r:=public.dre_gerencial('2099-01-01','2099-01-31');
  IF (r->>'folha_gerencial')::numeric<>1000 THEN RAISE EXCEPTION 'DRE não reconheceu pagamentos: %',r; END IF;

  -- Complementar a folha depois não mantém o colaborador quitado com saldo em aberto.
  SELECT id INTO tipo_salario FROM public.folha_tipos_lancamento WHERE nome='Salário';
  INSERT INTO public.folha_lancamentos(competencia_id,colaborador_id,tipo_lancamento_id,natureza,descricao,valor,origem,created_by)
  VALUES(comp,tecnico,tipo_salario,'provento','Salário temporário',1000,'salario',uid);
  IF NOT EXISTS(SELECT 1 FROM public.folha_colaboradores WHERE competencia_id=comp AND colaborador_id=tecnico AND status='parcialmente_pago') THEN
    RAISE EXCEPTION 'Novo salário não recalculou a situação do colaborador';
  END IF;

  -- A abertura posterior complementa a mesma competência sem apagar as comissões.
  INSERT INTO public.colaborador_salarios(colaborador_id,valor,inicio_vigencia,motivo,created_by)
  SELECT c.id,1,'2099-01-01','ROLLBACK teste',uid
  FROM public.colaboradores c
  WHERE c.status IN ('ativo','ferias') AND c.tipo_vinculo='CLT'
    AND NOT EXISTS(SELECT 1 FROM public.colaborador_salarios s WHERE s.colaborador_id=c.id AND s.inicio_vigencia<='2099-01-31' AND (s.fim_vigencia IS NULL OR s.fim_vigencia>='2099-01-01'));
  r:=public.folha_abrir_competencia('2099-01-01',NULL,true);
  IF NOT coalesce((r->>'ok')::boolean,false) OR NOT coalesce((r->>'existente')::boolean,false) THEN
    RAISE EXCEPTION 'Complementação da competência falhou: %',r;
  END IF;
  IF (SELECT count(*) FROM public.folha_lancamentos WHERE competencia_id=comp AND origem='comissao_paga_manual')<>4 THEN
    RAISE EXCEPTION 'Complementação apagou ou duplicou comissões';
  END IF;

  -- Competência fechada continua protegida.
  INSERT INTO public.folha_competencias(competencia,status,created_by) VALUES('2099-02-01','fechada',uid);
  r:=public.folha_comissao_paga_registrar(gen_random_uuid(),tecnico,'2099-02-01','2099-02-15',10,'Bloqueio',forma,NULL,NULL,banco);
  IF coalesce((r->>'ok')::boolean,false) OR r->>'code'<>'COMPETENCIA_FECHADA' THEN
    RAISE EXCEPTION 'Competência fechada aceitou lançamento: %',r;
  END IF;

  -- Sem sessão, nenhum lançamento é permitido.
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims','{}',true);
  r:=public.folha_comissao_paga_registrar(gen_random_uuid(),tecnico,'2099-01-01','2099-01-15',10,'Sem sessão',forma,NULL,NULL,banco);
  IF coalesce((r->>'ok')::boolean,false) OR r->>'code'<>'NAO_AUTENTICADO' THEN
    RAISE EXCEPTION 'Chamada sem sessão foi aceita: %',r;
  END IF;

  -- Estorno preserva o original e liga o movimento reverso à mesma comissão.
  PERFORM set_config('request.jwt.claim.sub',admin_uid::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',admin_uid,'role','authenticated')::text,true);
  r:=public.folha_estornar_pagamento(pag,'Teste de estorno revertido');
  IF NOT coalesce((r->>'ok')::boolean,false) THEN RAISE EXCEPTION 'Estorno falhou: %',r; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.folha_pagamentos p JOIN public.folha_pagamentos original ON original.id=p.estorno_de_id
    WHERE p.estorno_de_id=pag AND p.valor=-100 AND p.lancamento_id=original.lancamento_id) THEN
    RAISE EXCEPTION 'Estorno não preservou o vínculo da comissão';
  END IF;
  r:=public.dre_gerencial('2099-01-01','2099-01-31');
  IF (r->>'folha_gerencial')::numeric<>900 THEN RAISE EXCEPTION 'DRE não abateu estorno: %',r; END IF;
END;
$$;
ROLLBACK;
SELECT jsonb_build_object(
  'quatro_equipes',true,
  'sem_duplicidade',true,
  'competencia_posterior',true,
  'competencia_fechada_bloqueada',true,
  'sem_sessao_bloqueado',true,
  'estorno_preservado',true,
  'registros_temporarios',(SELECT count(*) FROM public.colaboradores WHERE nome LIKE 'ROLLBACK COMISSAO %'),
  'competencias_temporarias',(SELECT count(*) FROM public.folha_competencias WHERE competencia BETWEEN '2099-01-01' AND '2099-02-01')
) AS resultado;
