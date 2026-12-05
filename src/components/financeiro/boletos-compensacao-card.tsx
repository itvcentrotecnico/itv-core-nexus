import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import type { BoletoCompensacaoItem } from "@/lib/boleto-compensacao";
import { useBoletosCompensacao } from "@/components/caixa/boleto-compensacao";
import { useContasBancarias } from "./conferencia-tab";

export function BoletosCompensacaoCard() {
  const painel = useBoletosCompensacao();
  const [aberto, setAberto] = useState(false);
  const [compensar, setCompensar] = useState<BoletoCompensacaoItem | null>(null);
  const [recusar, setRecusar] = useState<BoletoCompensacaoItem | null>(null);
  const pedidos = (painel.data?.itens ?? []).filter((item) => item.boleto_situacao === "verificacao_solicitada" && item.status_conta !== "recebido" && item.status_conta !== "cancelado");
  const total = pedidos.reduce((soma, item) => soma + Number(item.saldo), 0);

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><BellRing className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">Boletos para verificar</h3>
          <p className="mt-1 text-2xl font-bold tabular-nums">{pedidos.length} <span className="text-sm font-medium text-muted-foreground">{pedidos.length === 1 ? "pedido" : "pedidos"}</span></p>
          <p className="text-right font-display font-bold tabular-nums">{formatCurrencyBRL(total)}</p>
        </div>
      </div>
      {pedidos.length > 0 && <Button variant="ghost" size="sm" className="mt-3 w-full" onClick={() => setAberto((valor) => !valor)}>{aberto ? "Ocultar lista" : "Ver pedidos dos vendedores"}</Button>}
      {aberto && <ul className="mt-3 space-y-2 border-t border-border pt-3">{pedidos.map((item) => (
        <li key={item.id} className="rounded-lg bg-secondary/50 p-3">
          <p className="text-sm font-semibold">{item.os ? `OS ${item.os} · ` : ""}{item.cliente}</p>
          <p className="mt-1 text-xs text-muted-foreground">{item.responsavel ?? "Vendedor"} · previsto {formatDateOnlyISO(item.data_compensacao_prevista)} · <strong className="text-foreground">{formatCurrencyBRL(item.saldo)}</strong></p>
          <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" onClick={() => setCompensar(item)}><CheckCircle2 className="size-4" />Compensado</Button><Button size="sm" variant="outline" className="text-destructive" onClick={() => setRecusar(item)}><XCircle className="size-4" />Não compensado</Button></div>
        </li>
      ))}</ul>}
      {compensar && <CompensadoDialog item={compensar} onClose={() => setCompensar(null)} />}
      {recusar && <NaoCompensadoDialog item={recusar} onClose={() => setRecusar(null)} />}
    </section>
  );
}

function useRespostaCompensacao(onClose: () => void) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function responder(args: Record<string, unknown>) {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("boleto_compensacao_responder", args as never);
      if (error) throw error;
      const result = data as unknown as { ok: boolean; message?: string };
      if (!result.ok) throw new Error(result.message ?? "Resposta não registrada.");
      await Promise.all([qc.invalidateQueries({ queryKey: ["caixa"] }), qc.invalidateQueries({ queryKey: ["financeiro"] }), qc.invalidateQueries({ queryKey: ["dashboard-indicadores"] })]);
      onClose();
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  }
  return { busy, responder };
}

function CompensadoDialog({ item, onClose }: { item: BoletoCompensacaoItem; onClose: () => void }) {
  const contas = useContasBancarias();
  const [data, setData] = useState(todayManausISO());
  const [valor, setValor] = useState<number | null>(item.saldo);
  const [conta, setConta] = useState("");
  const { busy, responder } = useRespostaCompensacao(onClose);
  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Confirmar compensação</DialogTitle><DialogDescription>{item.cliente} · {formatCurrencyBRL(item.saldo)}. A conta será baixada integralmente e o recebimento nascerá conferido.</DialogDescription></DialogHeader>
    <div className="space-y-3"><div><label className={labelClass} htmlFor="bc-data">Data creditada *</label><input id="bc-data" type="date" max={todayManausISO()} className={inputClass} value={data} onChange={(e) => setData(e.target.value)} /></div><div><label className={labelClass}>Valor creditado *</label><MoneyInput value={valor} onChange={setValor} /></div><div><label className={labelClass} htmlFor="bc-conta">Conta bancária *</label><select id="bc-conta" className={inputClass} value={conta} onChange={(e) => setConta(e.target.value)}><option value="">Selecione</option>{(contas.data ?? []).filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div></div>
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button disabled={busy || !data || !valor || !conta} onClick={() => void responder({ p_conta_id: item.id, p_resultado: "compensado", p_data: data, p_valor: valor, p_conta_bancaria_id: conta })}>{busy ? "Confirmando…" : "Confirmar compensado"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

function NaoCompensadoDialog({ item, onClose }: { item: BoletoCompensacaoItem; onClose: () => void }) {
  const [motivo, setMotivo] = useState("");
  const { busy, responder } = useRespostaCompensacao(onClose);
  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Não compensado</DialogTitle><DialogDescription>{item.cliente} · o motivo volta para o vendedor cobrar o cliente.</DialogDescription></DialogHeader><div><label className={labelClass} htmlFor="bc-motivo">Motivo *</label><textarea id="bc-motivo" rows={3} className={inputClass} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div><DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button variant="destructive" disabled={busy || !motivo.trim()} onClick={() => void responder({ p_conta_id: item.id, p_resultado: "nao_compensado", p_motivo: motivo.trim() })}>{busy ? "Salvando…" : "Enviar resposta"}</Button></DialogFooter></DialogContent></Dialog>;
}
