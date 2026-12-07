import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LINHAS, LINHA_LABEL, type ReceitaLinha } from "@/lib/linhas-negocio";
import { formatCurrencyBRL } from "@/lib/format";

export function ReceitasLinhas({ from, to }: { from: string; to: string }) {
  const q = useQuery({ queryKey: ["receitas-linhas", from, to], queryFn: async () => {
    const { data, error } = await supabase.rpc("faturamento_por_linha", { p_from: from, p_to: to });
    if (error) throw error;
    return data as unknown as { ok: boolean; linhas: Record<string, ReceitaLinha> };
  } });
  if (q.isLoading) return <div className="h-24 animate-pulse rounded-md bg-muted" />;
  if (q.error || !q.data?.ok) return <p className="text-sm text-destructive">Não foi possível carregar as receitas por linha.</p>;
  return <section className="grid gap-3 sm:grid-cols-3" aria-label="Receitas por linha de negócio">{LINHAS.map(g => <div key={g} className="border-l-2 border-primary py-2 pl-3"><h3 className="text-sm font-semibold">{LINHA_LABEL[g]}</h3><p className="mt-1 text-right font-display text-xl font-bold tabular-nums">{formatCurrencyBRL(q.data?.linhas[g]?.valor_final ?? 0)}</p><p className="text-right text-xs text-muted-foreground">Líquida {formatCurrencyBRL(q.data?.linhas[g]?.receita_liquida ?? 0)}</p></div>)}</section>;
}