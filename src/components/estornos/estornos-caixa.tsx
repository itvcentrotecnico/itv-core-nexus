import { Link } from "@tanstack/react-router";

import { formatCurrencyBRL, formatDateOnlyISO } from "@/lib/format";
import { faturamentoLiquido, formaDevolucaoLabel, motivoEstornoLabel, type EstornosLista } from "@/lib/estornos";

/** Saídas por estorno no período do Caixa: bruto, estornos e líquido, com a lista do período. */
export function EstornosDoCaixa({ lista, faturamento, umDia }: { lista: EstornosLista | undefined; faturamento: number; umDia: boolean }) {
  const ativos = (lista?.itens ?? []).filter((e) => e.status === "ativo");
  const total = lista?.totais.valor ?? 0;
  return (
    <section aria-label="Estornos do período" className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-base font-bold text-foreground">{umDia ? "Estornos do dia" : "Estornos do período"}</h2>
        <Link to="/estornos" className="text-xs font-semibold text-primary underline">Abrir Estornos</Link>
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <div><dt className="text-xs text-muted-foreground">Faturamento antes dos estornos</dt><dd className="font-display text-lg font-bold tabular-nums text-foreground">{formatCurrencyBRL(faturamento)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">(−) Estornos</dt><dd className="font-display text-lg font-bold tabular-nums text-destructive">{formatCurrencyBRL(total)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">= Faturamento líquido</dt><dd className="font-display text-lg font-bold tabular-nums text-foreground">{formatCurrencyBRL(faturamentoLiquido(faturamento, total))}</dd></div>
      </dl>
      {ativos.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nenhum estorno {umDia ? "neste dia" : "no período"}.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {ativos.map((e) => (
            <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2">
              <span className="min-w-0">
                <span className="block truncate text-foreground">{formatDateOnlyISO(e.data_estorno)} · {e.lancamento.os ? `OS ${e.lancamento.os}` : "Sem OS"} · {e.lancamento.cliente ?? "—"}</span>
                <span className="block truncate text-xs text-muted-foreground">{motivoEstornoLabel(e.motivo_codigo)} · {formaDevolucaoLabel(e.forma_estorno)} · venda de {formatDateOnlyISO(e.lancamento.data_lancamento)} · por {e.responsavel ?? "—"}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-destructive">− {formatCurrencyBRL(e.valor)}</span>
            </li>
          ))}
        </ul>
      )}
      {(lista?.totais.dinheiro ?? 0) > 0 && <p className="mt-2 text-xs text-muted-foreground">Devolvido em dinheiro: <strong className="text-foreground">{formatCurrencyBRL(lista?.totais.dinheiro ?? 0)}</strong> — já descontado do dinheiro esperado na gaveta.</p>}
    </section>
  );
}
