# Ativação do Módulo Financeiro — central única da ITV

## Situação confirmada
A política "Escrita somente via RPC" (vale para todas as operações, inclusive leitura, com condição sempre verdadeira) existe hoje em 10 tabelas: despesas, contas_receber, contas_receber_recebimentos, folha_competencias, folha_colaboradores, folha_lancamentos, folha_pagamentos, comissao_ajustes, comissao_pagamentos, comissao_pagamento_itens. Na prática, qualquer pessoa logada (vendedor, motorista) consegue ler esses dados.

## Etapas (ordem recomendada)

### Etapa 1 — Acesso restrito (prioridade, antes de tudo)
- Banco: trocar cada política "Escrita somente via RPC" por três políticas separadas (inserir, alterar, excluir) que negam escrita direta. A leitura fica só pelas políticas existentes com has_permission.
- Revisar as políticas de leitura de financeiro e folha para exigir has_permission('financeiro' / 'folha', 'visualizar'); Administrador sempre; adm_financeiro por padrão; demais só por liberação individual (user_permissions).
- Telas: menu Financeiro e Folha Gerencial ocultos sem permissão; guarda de rota redireciona para "Acesso restrito".
- Teste: com usuário de teste Vendedor e Motorista, ler as 10 tabelas deve retornar zero linhas; com adm_financeiro, deve ler. Teste automatizado ao lado de `reference-policies.test.ts`.

### Etapa 2 — Contas bancárias e conferência de recebimentos
- Cadastro de contas/carteiras e vínculo forma de pagamento → conta.
- Tela "Conferência de recebimentos": lista diária, ações Conferido / Divergente (motivo) / Pendente, diferença real × previsto destacada, conferência em lote.
- Bloqueio no Caixa: pagamento conferido não pode ser editado; só cancelamento com motivo pelo administrador.
- Dinheiro: conferência contra fechamento de caixa e sangria/depósito.
- Indicadores: % conferido no mês, pendente, divergências, taxa real × prevista por adquirente.

### Etapa 3 — Gastos variáveis (Despesas)
- Lançamento rápido no celular com foto do comprovante e OS opcional (alimenta custos_os).
- À vista: registra despesa paga. A prazo: gera conta a pagar.

### Etapa 4 — Contas fixas
- Modelos de conta fixa; geração mensal idempotente em contas_pagar; valor editável quando a fatura chegar.
- Painel: total fixo mensal, vencendo em 7/30 dias, vencidas.

### Etapa 5 — Empréstimos e financiamentos
- Contrato gera parcelas em contas_pagar (grupo_parcela). Mostra saldo devedor, pagas/restantes, juros totais e quitação.
- Valor recebido entra como entrada financeira, fora do faturamento e das metas.

### Etapa 6 — Folha Gerencial
- Salário vigente → abrir competência → importar automaticamente comissões de entrega validadas, comissões de técnicos aprovadas e adiantamentos pendentes → aprovação → pagamento com comprovante.
- Terceirizados seguem em contas a pagar, mas entram no relatório "Custo de pessoal".
- Pagamento gera saída no fluxo e na linha Pessoal do DRE.

### Etapa 7 — "Hoje no Financeiro" (primeira aba)
- Recebimentos do dia por conta (lançado × conferido), vencendo hoje e vencidas, saldo previsto por conta, próximos 7 dias, pendências (divergências, comissões a validar, folha a aprovar).

## Detalhes técnicos

### Tabelas novas (todas com GRANT, RLS, NUMERIC(12,2), auditoria)
- `contas_bancarias`: nome, tipo (banco/carteira/especie), banco, agência/conta (opcional), ativo, saldo_inicial, data_saldo_inicial.
- `formas_pagamento.conta_bancaria_id` (coluna nova, nula) — vínculo forma/adquirente → conta.
- `recebimentos_conferencias`: caixa_pagamento_id (único), status (pendente/conferido/divergente), valor_liquido_real, data_credito, motivo, conta_bancaria_id, conferido_por, conferido_em. Diferença calculada na consulta.
- `contas_fixas`: descricao, categoria_id, subcategoria_id, centro_custo_id, fornecedor_id, valor_previsto, dia_vencimento, conta_bancaria_id, ativo, inicio, fim.
- `contas_pagar.conta_fixa_id`, `contas_pagar.competencia`, `contas_pagar.contrato_id`, `contas_pagar.conta_bancaria_id` (colunas novas, nulas; índice único conta_fixa_id + competencia para idempotência).
- `contratos_financeiros`: credor, tipo, valor_contratado, data_contratacao, taxa_juros_mes, parcelas, valor_parcela, dia_vencimento, finalidade, conta_bancaria_id, status.
- `entradas_financeiras` (não operacionais: empréstimo recebido, aporte): conta_bancaria_id, valor, data, origem, contrato_id.
- `despesas`: aproveitar; adicionar os_numero e comprovante_path se faltarem.

### RPCs (SECURITY DEFINER, has_permission, audit_logs, datas Manaus)
- `fin_conta_bancaria_salvar`, `fin_forma_vincular_conta`
- `fin_conferencias_listar(data, conta)`, `fin_conferir(ids[], valor, data, status, motivo)`, `fin_conferencia_indicadores(mes)`, `fin_conferencia_especie(data)`
- Trigger em caixa_pagamentos/caixa_lancamentos bloqueando alteração quando conferido (exceto cancelamento admin com motivo)
- `fin_despesa_rapida`, `fin_conta_fixa_salvar`, `fin_contas_fixas_gerar(competencia)` (agendado dia 1 via pg_cron, 1 execução/mês), `fin_contrato_criar`, `fin_contrato_resumo`
- `folha_competencia_importar(competencia)` puxando comissoes_entrega validadas, comissoes aprovadas, adiantamentos pendentes, sem reimportar
- `fin_hoje()`, `fin_saldo_previsto_por_conta()` (derivado de movimentos)

### Telas
- Novas abas em /financeiro: Hoje (primeira), Conferência, Contas Bancárias, Contas Fixas, Empréstimos; Despesas ganha botão flutuante de lançamento rápido no celular.
- Folha em /colaboradores: botão "Importar comissões e adiantamentos".
- Caixa Diário: selo "Conferido" e edição bloqueada.

## Riscos
- Fechar a leitura pode esconder dados de telas que hoje dependem do vazamento (Dashboard, Modo TV, Comissões para vendedor/motorista). Mitigação: revisar consumidores antes e testar cada perfil.
- O app ITV FINANCEIRO usa o mesmo banco: mudanças de políticas não podem quebrar a integração HML (usa função fixa de servidor, não deve ser afetada, mas será testada).
- Bloqueio de edição no Caixa pode atrapalhar correções do dia; definir janela.
- Saldos bancários dependem de um saldo inicial correto informado por vocês.
- Comissões de técnicos e terceirizados podem ser contadas duas vezes (folha e contas a pagar) se a regra não for clara.

## O que você precisa decidir
1. Quem além de Administrador e ADM Financeiro deve ver Financeiro/Folha? (ex.: ADM Operacional vê Folha?)
2. Lista de contas bancárias e saldos iniciais com data de corte.
3. Taxa real do Sicredi·Chave PIX (hoje presumida 0%) e prazos de crédito por adquirente.
4. Lançamento conferido: bloqueio imediato ou só após fechamento do dia?
5. Comissões de técnicos entram na folha ou continuam pagas à parte?
6. Lista inicial de contas fixas e empréstimos ativos (credor, parcelas, valores).
7. Dia de geração das contas fixas (sugestão: dia 1, 06h Manaus).

## Configuração (sem código)
- Liberar usuários em Perfis e Permissões; cadastrar contas bancárias, vínculos, contas fixas, contratos e salários vigentes.
