import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCircle2, Send } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatCurrencyBRL, formatDateOnlyISO } from "@/lib/format";
import {
  BOLETO_SITUACAO,
  boletoAtrasado,
  boletosParaLembrar,
  boletosParaPedir,
  type BoletoCompensacaoItem,
  type BoletoCompensacaoPainel,
} from "@/lib/boleto-compensacao";
import { cn } from "@/lib/utils";

export function useBoletosCompensacao(enabled = true) {
  return useQuery({
    queryKey: ["caixa", "boletos-compensacao"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("boleto_compensacao_painel");
      if (error) throw error;
      return data as unknown as BoletoCompensacaoPainel;
    },
  });
}

export function BoletoCompensacaoAvisos() {
  const painel = useBoletosCompensacao();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const hoje = painel.data?.hoje ?? new Date().toISOString().slice(0, 10);
  const itens = painel.data?.itens ?? [];
  const lembretes = boletosParaLembrar(itens, hoje);
  const pedidos = boletosParaPedir(itens, hoje);
  const respostas = itens.filter((item) => item.boleto_situacao === "compensado");

  async function pedir(ids: string[]) {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("boleto_compensacao_pedir", { p_ids: ids });
      if (error) throw error;
      const result = data as unknown as { ok: boolean; message?: string; total?: number };
      if (!result.ok) throw new Error(result.message ?? "Não foi possível pedir a verificação.");
      toast.success(`${result.total} ${result.total === 1 ? "boleto enviado" : "boletos enviados"} ao Financeiro.`);
      await qc.invalidateQueries({ queryKey: ["caixa", "boletos-compensacao"] });
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!painel.data?.ok || (lembretes.length === 0 && respostas.length === 0)) return null;
  const total = lembretes.reduce((soma, item) => soma + Number(item.saldo), 0);

  return (
    <section className="space-y-3 rounded-xl border border-warning/40 bg-warning/5 p-4" aria-label="Lembretes de compensação de boletos">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 size-5 shrink-0 text-warning-foreground" />
          <div>
            <h2 className="font-display text-sm font-bold">Boletos para compensar hoje ({lembretes.length}) — {formatCurrencyBRL(total)}</h2>
            <p className="mt-1 text-xs text-muted-foreground">Peça ao Financeiro a verificação. Os atrasados continuam aqui até a resposta.</p>
          </div>
        </div>
        {pedidos.length > 0 && <Button size="sm" disabled={busy} onClick={() => void pedir(pedidos.map((item) => item.id))}><Send className="size-4" />Pedir todos de hoje</Button>}
      </div>
      <ul className="space-y-2">
        {lembretes.map((item) => <LembreteLinha key={item.id} item={item} hoje={hoje} busy={busy} onPedir={() => void pedir([item.id])} />)}
      </ul>
      {respostas.length > 0 && (
        <div className="border-t border-border pt-3">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Respostas do Financeiro</p>
          <ul className="space-y-2">{respostas.slice(0, 5).map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2 text-sm">
              <CheckCircle2 className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate">{item.os ? `OS ${item.os} · ` : ""}{item.cliente}</span>
              <strong className="text-primary">Compensado ✓</strong>
            </li>
          ))}</ul>
        </div>
      )}
    </section>
  );
}

function LembreteLinha({ item, hoje, busy, onPedir }: { item: BoletoCompensacaoItem; hoje: string; busy: boolean; onPedir: () => void }) {
  const situacao = BOLETO_SITUACAO[item.boleto_situacao];
  const podePedir = item.boleto_situacao === "aguardando_compensacao" || item.boleto_situacao === "nao_compensado";
  return (
    <li className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{item.os ? `OS ${item.os} · ` : ""}{item.cliente}</p>
          <p className="mt-1 text-xs text-muted-foreground">Previsto {formatDateOnlyISO(item.data_compensacao_prevista)}{boletoAtrasado(item, hoje) ? " · atrasado" : ""}</p>
        </div>
        <strong className="text-right font-display tabular-nums">{formatCurrencyBRL(item.saldo)}</strong>
        {podePedir && <Button size="sm" variant="outline" disabled={busy} onClick={onPedir}><Send className="size-4" />Pedir verificação ao Financeiro</Button>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", situacao.className)}>{situacao.label}</span>
        {item.motivo_nao_compensado && <span className="text-xs text-destructive">Motivo: {item.motivo_nao_compensado}</span>}
      </div>
    </li>
  );
}
