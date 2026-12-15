<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- AI text generation runs only in server functions (*.functions.ts) via the Lovable AI Gateway Responses API with streamText; why: keeps the key server-side and avoids buffered timeouts.
- Resumo Executivo Semanal: indicators are computed only by SQL (`_resumo_calcular`/`_resumo_montar`) and each generation is stored as a frozen version; AI only rewrites text from those indicators and falls back to the structured text. Why: reports must stay traceable and never change silently.
- Financial HML integration uses a server-only shared bearer credential at a GET-only public API backed by one fixed STABLE SQL read function; no database credential, arbitrary table/field/RPC selection, or employee account is given to the consumer. Why: isolate the consumer without changing existing user permissions.
- Weekly schedules use permission-checked SQL RPCs with revision checks and immutable publication snapshots; employee reads project only rows linked through colaboradores.user_id, and publication triggers require every scheduled employee to have active individual access. Why: prevent concurrent overwrites, inaccessible publications and exposure of coworkers or drafts.
- Schedule breaks store explicit start/end minutes alongside legacy duration; pending identities may exist only in drafts, coverage checks subtract breaks, and publication requires a recorded justification for warnings. Why: preserve history without treating suggestions or unknown identities as confirmed schedules.
- Recurring schedules use a persisted alternating model and the existing schedule/publication RPCs; manual edits are never overwritten, collective paid closures retain planned minutes, and unfilled positions live outside employee rows. Why: keep individual access boundaries, immutable history and accurate weekly totals without inventing identities.
- Shared reference SELECT policies use reference_module_access with explicit consumer modules; role permissions expose only the caller's active roles or authorized permission managers, and settings are key-scoped. Why: reference lookups must not grant every signed-in user unrestricted configuration or supplier access.
- Bank reconciliation lives in recebimentos_conferencias (one row per caixa_pagamento); Caixa rows are never edited by it, and a DB trigger locks a lancamento only when its day is closed AND a payment is conferido. Why: keep the Caixa as source of truth while making reconciled history immutable.
- Payroll reuses existing folha RPCs and reference-linked commission rows; completion and reversal synchronize only commissions settled by payroll in the same transaction. Why: prevent double payments and preserve externally paid commissions.
- Payroll cash movements use folha_pagamentos and bank-linked advances; DRE uses net payments by competency and allocates imported paid commissions out of separate commission costs. Why: show actual payroll cost without counting commissions twice.
- Payroll integration reads use a permission-checked monthly RPC and restrictive role policies; payroll receipts use the existing private financial bucket. Why: avoid exposing salaries or adding parallel payroll structures.
- Combined sales reuse existing Caixa RPCs in one transaction, preserve item/payment cent totals and fee totals, and use a sale UUID without changing history. Why: avoid parallel receivable flows and partially saved sales.
- Business-line revenue and goal reads share permission-checked SQL sources; DRE preserves payroll recognition and keeps company expenses unallocated. Why: consistent totals without exposing payroll or merchandise costs to public reports.
- Financeiro hard deletes go only through fin_excluir_* SECURITY DEFINER RPCs (financeiro/excluir, motive, full old row in audit_logs) and are blocked while a payment remains (fully reversed payments are audited and removed with the account); storage delete is allowed only for orphaned comprovantes. Why: deletion must stay traceable and never erase paid history, Caixa, conferences, payroll or receivables.
- Performance bonuses reuse regras_comissao (modalidade='premio_faixa') + regras_comissao_faixas and one comissoes row per technician/month (premio_mes); folha_importar_automaticos imports it the following month under origem comissao_tecnica. Why: reuse approval, adjustments and payroll settlement without a parallel payment flow.
- contas_pagar status is always derived from payments vs valor_original via _contas_pagar_recalcular_status (triggers on payment insert and on valor_original change); never set it by hand. Why: adjusted values (e.g. early-payment discounts) must settle the account.
