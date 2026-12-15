import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { GRUPO_RECEITA_LABEL, round2, type GrupoReceita } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO } from "@/lib/format";
import { mensagemErro } from "@/lib/erros";
import { FaturamentoResumo } from "@/components/financeiro/faturamento-resumo";

interface Linha {
  liquida_conta_receber_id?: string | null;
  status: string;
  valor_final: number;
  grupo_receita?: GrupoReceita | null;
}

/** Cards de receita por categoria do período filtrado. Soma das 3 = Faturamento Total. */
export function ReceitaCategorias({ lancamentos, estornos }: { lancamentos: Linha[]; estornos?: { valor: number; servicos: number; acessorios: number; venda_tv: number } | undefined }) {
  const t = useMemo(() => {
    const r = { total: 0, servicos: 0, acessorios: 0, venda_tv: 0, sem: 0 };
    for (const l of lancamentos) {
      if (l.status !== "ativo" || l.liquida_conta_receber_id) continue;
      r.total += l.valor_final;
      if (l.grupo_receita) r[l.grupo_receita] += l.valor_final;
      else r.sem += l.valor_final;
    }
    return {
      total: round2(r.total - (estornos?.valor ?? 0)),
      servicos: round2(r.servicos - (estornos?.servicos ?? 0)),
      acessorios: round2(r.acessorios - (estornos?.acessorios ?? 0)),
      venda_tv: round2(r.venda_tv - (estornos?.venda_tv ?? 0)),
      sem: round2(r.sem),
    };
  }, [lancamentos, estornos]);

  return (
    <div className="space-y-2">
      <FaturamentoResumo total={t.total} servicos={t.servicos} acessorios={t.acessorios} televisores={t.venda_tv} estornos={estornos?.valor ?? 0} />
      {t.sem > 0 && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {formatCurrencyBRL(t.sem)} no período sem categoria — aguardando revisão da Gerência.
        </p>
      )}
    </div>
  );
}

interface Pendente {
  id: string;
  data: string;
  os: string | null;
  cliente: string | null;
  descricao: string | null;
  tipo: string;
  valor: number;
}

/** Revisão de classificação: somente Gerência (caixa:administrar). */
export function RevisaoClassificacao() {
  const qc = useQueryClient();
  const [classificados, setClassificados] = useState<Set<string>>(new Set());
  const q = useQuery({
    queryKey: ["caixa", "sem-classificacao"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("caixa_receitas_sem_classificacao" as never);
      if (error) throw error;
      const r = data as unknown as { ok: boolean; itens?: Pendente[] };
      return r.ok ? (r.itens ?? []) : [];
    },
  });

  async function classificar(id: string, grupo: GrupoReceita) {
    const { data, error } = await supabase.rpc(
      "caixa_classificar_receita" as never,
      { p_id: id, p_grupo: grupo } as never,
    );
    const r = data as unknown as { ok: boolean; message?: string } | null;
    if (error || !r?.ok) {
      toast.error(error ? mensagemErro(error) : (r?.message ?? "Não foi possível classificar."));
      return;
    }
    setClassificados((prev) => new Set(prev).add(id));
    toast.success(`Classificado como ${GRUPO_RECEITA_LABEL[grupo]}.`);
    const keys = ["caixa", "dashboard-indicadores", "dashboard-meta-principal", "projecao-mes", "projecao-semana", "projecao-metas-linhas", "receitas-linhas"];
    for (const k of keys) void qc.invalidateQueries({ queryKey: [k] });
  }

  const itens = (q.data ?? []).filter((i) => !classificados.has(i.id));
  if (!itens.length) return null;

  return (
    <div className="rounded-xl border border-destructive/30 bg-card p-4">
      <p className="font-display text-sm font-bold text-card-foreground">
        Revisão de classificação — {itens.length} receita(s)
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Lançamentos antigos do tipo "Outros" aguardam classificação autorizada da Gerência. Cada receita conta na meta da sua linha e no total ITV.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {itens.map((i) => (
          <li key={i.id} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium text-foreground">
                {formatCurrencyBRL(i.valor)} · {i.descricao || i.tipo}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateOnlyISO(i.data)}
                {i.os ? ` · OS/ref: ${i.os}` : ""}
                {i.cliente ? ` · ${i.cliente}` : ""}
              </p>
            </div>
            <div className="flex gap-1">
              {(Object.keys(GRUPO_RECEITA_LABEL) as GrupoReceita[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => void classificar(i.id, g)}
                  className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-semibold uppercase hover:border-primary hover:text-primary"
                >
                  {GRUPO_RECEITA_LABEL[g]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
