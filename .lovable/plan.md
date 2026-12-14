# Conciliação mensal por totais (conta × forma de pagamento)

Conferido no banco: novembro/2026 dá **182 pagamentos, bruto R$ 116.768,30, taxas R$ 2.475,36, líquido R$ 114.292,94**, em **9 linhas** (forma × adquirente × canal). Contas existentes: Mercado Pago, Sicredi, Dinheiro em espécie.

## Tela
Nova aba "Conciliação mensal" em /financeiro, ao lado de "Conferência" (que não muda).
- Seletor de mês (padrão: mês anterior).
- Aviso fixo sobre crédito parcelado do Mercado Pago (conferir pela data da venda).
- Resumo no topo: por conta de destino (esperado, extrato, diferença), total geral e "X de Y linhas conferidas".
- Tabela: forma, adquirente, canal, qtde, bruto, taxas, líquido esperado, conta de destino (escolhível quando "A confirmar"), valor do extrato, diferença (calculada na hora), status (A conferir / Conferido / Divergente), observação.
- Diferença acima da tolerância (padrão R$ 50,00, ajustável) exige observação para Conferido/Divergente.
- Botão "Fechar conciliação do mês": só habilita com todas as linhas Conferido ou Divergente.
- Mês fechado: tudo somente leitura; admin pode "Reabrir" com motivo obrigatório.
- Alerta "valores do sistema mudaram desde o fechamento" com valor anterior × atual, por linha e no total.

## Regras
- Valores esperados vêm do Caixa (lançamentos ativos, data no mês, fuso Manaus); nada no Caixa é alterado.
- Conta padrão: Mercado Pago → Mercado Pago; PIX Chave PIX/Sicredi → Sicredi; Dinheiro → Dinheiro em espécie; demais (ex.: Bemol, sem adquirente) → A confirmar (obrigatório escolher antes de fechar).
- Enquanto aberto, os números esperados acompanham o Caixa; ao fechar, ficam gravados (foto do fechamento).
- Acesso: administrador e quem tem permissão do Financeiro (hoje a Raquel); reabrir só administrador. Bloqueio no banco, não só na tela.
- Toda gravação, fechamento e reabertura registrados na auditoria.

## Detalhes técnicos
- Tabelas: `conciliacoes_mensais` (competencia date único, status aberta/fechada, fechado_por/em, reaberto_por/em, motivo_reabertura, totais do fechamento) e `conciliacoes_mensais_itens` (conciliacao_id, forma_pagamento_id, adquirente, canal, conta_bancaria_id, qtde, bruto, taxas, liquido_esperado NUMERIC(12,2), valor_extrato, status, observacao, conferido_por/em; único por conciliação+forma+adquirente+canal). GRANT + RLS somente leitura via permissão financeira; escrita só por RPC.
- Setting `conciliacao_tolerancia` (padrão 50.00).
- RPCs SECURITY DEFINER com `has_permission` + `audit_logs`: `conciliacao_mensal_ler(competencia)` (calcula esperado ao vivo, mescla itens gravados, sugere conta, devolve diferença vs foto quando fechada), `conciliacao_mensal_salvar_item`, `conciliacao_mensal_fechar` (valida status/observação/conta, grava foto), `conciliacao_mensal_reabrir(motivo)` (admin).
- Migração via drizzle; front: `src/lib/conciliacao-mensal.ts` + componente na rota financeiro.
- Testes: cálculo de diferença/tolerância e regra de conta padrão (vitest); em transação desfeita: totais de nov/2026 = valores acima, fechamento bloqueado com linha "A conferir", reabrir negado a não-admin, alerta após alterar lançamento.
