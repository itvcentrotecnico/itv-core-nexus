# Roadmap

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

## Módulo Financeiro (plano em .lovable/plan/)
- [x] Etapa 1 — leitura financeira/folha só com permissão (10 políticas corrigidas, menu/rota protegidos, testes)
- [x] Etapa 2 — contas bancárias, vínculos e Conferência de recebimentos com trava (dia fechado + conferido)
- [x] Etapa 3 — Despesa rápida com comprovante privado e OS → custo da OS
- [ ] Etapa 4 — Contas fixas — aguardando autorização
- [ ] Etapa 5 — Empréstimos e financiamentos — aguardando autorização
- [ ] Etapa 6 — Folha Gerencial (inclui comissões de técnicos) — aguardando autorização
- [ ] Etapa 7 — Hoje no Financeiro — aguardando autorização
