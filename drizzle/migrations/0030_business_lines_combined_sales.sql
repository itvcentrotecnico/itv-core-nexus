ALTER TABLE public.caixa_lancamentos ADD COLUMN venda_id uuid, ADD COLUMN custo_mercadoria numeric(12,2), ADD COLUMN estoque_item_id uuid REFERENCES public.estoque_itens(id);
ALTER TABLE public.caixa_pagamentos ADD COLUMN venda_pagamento_ordem integer;
ALTER TABLE public.despesas ADD COLUMN linha_negocio text;
ALTER TABLE public.metas_empresa ADD COLUMN linha_negocio public.grupo_receita;
CREATE INDEX caixa_lancamentos_venda_idx ON public.caixa_lancamentos(venda_id) WHERE venda_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.receita_descricao_alerta(p_grupo public.grupo_receita,p_descricao text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN p_grupo='servicos' AND lower(coalesce(p_descricao,'')) ~ '\m(controle|controles|suporte|suportes|antena|antenas|cabo|cabos)\M' THEN 'A descrição sugere um acessório. Separe o acessório do serviço em outro item.' WHEN p_grupo='acessorios' AND lower(coalesce(p_descricao,'')) ~ '\m(kit|kits|placa|placas|tela|telas)\M' THEN 'A descrição sugere peça ou insumo de Serviço, não Acessório.' END
$$;
CREATE OR REPLACE FUNCTION public.caixa_linha_validar() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE g public.grupo_receita; alerta text;
BEGIN
 IF TG_OP='UPDATE' AND NEW.tipo_receita_id IS NOT DISTINCT FROM OLD.tipo_receita_id AND NEW.descricao IS NOT DISTINCT FROM OLD.descricao AND NEW.grupo_receita IS NOT DISTINCT FROM OLD.grupo_receita THEN RETURN NEW; END IF;
 SELECT grupo_receita INTO g FROM public.tipos_receita WHERE id=NEW.tipo_receita_id;
 IF NEW.liquida_conta_receber_id IS NOT NULL THEN RETURN NEW; END IF;
 IF g IS NULL THEN
   IF EXISTS(SELECT 1 FROM public.tipos_receita WHERE id=NEW.tipo_receita_id AND nome='Recebimento de Conta a Receber') THEN RETURN NEW; END IF;
   RAISE EXCEPTION 'Todo item de venda precisa de uma linha de negócio.';
 END IF;
 IF NEW.grupo_receita IS DISTINCT FROM g THEN RAISE EXCEPTION 'Tipo incompatível com a linha de negócio.'; END IF;
 alerta:=public.receita_descricao_alerta(g,NEW.descricao);
 IF alerta IS NOT NULL THEN RAISE EXCEPTION '%',alerta; END IF;
 IF NEW.custo_mercadoria<0 OR (g='servicos' AND NEW.custo_mercadoria IS NOT NULL) THEN RAISE EXCEPTION 'Custo de mercadoria é exclusivo de TVs e Acessórios e não pode ser negativo.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_caixa_linha_validar BEFORE INSERT OR UPDATE ON public.caixa_lancamentos FOR EACH ROW EXECUTE FUNCTION public.caixa_linha_validar();
CREATE OR REPLACE FUNCTION public.comissao_entrega_linha_validar() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.caixa_lancamentos WHERE id=NEW.caixa_lancamento_id AND grupo_receita='servicos') THEN RAISE EXCEPTION 'Comissão de entrega pertence somente a Serviços.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER comissao_entrega_linha_validar BEFORE INSERT ON public.comissoes_entrega FOR EACH ROW EXECUTE FUNCTION public.comissao_entrega_linha_validar();
DO $$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.caixa_pagamentos_gravar(uuid,date,jsonb,uuid)'::regprocedure);
 d:=replace(d,'taxa_definida_por, taxa_definida_em','taxa_definida_por, taxa_definida_em, venda_pagamento_ordem');
 d:=replace(d,'case when v_origem = ''manual'' then now() end','case when v_origem = ''manual'' then now() end, (v_pg->>''venda_pagamento_ordem'')::integer');
 IF position('venda_pagamento_ordem' in d)=0 THEN RAISE EXCEPTION 'Payment definition changed'; END IF;
 EXECUTE d;
END $$;
CREATE OR REPLACE FUNCTION public.caixa_registrar_venda(p_venda jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); venda uuid:=gen_random_uuid(); itens jsonb:=p_venda->'itens'; pagamentos jsonb:=p_venda->'pagamentos'; item jsonb; pg jsonb; r jsonb; falha jsonb; ids uuid[]:=ARRAY[]::uuid[]; saldos numeric[]:=ARRAY[]::numeric[]; pesos numeric[]:=ARRAY[]::numeric[]; matriz jsonb[]:=ARRAY[]::jsonb[]; n int; m int; i int; j int; k int; maior int:=1; total numeric(12,2):=0; soma numeric(12,2); restante numeric(12,2); quota numeric(12,2); valor numeric(12,2); bruto numeric(12,2); desconto numeric(12,2); g public.grupo_receita; tipo uuid; data_venda date:=(p_venda->>'data')::date; id uuid; servico uuid; t record; ajuste numeric(12,2); pgid uuid;
BEGIN
 IF uid IS NULL OR NOT public.has_permission(uid,'caixa','criar') THEN RETURN jsonb_build_object('ok',false,'code','SEM_PERMISSAO','message','Sem permissão para registrar a venda.'); END IF;
 IF jsonb_typeof(itens) IS DISTINCT FROM 'array' OR jsonb_array_length(itens)=0 THEN RETURN jsonb_build_object('ok',false,'message','Adicione ao menos um item.'); END IF;
 n:=jsonb_array_length(itens);
 IF n>50 THEN RETURN jsonb_build_object('ok',false,'message','Máximo de 50 itens por venda.'); END IF;
 FOR i IN 1..n LOOP
   item:=itens->(i-1); tipo:=(item->>'tipo_receita_id')::uuid;
   SELECT grupo_receita INTO g FROM public.tipos_receita WHERE id=tipo AND ativo;
   IF g IS NULL OR g::text IS DISTINCT FROM item->>'grupo_receita' THEN RETURN jsonb_build_object('ok',false,'message','Escolha um tipo pertencente à linha de cada item.'); END IF;
   IF public.receita_descricao_alerta(g,item->>'descricao') IS NOT NULL THEN RETURN jsonb_build_object('ok',false,'message',public.receita_descricao_alerta(g,item->>'descricao')); END IF;
   bruto:=round((item->>'valor_bruto')::numeric,2); desconto:=round(coalesce((item->>'desconto')::numeric,0),2);
   IF bruto IS NULL OR bruto<=0 OR desconto<0 OR desconto>=bruto THEN RETURN jsonb_build_object('ok',false,'message','Cada item precisa de valor final positivo e desconto válido.'); END IF;
   IF (item->>'custo_mercadoria')::numeric<0 OR (g='servicos' AND nullif(item->>'custo_mercadoria','') IS NOT NULL) THEN RETURN jsonb_build_object('ok',false,'message','Custo de mercadoria inválido para esta linha.'); END IF;
   saldos[i]:=bruto-desconto; pesos[i]:=saldos[i]; matriz[i]:='[]'::jsonb; total:=total+saldos[i];
   IF saldos[i]>saldos[maior] THEN maior:=i; END IF;
 END LOOP;
 IF p_venda->>'condicao'='faturado' THEN
   SELECT coalesce(jsonb_agg(b || jsonb_build_object('forma_pagamento_id',(SELECT id FROM public.formas_pagamento WHERE nome='Boleto' AND ativo LIMIT 1))), '[]') INTO pagamentos FROM jsonb_array_elements(p_venda->'boletos') b;
 END IF;
 IF jsonb_typeof(pagamentos) IS DISTINCT FROM 'array' OR jsonb_array_length(pagamentos)=0 THEN RETURN jsonb_build_object('ok',false,'message','Informe os pagamentos.'); END IF;
 SELECT sum(round((x->>'valor')::numeric,2)) INTO soma FROM jsonb_array_elements(pagamentos)x;
 IF soma IS DISTINCT FROM total THEN RETURN jsonb_build_object('ok',false,'code','SOMA_PAGAMENTOS','message','A soma dos pagamentos precisa ser igual ao total da venda.'); END IF;
 m:=jsonb_array_length(pagamentos);
 FOR j IN 1..m LOOP
   pg:=pagamentos->(j-1); valor:=round((pg->>'valor')::numeric,2);
   IF valor IS NULL OR valor<=0 THEN RETURN jsonb_build_object('ok',false,'message','Pagamento deve ter valor positivo.'); END IF;
   restante:=valor;
   FOR i IN 1..n LOOP
     IF i=maior THEN CONTINUE; END IF;
     quota:=CASE WHEN j=m THEN saldos[i] ELSE least(saldos[i],trunc(valor*pesos[i]/total,2)) END;
     quota:=least(quota,restante); restante:=restante-quota; saldos[i]:=saldos[i]-quota;
     IF quota>0 THEN matriz[i]:=matriz[i]||jsonb_build_array(pg||jsonb_build_object('valor',quota,'venda_pagamento_ordem',j)); END IF;
   END LOOP;
   quota:=least(restante,saldos[maior]); saldos[maior]:=saldos[maior]-quota; restante:=restante-quota;
   IF quota>0 THEN matriz[maior]:=matriz[maior]||jsonb_build_array(pg||jsonb_build_object('valor',quota,'venda_pagamento_ordem',j)); END IF;
   IF restante>0 THEN
     FOR i IN 1..n LOOP
       quota:=least(restante,saldos[i]); saldos[i]:=saldos[i]-quota; restante:=restante-quota;
       IF quota>0 THEN matriz[i]:=matriz[i]||jsonb_build_array(pg||jsonb_build_object('valor',quota,'venda_pagamento_ordem',j)); END IF;
     END LOOP;
   END IF;
   IF restante<>0 THEN RAISE EXCEPTION 'Rateio não fecha o pagamento.'; END IF;
 END LOOP;
 FOR i IN 1..n LOOP
   IF saldos[i]<>0 THEN RAISE EXCEPTION 'Rateio não fecha o item.'; END IF;
   item:=itens->(i-1);
   IF p_venda->>'condicao'='faturado' THEN
     r:=public.caixa_registrar_faturado(data_venda,(item->>'tipo_receita_id')::uuid,(item->>'valor_bruto')::numeric,(p_venda->>'cliente_cnpj_id')::uuid,matriz[i],p_venda->>'os',item->>'descricao',nullif(p_venda->>'vendedor_id','')::uuid,coalesce((item->>'desconto')::numeric,0),p_venda->>'observacao',nullif(p_venda->>'data_emissao','')::date,p_venda->>'nota_fiscal',nullif(p_venda->>'responsavel_id','')::uuid,CASE WHEN i=1 THEN coalesce((p_venda->>'confirmar_duplicidade')::boolean,false) ELSE true END,nullif(item->>'desconto_autorizacao_id','')::uuid);
   ELSE
     r:=public.caixa_registrar_lancamento(data_venda,p_venda->>'os',p_venda->>'cliente',(item->>'tipo_receita_id')::uuid,item->>'descricao',nullif(p_venda->>'vendedor_id','')::uuid,(item->>'valor_bruto')::numeric,coalesce((item->>'desconto')::numeric,0),p_venda->>'observacao',matriz[i],CASE WHEN i=1 THEN coalesce((p_venda->>'confirmar_duplicidade')::boolean,false) ELSE true END,nullif(item->>'desconto_autorizacao_id','')::uuid);
   END IF;
   IF NOT coalesce((r->>'ok')::boolean,false) THEN falha:=r; RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='Venda não registrada'; END IF;
   id:=(r->>'id')::uuid; ids:=array_append(ids,id);
   UPDATE public.caixa_lancamentos SET venda_id=venda,custo_mercadoria=nullif(item->>'custo_mercadoria','')::numeric,estoque_item_id=nullif(item->>'estoque_item_id','')::uuid WHERE caixa_lancamentos.id=id;
   IF item->>'grupo_receita'='servicos' AND servico IS NULL THEN servico:=id; END IF;
 END LOOP;
 -- Reconcile only freshly created payment fees, keeping the original payment's exact fee.
 IF p_venda->>'condicao' IS DISTINCT FROM 'faturado' THEN
 FOR t IN SELECT p.venda_pagamento_ordem,p.taxa_percentual,p.taxa_cliente_percentual,sum(p.valor) valor,sum(p.taxa_valor) taxa,sum(p.taxa_cliente_valor) cliente FROM public.caixa_pagamentos p WHERE p.lancamento_id=ANY(ids) GROUP BY p.venda_pagamento_ordem,p.taxa_percentual,p.taxa_cliente_percentual LOOP
   SELECT p.id INTO pgid FROM public.caixa_pagamentos p JOIN public.caixa_lancamentos l ON l.id=p.lancamento_id WHERE p.lancamento_id=ANY(ids) AND p.venda_pagamento_ordem=t.venda_pagamento_ordem ORDER BY l.valor_final DESC,p.valor DESC LIMIT 1;
   ajuste:=round(t.valor*t.taxa_percentual/100,2)-t.taxa;
   UPDATE public.caixa_pagamentos SET taxa_valor=taxa_valor+ajuste,taxa_cliente_valor=taxa_cliente_valor+round(t.valor*t.taxa_cliente_percentual/100,2)-t.cliente WHERE caixa_pagamentos.id=pgid;
 END LOOP;
 END IF;
 IF coalesce((p_venda->'comissao_entrega'->>'ativa')::boolean,false) THEN
   IF servico IS NULL THEN falha:=jsonb_build_object('ok',false,'message','Entrega precisa de um item de Serviço.'); RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='Entrega inválida'; END IF;
   r:=public.comissao_entrega_salvar(servico,(p_venda->'comissao_entrega'->>'entregadorId')::uuid,(p_venda->'comissao_entrega'->>'tipo')::public.comissao_entrega_tipo,coalesce((p_venda->'comissao_entrega'->>'avaliacaoConfirmada')::boolean,false),p_venda->'comissao_entrega'->>'observacao');
   IF NOT coalesce((r->>'ok')::boolean,false) THEN falha:=r; RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='Entrega não registrada'; END IF;
 END IF;
 PERFORM public.registrar_auditoria('caixa','venda_combinada',NULL,jsonb_build_object('venda_id',venda,'lancamentos',ids,'total',total));
 RETURN jsonb_build_object('ok',true,'venda_id',venda,'ids',ids,'id',coalesce(servico,ids[1]),'valor_final',total);
EXCEPTION WHEN SQLSTATE 'P0002' THEN RETURN falha;
 WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code','VENDA_INVALIDA','message',SQLERRM);
END $$;
REVOKE EXECUTE ON FUNCTION public.caixa_registrar_venda(jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.caixa_registrar_venda(jsonb) TO authenticated,service_role;
COMMENT ON COLUMN public.caixa_lancamentos.venda_id IS 'Vínculo entre os itens novos de uma mesma venda; não altera lançamentos históricos.';
COMMENT ON COLUMN public.caixa_lancamentos.custo_mercadoria IS 'CMV do item de TV/Acessório; NULL significa custo ainda não informado.';