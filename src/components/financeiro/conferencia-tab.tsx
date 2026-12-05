import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { rpcFin } from "./shared";
import {
  CONFERENCIA_INICIO_PADRAO, diferencaConferencia, type ConferenciaItem, type ConferenciaIndicadores,
  type ContaBancaria, type EspecieDia, type StatusConferencia,
} from "@/lib/financeiro-conferencia";

const money = (n: number | null | undefined) => formatCurrencyBRL(n ?? 0);
const STATUS_LABEL: Record<StatusConferencia, { label: string; cls: string }> = {
  pendente: { label: "Pendente", cls: "bg-muted text-muted-foreground" },
  conferido: { label: "Conferido", cls: "bg-primary/10 text-primary" },
  divergente: { label: "Divergente", cls: "bg-destructive/10 text-destructive" },
};

export function useContasBancarias() {
  return useQuery({
    queryKey: ["financeiro", "contas-bancarias"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contas_bancarias").select("*").order("nome");
      if (error) throw error;
      return (data ?? []) as ContaBancaria[];
    },
  });
}

export function ConferenciaTab({ podeEditar }: { podeEditar: boolean }) {
  const qc = useQueryClient();
  const [inicio, setInicio] = useState(CONFERENCIA_INICIO_PADRAO);
  const [fim, setFim] = useState(todayManausISO());
  const [conta, setConta] = useState("");
  const [status, setStatus] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [alvo, setAlvo] = useState<{ item: ConferenciaItem; modo: StatusConferencia } | null>(null);
  const contas = useContasBancarias();

  const lista = useQuery({
    queryKey: ["financeiro", "conferencia", inicio, fim, conta, status],
    queryFn: () => rpcFinRaw<ConferenciaItem[]>("fin_conferencias_listar", {
      p_inicio: inicio, p_fim: fim, p_conta: conta || null, p_status: status || null,
    }),
  });
  const ind = useQuery({
    queryKey: ["financeiro", "conferencia-ind", inicio, fim],
    queryFn: () => rpcFinRaw<ConferenciaIndicadores>("fin_conferencia_indicadores", { p_inicio: inicio, p_fim: fim }),
  });
  const especie = useQuery({
    queryKey: ["financeiro", "conferencia-especie", inicio, fim],
    queryFn: () => rpcFinRaw<EspecieDia[]>("fin_conferencia_especie", { p_inicio: inicio, p_fim: fim }),
  });

  const itens = lista.data ?? [];
  const porDia = useMemo(() => {
    const m = new Map<string, ConferenciaItem[]>();
    for (const i of itens) m.set(i.data, [...(m.get(i.data) ?? []), i]);
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [itens]);

  const refresh = () => {
    setSel(new Set());
    void qc.invalidateQueries({ queryKey: ["financeiro"] });
    void qc.invalidateQueries({ queryKey: ["caixa"] });
  };

  const conferirLote = async () => {
    try {
      const r = await rpcFin<{ ok: boolean; total?: number; message?: string }>("fin_conferir", {
        p_ids: [...sel], p_status: "conferido",
      });
      toast.success(`${r.total ?? 0} recebimento(s) conferido(s) pelo líquido previsto.`);
      refresh();
    } catch (e) { toast.error((e as Error).message); }
  };

  const i = ind.data;
  const pct = i && i.total > 0 ? (100 * i.conferidos) / i.total : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div><label className={labelClass} htmlFor="cf-ini">De</label>
          <input id="cf-ini" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={inputClass} /></div>
        <div><label className={labelClass} htmlFor="cf-fim">Até</label>
          <input id="cf-fim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} className={inputClass} /></div>
        <div><label className={labelClass} htmlFor="cf-conta">Conta</label>
          <select id="cf-conta" value={conta} onChange={(e) => setConta(e.target.value)} className={inputClass}>
            <option value="">Todas</option>
            {(contas.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select></div>
        <div><label className={labelClass} htmlFor="cf-st">Situação</label>
          <select id="cf-st" value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
            <option value="">Todas</option><option value="pendente">Pendente</option>
            <option value="conferido">Conferido</option><option value="divergente">Divergente</option>
          </select></div>
        {podeEditar && sel.size > 0 && (
          <Button onClick={conferirLote}><CheckCircle2 className="size-4" /> Conferir {sel.size} selecionado(s)</Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Conferido no período" value={`${pct.toFixed(0)}%`} sub={`${i?.conferidos ?? 0} de ${i?.total ?? 0} recebimentos`} />
        <Kpi label="Pendente de conferência" value={money(i?.valor_pendente)} />
        <Kpi label="Divergências abertas" value={String(i?.divergencias ?? 0)} sub={money(i?.valor_divergente)} bad={(i?.divergencias ?? 0) > 0} />
        <Kpi label="Valor conferido" value={money(i?.valor_conferido)} sub={`de ${money(i?.valor_total)}`} />
      </div>

      {(i?.por_adquirente.length ?? 0) > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="mb-2 text-sm font-semibold">Taxa real × prevista (recebimentos conferidos)</p>
          <div className="space-y-1 text-sm">
            {i!.por_adquirente.map((a) => (
              <div key={a.adquirente} className="flex justify-between gap-2">
                <span>{a.adquirente}</span>
                <span className={cn(a.taxa_real_pct != null && a.taxa_prevista_pct != null && a.taxa_real_pct > a.taxa_prevista_pct && "text-destructive")}>
                  real {a.taxa_real_pct ?? "—"}% · prevista {a.taxa_prevista_pct ?? "—"}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {lista.isLoading && <p className="text-sm text-muted-foreground">Carregando recebimentos…</p>}
      {lista.error && <p className="text-sm text-destructive">{(lista.error as Error).message}</p>}
      {!lista.isLoading && itens.length === 0 && <p className="text-sm text-muted-foreground">Sem recebimentos no período.</p>}

      {porDia.map(([dia, lst]) => {
        const pend = lst.filter((x) => x.status !== "conferido");
        const todosSel = pend.length > 0 && pend.every((x) => sel.has(x.pagamento_id));
        return (
          <section key={dia} className="rounded-xl border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
              <p className="font-semibold">{formatDateOnlyISO(dia)} {lst[0]?.dia_fechado && <span className="ml-1 text-xs text-muted-foreground">· dia fechado</span>}</p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>Bruto {money(lst.reduce((s, x) => s + Number(x.bruto), 0))}</span>
                {podeEditar && pend.length > 0 && (
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={todosSel} onChange={(e) => {
                      const n = new Set(sel); for (const x of pend) e.target.checked ? n.add(x.pagamento_id) : n.delete(x.pagamento_id); setSel(n);
                    }} /> selecionar pendentes
                  </label>
                )}
              </div>
            </header>
            <ul className="divide-y divide-border">
              {lst.map((x) => {
                const dif = diferencaConferencia(x.valor_liquido_real, x.liquido_previsto);
                const st = STATUS_LABEL[x.status];
                return (
                  <li key={x.pagamento_id} className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center">
                    {podeEditar && x.status !== "conferido" && (
                      <input type="checkbox" aria-label="Selecionar" checked={sel.has(x.pagamento_id)} onChange={(e) => {
                        const n = new Set(sel); e.target.checked ? n.add(x.pagamento_id) : n.delete(x.pagamento_id); setSel(n);
                      }} />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">OS {x.os ?? "—"} · {x.cliente ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {x.forma}{x.adquirente ? ` · ${x.adquirente}` : ""}{x.parcelas > 1 ? ` · ${x.parcelas}x` : ""} · {x.conta ?? "sem conta vinculada"} · crédito previsto {formatDateOnlyISO(x.data_prevista_credito)}
                      </p>
                      {x.motivo && <p className="text-xs text-destructive">Motivo: {x.motivo}</p>}
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-right text-xs sm:w-80">
                      <div><p className="text-muted-foreground">Bruto</p><p>{money(x.bruto)}</p></div>
                      <div><p className="text-muted-foreground">Líq. previsto</p><p>{money(x.liquido_previsto)}</p><p className="text-muted-foreground">taxa {money(x.taxa_prevista)}</p></div>
                      <div><p className="text-muted-foreground">Líq. real</p><p>{x.valor_liquido_real != null ? money(x.valor_liquido_real) : "—"}</p>
                        {dif != null && dif !== 0 && <p className={dif < 0 ? "font-semibold text-destructive" : "font-semibold text-primary"}>{dif > 0 ? "+" : ""}{money(dif)}</p>}</div>
                    </div>
                    <div className="flex items-center gap-2 sm:w-56 sm:justify-end">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", st.cls)}>{st.label}</span>
                      {x.status === "conferido" && x.dia_fechado && <Lock className="size-3.5 text-muted-foreground" aria-label="Travado no Caixa" />}
                      {podeEditar && (
                        <select aria-label="Ação" value="" className="rounded-md border border-border bg-background px-2 py-1 text-xs"
                          onChange={(e) => e.target.value && setAlvo({ item: x, modo: e.target.value as StatusConferencia })}>
                          <option value="">Ação…</option><option value="conferido">Conferir</option>
                          <option value="divergente">Divergente</option><option value="pendente">Voltar a pendente</option>
                        </select>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <section className="rounded-xl border border-border bg-card p-4">
        <p className="mb-2 text-sm font-semibold">Dinheiro em espécie × fechamento de caixa</p>
        {(especie.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Sem fechamentos no período.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-xs">
            <thead className="text-muted-foreground"><tr><th className="text-left">Dia</th><th className="text-right">Entradas</th><th className="text-right">Sangrias</th><th className="text-right">Esperado</th><th className="text-right">Contado</th><th className="text-right">Diferença</th></tr></thead>
            <tbody>{especie.data!.map((d) => (
              <tr key={d.data} className="border-t border-border"><td>{formatDateOnlyISO(d.data)}</td><td className="text-right">{money(d.entradas_dinheiro)}</td>
                <td className="text-right">{money(d.sangrias)}</td><td className="text-right">{money(d.esperado)}</td><td className="text-right">{money(d.informado)}</td>
                <td className={cn("text-right", Number(d.diferenca) !== 0 && "font-semibold text-destructive")}>{money(d.diferenca)}</td></tr>
            ))}</tbody></table></div>
        )}
      </section>

      {alvo && <ConferirDialog alvo={alvo} onClose={() => setAlvo(null)} onDone={() => { setAlvo(null); refresh(); }} />}
    </div>
  );
}

function ConferirDialog({ alvo, onClose, onDone }: { alvo: { item: ConferenciaItem; modo: StatusConferencia }; onClose: () => void; onDone: () => void }) {
  const { item, modo } = alvo;
  const [valor, setValor] = useState<number | null>(item.valor_liquido_real ?? Number(item.liquido_previsto));
  const [data, setData] = useState(item.data_credito ?? todayManausISO());
  const [motivo, setMotivo] = useState(item.motivo ?? "");
  const [busy, setBusy] = useState(false);
  const dif = diferencaConferencia(valor, item.liquido_previsto);
  const salvar = async () => {
    if (modo === "divergente" && !motivo.trim()) { toast.error("Informe o motivo da divergência."); return; }
    setBusy(true);
    try {
      await rpcFin("fin_conferir", {
        p_ids: [item.pagamento_id], p_status: modo,
        p_valor_liquido: modo === "pendente" ? null : valor, p_data_credito: modo === "pendente" ? null : data,
        p_motivo: motivo.trim() || null,
      });
      toast.success("Conferência registrada.");
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{modo === "conferido" ? "Conferir recebimento" : modo === "divergente" ? "Marcar divergência" : "Voltar a pendente"}</DialogTitle>
          <DialogDescription>OS {item.os ?? "—"} · {item.forma} · bruto {money(item.bruto)} · líquido previsto {money(item.liquido_previsto)}</DialogDescription>
        </DialogHeader>
        {modo !== "pendente" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="cf-valor">Líquido creditado</label><MoneyInput id="cf-valor" value={valor} onChange={setValor} /></div>
            <div><label className={labelClass} htmlFor="cf-data">Data do crédito</label><input id="cf-data" type="date" className={inputClass} value={data} onChange={(e) => setData(e.target.value)} /></div>
            {dif != null && dif !== 0 && (
              <p className="flex items-center gap-1 text-sm text-destructive sm:col-span-2"><AlertTriangle className="size-4" /> Diferença de {money(dif)} em relação ao previsto.</p>
            )}
          </div>
        )}
        {modo !== "pendente" && (
          <div><label className={labelClass} htmlFor="cf-mot">Motivo {modo === "divergente" ? "*" : "(opcional)"}</label>
            <Textarea id="cf-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Voltar</Button>
          <Button onClick={salvar} disabled={busy}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Kpi({ label, value, sub, bad }: { label: string; value: string; sub?: string; bad?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 font-display text-xl font-bold", bad && "text-destructive")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** RPC de leitura que devolve JSON direto (sem envelope ok). */
async function rpcFinRaw<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const call = supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
  const { data, error } = await call.call(supabase, fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}
