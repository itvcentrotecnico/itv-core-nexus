# Roadmap

## Compra de peças do dia (aba Estornos)
- [x] Seção "Compra de peças" na aba Estornos com OS e tipo de peça obrigatórios, gerando custo de peça da OS; vendas, gerência e financeiro lançam (confirmado pelo usuário)
- [x] Regras testadas no banco em transação desfeita, 6 testes de cálculo/validação e tela conferida no computador e no celular sem salvar

## Comissões pagas pela equipe
- [x] Criar lançamento rápido do Financeiro para Gerência, Técnicos, Motoristas e Vendedores, integrado à mesma folha e ao fluxo de caixa
- [x] Testar grupos, pagamento, duplicidade, competência posterior e relatórios; 20 testes e validações temporárias de banco passaram, telas conferidas no computador e no celular sem salvar dados reais

## Autorização para correções — Financeiro e Caixa
- [x] Ampliar ADM Financeiro com exclusão financeira, reabertura e estorno do Caixa; registrar auditoria sem alterar lançamentos
- [x] Testar permissões do ADM Financeiro, motivos obrigatórios, reabertura, desfazer conferência, estorno e cancelamento em transações desfeitas; 16 testes passaram e avisos/formulário verificados no navegador

## Clareza do faturamento
- [x] Destacar total da empresa, Serviços + Acessórios sem TVs e Venda de Televisores à parte na Visão Geral, Caixa e relatórios
- [x] Conferir subtotal (12 testes), valores de novembro na Visão Geral e Financeiro, composição no Caixa e Modo TV, computador e celular

## Escalas e Jornadas — Etapa 1
- [x] Intervalos com horários, proposta editável de sete posições em rascunho, cobertura por faixa e conferência; 19 testes e tela autenticada/celular conferidos
- [x] Persistir escalas, parâmetros e versões com acesso individual e gestão autorizada
- [x] Integrar grade semanal, edição, duplicação, validação, publicação e impressão
- [x] Disponibilizar Minha Escala; cálculos e celular conferidos, bloqueios de escrita e rascunho incompleto verificados
- [x] Conferir cadastros e vincular os cinco acessos ativos existentes; bloquear publicação sem acesso individual e apresentar relatório da Etapa 1
- [ ] Concluir testes de duplicação, publicação/histórico e leitura individual completa — depende dos horários reais e confirmação/cadastro/convites de Adriano e Taylor; cinco acessos preservados

## Concluído
- [x] Estoque Técnico: lançamentos exclusivos da Gerência (permissões, RLS de leitura, telas de permissão, auditoria conferida)

## Aguardando autorização
- [ ] Compra de peças vinculada à OS (Caixa Diário + Estoque Técnico) — plano escrito em .lovable/plan.md

## Integração financeira HML
- [x] Inspecionar autenticação, RLS e escopo financeiro solicitado
- [x] Implementar endpoint isolado e função SQL de leitura fixa sem alterar usuários existentes
- [x] Validar acesso autenticado real e bloqueios na prévia — seis recursos 200, escrita 405, fora do escopo 400, sem token 401; títulos sem registros no período consultado
- [ ] Configurar consumidor HML e disponibilizar versão publicada — requer configuração no projeto Financeiro e publicação

## Redesenho de usabilidade do Financeiro
- [x] Reorganizar em Hoje, Conferir, Pagar, Lançamentos e Relatórios, com Configurações e botão + Lançar
- [x] Criar painel de tarefas do dia e resumo mensal usando consultas existentes
- [x] Simplificar conferência por conta e dia, inclusive espécie, detalhes e desfazer
- [x] Reorganizar pagamentos, lançamentos, formulários e estados de carregamento/erro
- [x] Testar interface e fluxos em 390px e 1280px, sem alterar regras ou dados existentes; 19 testes aprovados

## Conferência unificada Caixa + Financeiro
- [x] Padronizar Grade/Lista com OS, cliente, valor, método e selo, lembrando a escolha e filtrando por conferência
- [x] Adicionar itens OS/Valor/Método, confirmação individual e em lote, divergência e Desfazer
- [x] Compartilhar o mesmo componente no Caixa e em Financeiro → Conferir, preservando contas e detalhe bancário
- [x] Aplicar migração mínima e leitura segura de selos para usuários do Caixa sem dados bancários
- [x] Testar regras e sincronização sem usuários reais; validar em 390px e 1280px sem salvar dados operacionais

## Correção Visão Geral e DRE
- [x] Tipar a comparação de comissões de entrega sem alterar o reconhecimento
- [x] Testar DRE e indicadores em novembro e dezembro/2026 em chamadas somente leitura, sem alterar dados

## Módulo Financeiro (plano em .lovable/plan/)
- [x] Etapa 1 — leitura financeira/folha só com permissão (10 políticas corrigidas, menu/rota protegidos, testes)
- [x] Etapa 2 — contas bancárias, vínculos e Conferência de recebimentos com trava (dia fechado + conferido)
- [x] Etapa 3 — Despesa rápida com comprovante privado e OS → custo da OS
- [x] Etapa 4 — Contas fixas e separação por natureza concluída
- [ ] Etapa 5 — Empréstimos e financiamentos — aguardando autorização
- [x] Etapa 6 — Folha Gerencial integrada ao Financeiro — comissões, salários, pagamentos, adiantamentos e relatórios; 80 testes e transações desfeitas
- [ ] Etapa 7 — Hoje no Financeiro — aguardando autorização

## Etapa 4 — Despesas fixas e variáveis
- [x] Criar natureza, padrão por categoria, modelos fixos, geração mensal idempotente e reclassificação auditada
- [x] Agendar geração mensal no dia 1 às 06h (America/Manaus) e manter botão manual
- [x] Separar Hoje, Pagar, Lançamentos, + Lançar, Categorias e DRE por natureza
- [x] Testar duplicidade, auditoria, totais e políticas; 21 testes aprovados, DRE em 1280px e cadastro em 390px verificados sem salvar dados operacionais

## Boletos com compensação e lembrete ao vendedor
- [x] Estender o fluxo único de contas a receber com data prevista obrigatória, documento e vendedor responsável
- [x] Adicionar lembretes no Caixa/Dashboard, pedidos ao Financeiro, badge no menu e respostas ao vendedor
- [x] Confirmar ou recusar no Financeiro com baixa única, recebimento conferido, auditoria e sem dados bancários ao vendedor
- [x] Validar datas, permissões e idempotência em transações desfeitas; preservar os dois boletos existentes e seus valores

## Navegação Financeiro — Fixas e Variáveis
- [x] Unificar pagamentos e despesas em Despesas Fixas e Despesas Variáveis, removendo Pagar e Lançamentos genéricos
- [x] Mover Contas a Receber para seção própria e ajustar + Lançar, badges e atalhos do Hoje
- [x] Aplicar Grade/Lista lembrada e completar filtros, pagamentos diretos e em lote
- [x] Testar em 390px e 1280px sem alterar regras, dados ou permissões

## Etapa 6 — Folha Gerencial
- [x] Estender importação de entregas, pagamento/estorno transacional e bloqueio de salários sem duplicar estruturas
- [x] Integrar salários, conta de saída, comprovantes e adiantamentos nas telas existentes
- [x] Integrar Hoje, Fluxo, DRE e relatório de custo de pessoal sem duplicidade
- [x] Validar regras em transações desfeitas e telas autenticadas em 390px e 1280px; pagamentos preparados com exemplos visuais, sem gravar dados reais

## Receitas por linha de negócio
- [x] Implementar venda combinada, rateio de pagamentos/taxas e custo de mercadoria sem alterar lançamentos antigos
- [x] Separar DRE e relatórios por Serviços, Venda de TVs e Acessórios; manter despesas gerais e folha na empresa
- [x] Cadastrar metas RD-002 de dezembro e integrar quatro barras no Dashboard e Modo TV
- [x] Testar totais de novembro, boleto, rateios e metas; validar em 390px e 1280px

## Excluir no Financeiro (financeiro/excluir)
- [x] RPCs de exclusão (modelo fixo, despesa, conta a pagar) + estorno aceita 'estornar'
- [x] Item "Excluir" nos menus de Fixas e Variáveis
- [x] Testes em transação desfeita

## Escala 5x2 42h — versão 4
- [x] Atualizar parâmetros e modelo A/B, regras de jornada, feriados e vaga após saída de Abias
- [x] Gerar as 15 semanas do período 14/12/2026–28/03/2027, preservando histórico e edições manuais
- [ ] Publicar semanas e confirmar leitura individual — bloqueado: Adriano Souza ativo, mas sem user_id/acesso individual vinculado; não contornar o bloqueio
- [x] Ativar manutenção semanal do horizonte de oito semanas às 06h Manaus; cron ativo, publicação depende do mesmo acesso
- [x] Validar 93 jornadas de 42h, alternância, duplas, feriados e permissões; 35 testes, transações desfeitas e telas 390px/1280px; entregar tabela e resultados

## Admissão Ewerton (11/12/2026)
- [x] Login vinculado ao colaborador (convite reenviável pela tela de Usuários)
- [x] Vale Alimentação R$ 440 e Vale Transporte R$ 312 na folha
- [x] Prêmio por desempenho por faixa (regra, apuração, desconto autorizado, painel do técnico, folha)
- [x] Ewerton no Grupo 2 da escala 5x2 42h

## Aba Estornos (plano aprovado em 15/12/2026)
- [x] Banco: tabela, permissões, regras de estorno e fechamento do Caixa
- [x] Página Estornos (lançar, listar, editar, cancelar, histórico)
- [x] Caixa Diário: ação "Estornar" no novo fluxo e bloco "Estornos do dia"
- [x] Indicadores líquidos de estornos (metas, relatórios, DRE, resumo executivo, Modo TV)
- [x] Testes em transação desfeita e conferência das telas
- [ ] Relatório de Produção segue com defeito antigo de agrupamento (não faz parte dos estornos) — aguardando decisão do responsável
- [ ] Fluxo de Caixa do Financeiro e integração HML ainda não consideram estornos — aguardando decisão do responsável
