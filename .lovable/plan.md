# Aba "Estornos"

## Objetivo
Registrar devoluções de valores a clientes, vinculadas a um lançamento do Caixa, com estorno parcial ou total. O estorno passa a aparecer como saída no dia em que foi feito e a reduzir o faturamento em todos os indicadores, sempre com histórico de quem fez o quê.

## Pontos em que suas regras conflitam com o que já existe

Estes itens precisam da sua confirmação. Em cada um indico o que pretendo fazer se você não disser o contrário.

1. **Já existe uma tela usando estorno.** No Caixa Diário, o menu de cada lançamento tem a ação "Estornar", que hoje estorna sempre o valor total e muda o lançamento para "Estornado". Com isso ele some do faturamento **na data da venda**, e não na data do estorno. A tabela está vazia e os 639 lançamentos estão ativos, então nada precisa ser convertido.
   Proposta: a ação "Estornar" do Caixa passa a abrir o novo formulário. O lançamento original continua ativo e o abatimento acontece na data do estorno. A situação "Estornado" deixa de ser usada.

2. **Financeiro: mantém o poder de estorno (ajuste aprovado por você).** O perfil Financeiro (Raquel) já tinha "autorização máxima" para corrigir, cancelar e estornar lançamentos do Caixa. Ele passa a ver, lançar, editar e cancelar estornos, igual ao adm_operacional e ao Administrador, e mantém a permissão atual de estornar no Caixa, além de editar e cancelar lançamentos e reabrir o Caixa.

3. **Vendedor e Operacional hoje não podem estornar.** Hoje só Administrador e Financeiro têm essa permissão. O plano concede o estorno também a vendedor e adm_operacional. Técnico e motorista não têm acesso.

4. **"Reabertura pela gerência".** Hoje quem reabre o Caixa é o Administrador e o Financeiro. O adm_operacional não tem essa permissão.
   Proposta: não mexer em quem reabre o Caixa. Estorno em dia fechado exige que o dia seja reaberto antes, por quem já pode reabrir.

5. **"Gerência edita a qualquer momento" x "dia fechado não recebe estorno".** Alterar valor, data ou forma de devolução de um estorno em dia fechado mudaria o total de um fechamento já feito.
   Proposta: a gerência edita motivo e observação a qualquer momento. Alterar valor, data ou forma de devolução, ou cancelar, em dia fechado exige reabrir o dia. O vendedor não edita nada depois do fechamento.

6. **Taxas de cartão.** O estorno abate o faturamento e a receita líquida pelo valor devolvido. As taxas já cobradas não são recalculadas, porque o sistema não sabe se a operadora devolve a taxa.

7. **Crédito em loja.** Não sai dinheiro da empresa, mas pela sua regra abate o faturamento na data do estorno. Quando o cliente usar o crédito, a nova venda entra normalmente. Não haverá controle de saldo de crédito nesta etapa.

8. **Vendas a prazo (Boleto e Bemol).** O estorno não altera a conta a receber. A lista avisa quando o lançamento tem conta a receber em aberto, para o Financeiro ajustar. Recebimentos de boleto não podem ser estornados, porque não contam como faturamento; estorna-se a venda original.

9. **Comissões.** Comissão de entrega e produção técnica não mudam, conforme você definiu. A comissão técnica e o prêmio por desempenho também não mudam. A lista sinaliza quando há comissão de entrega vinculada.

10. **Históricos congelados.** Resumos executivos já gerados e relatórios salvos continuam com os números da época. Só as novas gerações mostram o valor líquido de estornos.

11. **Plano anterior.** O plano de "Conciliação mensal", que não chegou a ser aprovado, é substituído por este.

## Telas

**Nova página "Estornos"**, no menu lateral junto ao Caixa Diário, visível para quem tem permissão no módulo.

- Botão "Lançar estorno":
  - busca do lançamento por OS ou cliente, mostrando data, OS, cliente, linha de negócio, valor final, já estornado e saldo disponível;
  - data do estorno (padrão hoje, horário de Manaus);
  - valor, com atalho "Estornar tudo";
  - motivo (lista), observação, obrigatória quando o motivo é "Outro";
  - forma de devolução: PIX, dinheiro, estorno no cartão, crédito em loja.
- Lista com filtros de período, vendedor do lançamento original e motivo. Colunas: data do estorno, valor, motivo, forma, quem lançou, e do lançamento original: data, OS, cliente, linha de negócio e valor. Selos: "Comissão de entrega vinculada", "Conta a receber em aberto", "Cancelado". Totais do período no topo.
- Ações por linha: editar e cancelar com motivo. Sem exclusão. Histórico de alterações visível no detalhe.
- Versão para celular em cartões.

**Caixa Diário**
- A ação "Estornar" do lançamento abre o mesmo formulário, já com o lançamento escolhido.
- Novo bloco "Estornos do dia", como saídas, e o total do dia mostrado como bruto, estornos e líquido.
- No fechamento: estornos em dinheiro entram na conta do dinheiro esperado.

**Indicadores**
- Onde hoje aparece o faturamento (Visão Geral, Metas, Relatórios de faturamento, receitas por linha, DRE, Resumo Executivo, Modo TV), o valor passa a ser líquido. Nas telas com espaço, aparecem três valores: bruto, estornos e líquido. Nas demais, só o líquido.

## Regras

- Valor máximo: valor final do lançamento menos estornos ativos já feitos. Dois estornos simultâneos não ultrapassam o limite.
- Só lançamentos ativos, que não sejam recebimento de boleto.
- Data do estorno: não pode ser futura nem anterior à data do lançamento.
- Dia fechado: bloqueia criar, alterar valor, data ou forma, e cancelar, até a reabertura.
- Estorno abate na data do estorno e na mesma linha de negócio do lançamento original.
- Estorno cancelado deixa de abater, mas continua na lista.
- Criar, editar e cancelar gravam na auditoria quem, quando, e o registro antes e depois.

## Permissões

Novo módulo "Estornos" no sistema de permissões existente:

| Perfil | Ver | Lançar | Editar | Cancelar |
| --- | --- | --- | --- | --- |
| Administrador | sim | sim | sim | sim |
| adm_operacional | sim | sim | sim | sim |
| Vendedor | sim | sim | só os dele, com o dia aberto | só os dele, com o dia aberto |
| adm_financeiro | sim | sim | sim | sim |
| Técnico e motorista | não | não | não | não |

Gestão (Administrador, adm_operacional e adm_financeiro) edita motivo e observação a qualquer momento; as demais alterações em dia fechado seguem o ponto 5. As regras valem no banco, não apenas nos botões.

## Detalhes técnicos

**Migration única (aditiva, sem alterar dados existentes)**
- `caixa_estornos`: novas colunas `data_estorno date` (padrão: hoje em America/Manaus), `motivo_codigo text` (CHECK com os 6 motivos), `status text` (`ativo`/`cancelado`), `cancelado_em`, `cancelado_por`, `motivo_cancelamento`, `updated_at`, `updated_by`. CHECK em `forma_estorno` (`pix`, `dinheiro`, `cartao`, `credito_loja`). `motivo` segue como texto de exibição. Índices por `data_estorno` e `lancamento_id`.
- `caixa_fechamentos`: novas colunas `estornos_total` e `estornos_dinheiro`, NUMERIC(12,2), padrão 0.
- `modules`: linha `estornos`. `role_permissions`: `visualizar`/`criar`/`editar`/`cancelar` para adm_operacional e adm_financeiro; `visualizar`/`criar`/`editar_propria` para vendedor; nada para tecnico e motorista. `caixa/estornar` de adm_financeiro é mantida. Concessões registradas na auditoria.
- RLS de `caixa_estornos`: SELECT por `estornos/visualizar`; a política de INSERT direto é removida e não há UPDATE nem DELETE. Toda escrita passa por RPC.

**RPCs novas (SECURITY DEFINER, search_path fixo, checagem explícita de permissão)**
- `estornos_buscar_lancamento(p_termo)`: lançamentos ativos por OS ou cliente, com saldo estornável.
- `estornos_registrar(p_registro_id, p_lancamento_id, p_data, p_valor, p_motivo_codigo, p_forma, p_observacao)`: idempotente pelo UUID, trava o lançamento (`FOR UPDATE`) para validar o saldo.
- `estornos_atualizar(p_id, ...)` e `estornos_cancelar(p_id, p_motivo)`: regra de dono para vendedor e de dia fechado.
- `estornos_listar(p_from, p_to, p_vendedor, p_motivo)`: lista com dados do lançamento, indicador de comissão de entrega (`comissoes_entrega.caixa_lancamento_id`) e de conta a receber em aberto.
- `_estornos_linhas(p_from, p_to)`: fonte única interna com total por data e `grupo_receita`, usada por todos os indicadores.

**Funções alteradas**
- `caixa_estornar_lancamento`: passa a delegar para `estornos_registrar` (estorno total, data de hoje) e não muda mais a situação do lançamento.
- `_caixa_fechamento_recalcular` e `caixa_fechar`: gravam `estornos_total` e `estornos_dinheiro`; dinheiro esperado = saldo inicial + entradas em dinheiro + suprimentos − sangrias − estornos em dinheiro. Novo trigger em `caixa_estornos` chamando o recálculo, para a data nova e a antiga.
- `caixa_indicadores`, `caixa_agg`, `caixa_fisico_resumo`, `caixa_desempenho`: estornos do dia como saída.
- Faturamento líquido: `_receitas_linhas`, `faturamento_por_linha`, `metas_por_linha`, `metas_realizado`, `metas_indicadores_periodo`, `metas_evolucao`, `metas_empresa_detalhe`, `relatorios_faturamento`, `relatorios_rentabilidade`, `relatorios_planejamento`, `dre_gerencial`, `_resumo_calcular`, `modo_tv_indicadores`, `rel_origens`, `integracao_financeiro_hml_ler`. Cada uma subtrai `_estornos_linhas` na data do estorno e devolve também bruto e estornos.
- Antes de alterar cada função, confirmo no corpo dela onde o faturamento é somado. Se alguma não usar faturamento, fica como está e aviso.

**Frontend**
- `src/routes/_authenticated/estornos.tsx`, item em `src/lib/navigation.ts` e guarda de módulo.
- `src/lib/estornos.ts` (tipos, motivos, formas, chamadas) e `src/components/estornos/` (formulário, lista, diálogo de cancelamento).
- `src/components/caixa/lancamento-actions.tsx`, `lancamentos-view.tsx` e `src/routes/_authenticated/caixa.tsx`: ação de estorno e bloco "Estornos do dia".
- `FaturamentoResumo` e telas de indicadores: bruto, estornos e líquido.

**Testes**
- Teste SQL em transação desfeita: limite de valor, parcial e total, concorrência, dia fechado, permissões por perfil, dinheiro esperado, abatimento por data e linha de negócio, cancelamento e auditoria.
- Testes de unidade para o cálculo de saldo estornável e rótulos.
- Conferência das telas no computador e no celular, sem salvar dados reais.

## Ordem de execução
1. Migration: tabela, permissões, RPCs de estorno e fechamento do Caixa.
2. Página Estornos e ação no Caixa Diário.
3. Indicadores líquidos, função por função, com teste comparando antes e depois (sem estornos, os números não podem mudar).
4. Registro das regras na memória do projeto e no AGENTS.md.
