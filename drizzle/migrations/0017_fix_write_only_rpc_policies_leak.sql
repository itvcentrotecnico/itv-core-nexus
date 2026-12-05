DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['despesas','contas_receber','contas_receber_recebimentos','folha_competencias','folha_colaboradores','folha_lancamentos','folha_pagamentos','comissao_ajustes','comissao_pagamentos','comissao_pagamento_itens'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Escrita somente via RPC" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Sem insercao direta" ON public.%I FOR INSERT TO authenticated WITH CHECK (false)', t);
    EXECUTE format('CREATE POLICY "Sem alteracao direta" ON public.%I FOR UPDATE TO authenticated USING (false) WITH CHECK (false)', t);
    EXECUTE format('CREATE POLICY "Sem exclusao direta" ON public.%I FOR DELETE TO authenticated USING (false)', t);
  END LOOP;
END $$;