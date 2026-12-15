import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LINHAS, LINHA_LABEL, type ReceitaLinha } from "@/lib/linhas-negocio";
import { round2 } from "@/lib/caixa";
import { formatCurrencyBRL } from "@/lib/format";
import { FaturamentoResumo } from "./faturamento-resumo";

export function ReceitasLinhas({ from, to }: { from: string; to: string }) {
  const q = useQuery({ queryKey: ["receitas-linhas", from, to], queryFn: async () => {
    const { data, error } = await supabase.rpc("faturamento_por_linha", { p_from: from, p_to: to });
    if (error) throw error;
    return data as unknown as { ok: boolean; linhas: Record<string, ReceitaLinha> };
  } });
  if (q.isLoading) return <div className="h-24 animate-pulse rounded-md bg-muted" />;
  if (q.error || !q.data?.ok) return <p className="text-sm text-destructive">Não foi possível carregar as receitas por linha.</p>;
  const servicos = Number(q.data.linhas["servicos"]?.valor_final ?? 0);
  const acessorios = Number(q.data.linhas["acessorios"]?.valor_final ?? 0);
  const televisores = Number(q.data.linhas["venda_tv"]?.valor_final ?? 0);
  const estornos = round2(LINHAS.reduce((a, g) => a + Number(q.data.linhas[g]?.estornos ?? 0), 0));
  return <div className="space-y-4">
    <FaturamentoResumo total={round2(servicos + acessorios + televisores)} servicos={servicos} acessorios={acessorios} televisores={televisores} estornos={estornos} />
    <section className="grid gap-3 sm:grid-cols-3" aria-label="Receitas líquidas por linha de negócio">{LINHAS.map(g => <div key={g} className="border-l-2 border-border py-2 pl-3"><h3 className="text-xs font-semibold">{LINHA_LABEL[g]} — após taxas</h3><p className="mt-1 font-semibold tabular-nums">{formatCurrencyBRL(q.data?.linhas[g]?.receita_liquida ?? 0)}</p></div>)}</section>
  </div>;
}