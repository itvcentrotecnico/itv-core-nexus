-- Technical import, partial/batch payments and reversal. No users created.
BEGIN;
DO $$ DECLARE uid uuid; col uuid; comp uuid; cx uuid; ce uuid; cm uuid; pending uuid; banco uuid; r jsonb; pg uuid; total numeric(12,2); BEGIN
 SELECT ur.user_id INTO uid FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
 WHERE ur.role='administrador' AND p.active AND p.status='ativo' AND NOT EXISTS(SELECT 1 FROM colaboradores c WHERE c.user_id=ur.user_id) LIMIT 1;
 IF uid IS NULL THEN RAISE EXCEPTION 'Unlinked active admin required'; END IF;
 PERFORM set_config('request.jwt.claim.sub',uid::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 SELECT id INTO banco FROM public.contas_bancarias WHERE ativo LIMIT 1;
 SELECT id INTO cx FROM public.caixa_lancamentos WHERE data_lancamento BETWEEN '2026-12-01' AND '2026-12-31' LIMIT 1;
 INSERT INTO public.colaboradores(nome,status,tipo_vinculo,user_id,created_by) VALUES('ROLLBACK FOLHA TECNICO','ativo','PJ',uid,uid) RETURNING id INTO col;
 INSERT INTO public.folha_competencias(competencia,created_by) VALUES('2026-12-01',uid) RETURNING id INTO comp;
 INSERT INTO public.comissoes(data_referencia,os,tecnico_id,valor_final,valor_aprovado,status,created_by) VALUES('2026-12-07','ROLLBACK TECH',uid,25,25,'aprovada',uid) RETURNING id INTO cm;
 INSERT INTO public.comissoes_entrega(caixa_lancamento_id,os,entregador_id,tipo,status,created_by) VALUES(cx,'ROLLBACK',col,'entrega','validada',uid) RETURNING id INTO ce;
 INSERT INTO public.comissoes_entrega(caixa_lancamento_id,os,entregador_id,tipo,status,created_by) VALUES(cx,'ROLLBACK',col,'entrega_avaliacao','pendente_validacao',uid) RETURNING id INTO pending;
 BEGIN
   UPDATE public.comissoes_entrega SET status='paga' WHERE id=pending;
   RAISE EXCEPTION 'TRIGGER DID NOT BLOCK';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='TRIGGER DID NOT BLOCK' THEN RAISE; END IF;
 END;
 r:=public.folha_reimportar(comp);
 IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Import failed: %',r; END IF;
 IF (SELECT count(*) FROM public.folha_lancamentos WHERE referencia_id=cm AND origem='comissao_tecnica')<>1 THEN RAISE EXCEPTION 'Technical commission import incorrect'; END IF;
 r:=public.folha_reimportar(comp);
 IF (SELECT count(*) FROM public.folha_lancamentos WHERE referencia_id=cm)<>1 THEN RAISE EXCEPTION 'Technical duplicate'; END IF;
 r:=public.folha_aprovar(comp); total:=public.folha_item_total(comp,col);
 r:=public.folha_registrar_pagamento(comp,col,'2026-12-07',1,NULL,'Parcial',NULL,banco);
 IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Partial payment failed: %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM comissoes WHERE id=cm AND status='aprovada') OR NOT EXISTS(SELECT 1 FROM comissoes_entrega WHERE id=ce AND status='validada') THEN RAISE EXCEPTION 'Partial payment prematurely settled commissions'; END IF;
 r:=public.folha_pagar_lote(comp,ARRAY[col],NULL,'2026-12-07','Lote',banco,'folha/2026-12/teste.pdf');
 IF NOT (r->>'ok')::boolean OR (r->>'pagos')::int<>1 THEN RAISE EXCEPTION 'Batch payment failed: %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM comissoes WHERE id=cm AND status='paga') OR NOT EXISTS(SELECT 1 FROM comissoes_entrega WHERE id=ce AND status='paga') THEN RAISE EXCEPTION 'Full payment did not settle commissions'; END IF;
 IF (SELECT sum(valor) FROM folha_pagamentos WHERE competencia_id=comp AND colaborador_id=col)<>total THEN RAISE EXCEPTION 'Batch total incorrect'; END IF;
 SELECT id INTO pg FROM folha_pagamentos WHERE competencia_id=comp AND colaborador_id=col AND comprovante_path='folha/2026-12/teste.pdf';
 r:=public.folha_estornar_pagamento(pg,'Teste revertido');
 IF NOT (r->>'ok')::boolean THEN RAISE EXCEPTION 'Reverse failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM comissoes WHERE id=cm AND status='aprovada') OR NOT EXISTS(SELECT 1 FROM comissoes_entrega WHERE id=ce AND status='validada') THEN RAISE EXCEPTION 'Commission reversal failed'; END IF;
END $$;
ROLLBACK;
SELECT jsonb_build_object('tecnicos_lote_parcial_estorno',true,'avaliacao_aguardando_bloqueada',true,'fixtures',(SELECT count(*) FROM colaboradores WHERE nome='ROLLBACK FOLHA TECNICO'),'competencias',(SELECT count(*) FROM folha_competencias)) resultado;