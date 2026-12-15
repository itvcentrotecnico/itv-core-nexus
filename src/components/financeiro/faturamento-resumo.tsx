import { formatCurrencyBRL } from "@/lib/format";
import { faturamentoServicosAcessorios } from "@/lib/linhas-negocio";

export function FaturamentoResumo({ total, servicos, acessorios, televisores, estornos = 0 }: {
  total: number;
  servicos: number;
  acessorios: number;
  televisores: number;
  /** Estornos do período, já descontados dos valores acima. */
  estornos?: number;
}) {
  const cards = [
    { titulo: "Faturamento total da empresa", valor: total, detalhe: "Inclui serviços, acessórios e venda de televisores" },
    { titulo: "Faturamento de Serviços + Acessórios", valor: faturamentoServicosAcessorios(servicos, acessorios), detalhe: "Não inclui venda de televisores" },
    { titulo: "Receita de Venda de Televisores", valor: televisores, detalhe: "Apresentada à parte; já incluída no total da empresa" },
  ];
  return <section aria-label="Composição do faturamento" className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map((c, i) => <div key={c.titulo} className={`min-w-0 rounded-xl border bg-card p-4 ${i === 0 ? "border-primary/40" : "border-border"}`}>
        <h3 className="text-sm font-semibold text-card-foreground">{c.titulo}</h3>
        <p className="mt-2 font-display text-xl font-bold tabular-nums text-card-foreground">{formatCurrencyBRL(c.valor)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{c.detalhe}</p>
      </div>)}
    </div>
    <p className="text-xs text-muted-foreground">Serviços: <strong>{formatCurrencyBRL(servicos)}</strong> · Acessórios: <strong>{formatCurrencyBRL(acessorios)}</strong>. Faturamento após descontos, antes das taxas de recebimento.</p>
    {estornos > 0 && <p className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">Antes dos estornos: <strong className="text-foreground">{formatCurrencyBRL(Math.round((total + estornos) * 100) / 100)}</strong> · (−) Estornos: <strong className="text-destructive">{formatCurrencyBRL(estornos)}</strong> · = Líquido: <strong className="text-foreground">{formatCurrencyBRL(total)}</strong>. Os valores acima já estão líquidos de estornos.</p>}
  </section>;
}