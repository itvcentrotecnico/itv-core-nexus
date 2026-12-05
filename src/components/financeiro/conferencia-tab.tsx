import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  ChevronRight,
  Lock,
  RotateCcw,
  WalletCards,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  CONFERENCIA_INICIO_PADRAO,
  diferencaConferencia,
  type ConferenciaItem,
  type ConferenciaIndicadores,
  type ContaBancaria,
  type EspecieDia,
  type StatusConferencia,
} from "@/lib/financeiro-conferencia";
import {
  periodoConferencia,
  somarValores,
  type PeriodoConferencia,
} from "@/lib/financeiro-ui";
import { rpcFin, rpcFinRaw } from "./shared";
import { FinanceiroEmpty, FinanceiroError, FinanceiroLoading } from "./ui";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));
type FiltroStatus = StatusConferencia | "todos";

export interface ConferenciaAtalho {
  contaId: string | null;
  status: StatusConferencia;
  periodo: Exclude<PeriodoConferencia, "personalizado"> | null;
}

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

export function ConferenciaTab({ podeEditar, atalho }: { podeEditar: boolean; atalho: ConferenciaAtalho }) {
  const qc = useQueryClient();
  const hoje = todayManausISO();
  const periodoInicial = periodoConferencia(atalho.periodo ?? "padrao", hoje, CONFERENCIA_INICIO_PADRAO);
  const [inicio, setInicio] = useState(periodoInicial.inicio);
  const [fim, setFim] = useState(periodoInicial.fim);
  const [periodo, setPeriodo] = useState<PeriodoConferencia>(atalho.periodo ?? "padrao");
  const [conta, setConta] = useState(atalho.contaId ?? "");
  const [status, setStatus] = useState<FiltroStatus>(atalho.status);
  const [detalhe, setDetalhe] = useState<{ item: ConferenciaItem; modo: "detalhe" | "divergente" } | null>(null);
  const [confirmacao, setConfirmacao] = useState<{ ids: string[]; titulo: string; total: number } | null>(null);
  const [especieDivergente, setEspecieDivergente] = useState<{ dia: string; ids: string[] } | null>(null);
  const [ocultos, setOcultos] = useState<Set<string>>(new Set());
  const [saindo, setSaindo] = useState<Set<string>>(new Set());
  const [processando, setProcessando] = useState<Set<string>>(new Set());
  const contas = useContasBancarias();

  const lista = useQuery({
    queryKey: ["financeiro", "conferencia", inicio, fim],
    queryFn: () => rpcFinRaw<ConferenciaItem[]>("fin_conferencias_listar", {
      p_inicio: inicio,
      p_fim: fim,
      p_conta: null,
      p_status: null,
    }),
  });
  const ind = useQuery({
    queryKey: ["financeiro", "conferencia-ind", inicio, fim],
    queryFn: () => rpcFinRaw<ConferenciaIndicadores>("fin_conferencia_indicadores", { p_inicio: inicio, p_fim: fim }),
  });
  const especie = useQuery({
    queryKey: ["financeiro", "conferencia-especie", inicio, fim],
    queryFn: () => rpcFinRaw<EspecieDia[]>("fin_conferencia_especie", { p_inicio: inicio, p_fim: fim }),
    enabled: contas.data?.some((c) => c.id === conta && c.tipo === "especie") ?? false,
  });

  const itens = lista.data ?? [];
  const contasAtivas = useMemo(() => {
    const ordem = ["Sicredi", "Mercado Pago", "Dinheiro em espécie"];
    return (contas.data ?? []).filter((c) => c.ativo).sort((a, b) => {
      const ia = ordem.indexOf(a.nome);
      const ib = ordem.indexOf(b.nome);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.nome.localeCompare(b.nome);
    });
  }, [contas.data]);
  const contaAtiva = contasAtivas.find((c) => c.id === conta);
  const ehEspecie = contaAtiva?.tipo === "especie";

  useEffect(() => {
    if (conta || contasAtivas.length === 0 || !lista.data) return;
    const primeiraComPendencia = contasAtivas.find((c) => itens.some((item) => item.conta_id === c.id && item.status === status));
    const primeiraNaoEspecie = contasAtivas.find((c) => c.tipo !== "especie");
    setConta((primeiraComPendencia ?? primeiraNaoEspecie ?? contasAtivas[0])?.id ?? "sem-vinculo");
  }, [conta, contasAtivas, itens, lista.data, status]);

  useEffect(() => {
    setOcultos(new Set());
    setSaindo(new Set());
  }, [conta, status, inicio, fim]);

  useEffect(() => {
    if (!lista.data) return;
    setOcultos((anterior) => {
      if (anterior.size === 0) return anterior;
      const novo = new Set(anterior);
      for (const id of anterior) {
        const item = lista.data?.find((linha) => linha.pagamento_id === id);
        if (item?.status === "pendente") novo.delete(id);
      }
      return novo;
    });
  }, [lista.data]);

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["financeiro"] }),
      qc.invalidateQueries({ queryKey: ["caixa"] }),
    ]);
  };

  const desfazer = async (ids: string[]) => {
    try {
      await rpcFin("fin_conferir", { p_ids: ids, p_status: "pendente" });
      setOcultos((anterior) => {
        const novo = new Set(anterior);
        ids.forEach((id) => novo.delete(id));
        return novo;
      });
      await refresh();
      toast.success("Conferência desfeita.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const finalizarAcao = (ids: string[], mensagem: string, novoStatus: StatusConferencia) => {
    if (status !== "todos" && status !== novoStatus) {
      setOcultos((anterior) => new Set([...anterior, ...ids]));
      setSaindo((anterior) => new Set([...anterior, ...ids]));
      window.setTimeout(() => {
        setSaindo((anterior) => {
          const novo = new Set(anterior);
          ids.forEach((id) => novo.delete(id));
          return novo;
        });
      }, 220);
    }
    toast.success(mensagem, {
      duration: 5000,
      action: { label: "Desfazer", onClick: () => void desfazer(ids) },
    });
    void refresh();
  };

  const conferirIds = async (ids: string[]) => {
    if (ids.length === 0) return;
    setProcessando((anterior) => new Set([...anterior, ...ids]));
    try {
      const resultado = await rpcFin<{ ok: boolean; total?: number }>("fin_conferir", { p_ids: ids, p_status: "conferido" });
      finalizarAcao(ids, `${resultado.total ?? ids.length} ${ids.length === 1 ? "recebimento conferido" : "recebimentos conferidos"}.`, "conferido");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setProcessando((anterior) => {
        const novo = new Set(anterior);
        ids.forEach((id) => novo.delete(id));
        return novo;
      });
    }
  };

  const aplicarPeriodo = (atalhoPeriodo: Exclude<PeriodoConferencia, "personalizado">) => {
    const novo = periodoConferencia(atalhoPeriodo, hoje, CONFERENCIA_INICIO_PADRAO);
    setInicio(novo.inicio);
    setFim(novo.fim);
    setPeriodo(atalhoPeriodo);
  };

  const itensConta = itens.filter((item) => conta === "sem-vinculo" ? !item.conta_id : item.conta_id === conta);
  const porDia = useMemo(() => {
    const grupos = new Map<string, ConferenciaItem[]>();
    for (const item of itensConta) grupos.set(item.data, [...(grupos.get(item.data) ?? []), item]);
    return [...grupos.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [itensConta]);
  const temSemVinculo = itens.some((item) => !item.conta_id);
  const diferencaReal = somarValores(itens.filter((item) => item.status === "conferido"), (item) => Number(item.diferenca ?? 0));
  const pct = ind.data && ind.data.total > 0 ? (100 * ind.data.conferidos) / ind.data.total : 0;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold">Conferir recebimentos</h2>
        <p className="text-sm text-muted-foreground">Compare o total do dia com o extrato da conta. O Caixa não é alterado.</p>
      </div>

      <div className="rounded-xl border border-border bg-card p-3">
        <div className="flex gap-1 overflow-x-auto pb-1" aria-label="Atalhos de período">
          {([
            ["padrao", "Desde 01/12"],
            ["hoje", "Hoje"],
            ["ontem", "Ontem"],
            ["semana", "Esta semana"],
            ["mes", "Este mês"],
          ] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => aplicarPeriodo(key)} className={cn("min-h-9 shrink-0 rounded-md px-3 text-xs font-semibold", periodo === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary")}>{label}</button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:max-w-md">
          <div><label className="mb-1 block text-[11px] text-muted-foreground" htmlFor="cf-ini">De</label><input id="cf-ini" type="date" value={inicio} onChange={(e) => { setInicio(e.target.value); setPeriodo("personalizado"); }} className={inputClass} /></div>
          <div><label className="mb-1 block text-[11px] text-muted-foreground" htmlFor="cf-fim">Até</label><input id="cf-fim" type="date" value={fim} onChange={(e) => { setFim(e.target.value); setPeriodo("personalizado"); }} className={inputClass} /></div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Contas para conferir">
        {contasAtivas.map((c) => {
          const pendentes = itens.filter((item) => item.conta_id === c.id && item.status === "pendente").length;
          return <AccountTab key={c.id} label={c.nome} icon={c.tipo === "especie" ? <Banknote className="size-4" /> : <WalletCards className="size-4" />} count={pendentes} selected={conta === c.id} onClick={() => setConta(c.id)} />;
        })}
        {(temSemVinculo || conta === "sem-vinculo") && <AccountTab label="Sem vínculo" icon={<WalletCards className="size-4" />} count={itens.filter((item) => !item.conta_id && item.status === "pendente").length} selected={conta === "sem-vinculo"} onClick={() => setConta("sem-vinculo")} />}
      </div>

      <div className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-card sm:grid-cols-4">
        <CompactKpi label="Conferido" value={`${pct.toFixed(0)}%`} tone="good" />
        <CompactKpi label="Pendente" value={money(ind.data?.valor_pendente)} tone="warning" />
        <CompactKpi label="Divergências" value={String(ind.data?.divergencias ?? 0)} tone={(ind.data?.divergencias ?? 0) > 0 ? "bad" : undefined} />
        <CompactKpi label="Diferença real × prevista" value={`${diferencaReal > 0 ? "+" : ""}${money(diferencaReal)}`} tone={diferencaReal < 0 ? "bad" : undefined} />
      </div>

      {(ind.data?.por_adquirente.length ?? 0) > 0 && (
        <details className="rounded-lg border border-border bg-card px-3 py-2 text-xs">
          <summary className="cursor-pointer font-semibold">Taxas por adquirente</summary>
          <div className="mt-2 space-y-1">{ind.data!.por_adquirente.map((a) => <div key={a.adquirente} className="flex justify-between gap-3"><span>{a.adquirente}</span><span className={cn("text-right tabular-nums", a.taxa_real_pct != null && a.taxa_prevista_pct != null && a.taxa_real_pct > a.taxa_prevista_pct && "text-destructive")}>real {a.taxa_real_pct ?? "—"}% · prevista {a.taxa_prevista_pct ?? "—"}%</span></div>)}</div>
        </details>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg bg-secondary p-1" role="tablist" aria-label="Situação dos recebimentos">
          {([["pendente", "Pendentes"], ["conferido", "Conferidos"], ["divergente", "Divergentes"], ["todos", "Todos"]] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={status === key} onClick={() => setStatus(key)} className={cn("min-h-9 rounded-md px-3 text-xs font-semibold", status === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}>{label}</button>)}
        </div>
        {contaAtiva && <p className="text-xs text-muted-foreground">Conta: <strong className="text-foreground">{contaAtiva.nome}</strong></p>}
      </div>

      {(lista.isLoading || contas.isLoading) && <FinanceiroLoading linhas={3} />}
      {(lista.error || contas.error) && <FinanceiroError mensagem={((lista.error ?? contas.error) as Error).message} onRetry={() => { void lista.refetch(); void contas.refetch(); }} />}

      {!lista.isLoading && !lista.error && !ehEspecie && porDia.every(([, linhas]) => !linhas.some((item) => status === "todos" || item.status === status || saindo.has(item.pagamento_id))) && (
        <FinanceiroEmpty
          emDia={status === "pendente"}
          titulo={status === "pendente" ? "Tudo conferido nesta conta" : "Nenhum recebimento encontrado"}
          descricao={status === "pendente" ? "Não há pendências no período e conta selecionados." : "Ajuste o período ou veja outra situação."}
          acao={status === "pendente" ? "Ver conferidos" : "Ver todos"}
          onAcao={() => setStatus(status === "pendente" ? "conferido" : "todos")}
        />
      )}

      {!ehEspecie && porDia.map(([dia, linhasDia]) => {
        const linhas = linhasDia.filter((item) => (status === "todos" || item.status === status || saindo.has(item.pagamento_id)) && (!ocultos.has(item.pagamento_id) || saindo.has(item.pagamento_id)));
        if (linhas.length === 0) return null;
        const pendentesDia = linhasDia.filter((item) => item.status === "pendente");
        const conferidosDia = linhasDia.filter((item) => item.status === "conferido");
        const totalPrevisto = somarValores(linhasDia, (item) => Number(item.liquido_previsto));
        const totalConferido = somarValores(conferidosDia, (item) => Number(item.valor_liquido_real ?? item.liquido_previsto));
        const totalPendente = somarValores(pendentesDia, (item) => Number(item.liquido_previsto));
        return (
          <section key={dia} className="overflow-hidden rounded-xl border border-border bg-card">
            <header className="border-b border-border bg-secondary/40 p-3 sm:p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0"><h3 className="font-display text-sm font-bold">{formatDateOnlyISO(dia)} {linhasDia[0]?.dia_fechado && <span className="ml-1 inline-flex items-center gap-1 text-xs font-normal text-muted-foreground"><Lock className="size-3" /> dia fechado</span>}</h3><p className="text-xs text-muted-foreground">{linhasDia.length} recebimentos</p></div>
                {podeEditar && pendentesDia.length > 0 && <Button size="sm" onClick={() => setConfirmacao({ ids: pendentesDia.map((item) => item.pagamento_id), titulo: `Conferir ${formatDateOnlyISO(dia)}`, total: totalPendente })}><CheckCircle2 className="size-4" /> Bateu com o extrato — conferir o dia</Button>}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-right text-xs">
                <div><p className="text-left text-muted-foreground">Líquido previsto</p><p className="font-semibold tabular-nums">{money(totalPrevisto)}</p></div>
                <div><p className="text-left text-muted-foreground">Conferido</p><p className="font-semibold text-primary tabular-nums">{money(totalConferido)}</p></div>
                <div><p className="text-left text-muted-foreground">Pendente</p><p className={cn("font-semibold tabular-nums", totalPendente > 0 && "text-warning-foreground")}>{money(totalPendente)}</p></div>
              </div>
            </header>
            <ul className="divide-y divide-border">
              {linhas.map((item) => <RecebimentoLinha key={item.pagamento_id} item={item} podeEditar={podeEditar} saindo={saindo.has(item.pagamento_id)} processando={processando.has(item.pagamento_id)} onDetalhe={() => setDetalhe({ item, modo: "detalhe" })} onConferir={() => void conferirIds([item.pagamento_id])} onDivergente={() => setDetalhe({ item, modo: "divergente" })} />)}
            </ul>
          </section>
        );
      })}

      {ehEspecie && !lista.isLoading && (
        <EspecieConferencia
          dias={especie.data ?? []}
          itens={itensConta}
          status={status}
          podeEditar={podeEditar}
          loading={especie.isLoading}
          error={especie.error}
          onRetry={() => void especie.refetch()}
          onVerTodos={() => setStatus("todos")}
          onConferir={(dia, ids, total) => setConfirmacao({ ids, titulo: `Conferir dinheiro de ${formatDateOnlyISO(dia)}`, total })}
          onDivergente={(dia, ids) => setEspecieDivergente({ dia, ids })}
        />
      )}

      {detalhe && <ConferenciaDetalheDialog alvo={detalhe} onClose={() => setDetalhe(null)} onDone={(modo) => { setDetalhe(null); finalizarAcao([detalhe.item.pagamento_id], modo === "divergente" ? "Divergência registrada." : "Recebimento conferido.", modo); }} onPendente={async () => { await desfazer([detalhe.item.pagamento_id]); setDetalhe(null); }} />}

      {confirmacao && <Dialog open onOpenChange={(open) => !open && setConfirmacao(null)}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{confirmacao.titulo}</DialogTitle><DialogDescription>Você está conferindo {confirmacao.ids.length} {confirmacao.ids.length === 1 ? "recebimento" : "recebimentos"} pelo líquido previsto.</DialogDescription></DialogHeader><div className="rounded-lg bg-secondary p-4 text-center"><p className="text-xs text-muted-foreground">Total da conferência</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{money(confirmacao.total)}</p></div><p className="text-xs text-muted-foreground">Confirme somente se esse total bateu com o extrato ou com o dinheiro contado.</p><DialogFooter><Button variant="outline" onClick={() => setConfirmacao(null)}>Voltar</Button><Button onClick={() => { const atual = confirmacao; setConfirmacao(null); void conferirIds(atual.ids); }}><Check className="size-4" /> Bateu, conferir</Button></DialogFooter></DialogContent></Dialog>}

      {especieDivergente && <DivergenciaEspecieDialog alvo={especieDivergente} onClose={() => setEspecieDivergente(null)} onDone={async (motivo) => { try { await rpcFin("fin_conferir", { p_ids: especieDivergente.ids, p_status: "divergente", p_motivo: motivo }); setEspecieDivergente(null); finalizarAcao(especieDivergente.ids, "Divergência do dinheiro registrada.", "divergente"); } catch (error) { toast.error((error as Error).message); } }} />}
    </div>
  );
}

function AccountTab({ label, icon, count, selected, onClick }: { label: string; icon: React.ReactNode; count: number; selected: boolean; onClick: () => void }) {
  return <button type="button" role="tab" aria-selected={selected} onClick={onClick} className={cn("flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold", selected ? "border-primary bg-primary/5 text-primary" : "border-border bg-card text-muted-foreground")}>{icon}<span>{label}</span>{count > 0 && <span className={cn("rounded-full px-2 py-0.5 text-[11px] tabular-nums", selected ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>{count}</span>}</button>;
}

function CompactKpi({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" | "warning" | undefined }) {
  return <div className="min-w-0 p-3 first:border-0 [&:nth-child(n+3)]:border-t sm:[&:nth-child(n+3)]:border-t-0"><p className="text-[11px] leading-tight text-muted-foreground">{label}</p><p className={cn("mt-1 whitespace-nowrap text-right font-display text-xs font-bold tabular-nums sm:text-base", tone === "good" && "text-primary", tone === "bad" && "text-destructive", tone === "warning" && "text-warning-foreground")}>{value}</p></div>;
}

function RecebimentoLinha({ item, podeEditar, saindo, processando, onDetalhe, onConferir, onDivergente }: { item: ConferenciaItem; podeEditar: boolean; saindo: boolean; processando: boolean; onDetalhe: () => void; onConferir: () => void; onDivergente: () => void }) {
  const diferenca = diferencaConferencia(item.valor_liquido_real, item.liquido_previsto);
  return (
    <li className={cn("grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 p-3 transition-all duration-200 sm:px-4", saindo && "translate-x-2 opacity-0")}>
      <button type="button" onClick={onDetalhe} className="min-w-0 text-left" aria-label={`Detalhes da OS ${item.os ?? "sem OS"}`}>
        <p className="truncate text-sm font-semibold">OS {item.os ?? "—"} · {item.cliente ?? "Cliente não informado"}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.forma ?? "Forma não informada"}{item.parcelas > 1 ? ` · ${item.parcelas}x` : ""}{item.status !== "pendente" ? ` · ${item.status === "conferido" ? "Conferido" : "Não bateu"}` : ""}</p>
        {item.motivo && <p className="mt-1 truncate text-xs text-destructive">{item.motivo}</p>}
      </button>
      <button type="button" onClick={onDetalhe} className="text-right"><span className="block text-[11px] text-muted-foreground">Bruto {money(item.bruto)}</span><span className="block font-display text-sm font-bold tabular-nums">{money(item.liquido_previsto)}</span>{diferenca != null && diferenca !== 0 && <span className={cn("block text-[11px] font-semibold tabular-nums", diferenca < 0 ? "text-destructive" : "text-primary")}>{diferenca > 0 ? "+" : ""}{money(diferenca)}</span>}</button>
      <div className="flex items-center justify-end gap-2">
        {item.status === "conferido" ? <span className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-primary"><CheckCircle2 className="size-5" /> Conferido</span> : podeEditar ? <><Button variant="outline" size="icon" className="size-11 border-primary/40 text-primary" onClick={onConferir} disabled={processando} aria-label="Bateu, conferir pelo previsto"><Check className="size-5" /></Button><Button variant="outline" size="icon" className="size-11 border-destructive/30 text-destructive" onClick={onDivergente} disabled={processando} aria-label="Não bateu, marcar divergência"><AlertTriangle className="size-5" /></Button></> : <ChevronRight className="size-4 text-muted-foreground" />}
      </div>
    </li>
  );
}

function ConferenciaDetalheDialog({ alvo, onClose, onDone, onPendente }: { alvo: { item: ConferenciaItem; modo: "detalhe" | "divergente" }; onClose: () => void; onDone: (modo: "conferido" | "divergente") => void; onPendente: () => Promise<void> }) {
  const { item } = alvo;
  const [valor, setValor] = useState<number | null>(item.valor_liquido_real ?? Number(item.liquido_previsto));
  const [data, setData] = useState(item.data_credito ?? todayManausISO());
  const [motivo, setMotivo] = useState(item.motivo ?? "");
  const [busy, setBusy] = useState(false);
  const diferenca = diferencaConferencia(valor, item.liquido_previsto);

  const salvar = async (modo: "conferido" | "divergente") => {
    if (modo === "divergente" && !motivo.trim()) { toast.error("Informe o motivo da divergência."); return; }
    setBusy(true);
    try {
      await rpcFin("fin_conferir", { p_ids: [item.pagamento_id], p_status: modo, p_valor_liquido: valor, p_data_credito: data, p_motivo: motivo.trim() || null });
      onDone(modo);
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{alvo.modo === "divergente" ? "Não bateu" : "Detalhe do recebimento"}</DialogTitle><DialogDescription>OS {item.os ?? "—"} · {item.cliente ?? "Cliente não informado"}</DialogDescription></DialogHeader>
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-secondary/60 p-3 text-sm"><div><p className="text-xs text-muted-foreground">Forma</p><p className="font-semibold">{item.forma ?? "—"}{item.parcelas > 1 ? ` · ${item.parcelas}x` : ""}</p></div><div><p className="text-xs text-muted-foreground">Conta</p><p className="font-semibold">{item.conta ?? "Sem vínculo"}</p></div><div><p className="text-xs text-muted-foreground">Bruto</p><p className="text-right font-semibold tabular-nums">{money(item.bruto)}</p></div><div><p className="text-xs text-muted-foreground">Líquido previsto</p><p className="text-right font-semibold tabular-nums">{money(item.liquido_previsto)}</p></div><div><p className="text-xs text-muted-foreground">Taxa prevista</p><p className="text-right tabular-nums">{money(item.taxa_prevista)}</p></div><div><p className="text-xs text-muted-foreground">Crédito previsto</p><p className="text-right">{formatDateOnlyISO(item.data_prevista_credito)}</p></div></div>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className={labelClass} htmlFor="cf-valor">Líquido creditado</label><MoneyInput id="cf-valor" value={valor} onChange={setValor} /></div><div><label className={labelClass} htmlFor="cf-data">Data do crédito</label><input id="cf-data" type="date" className={inputClass} value={data} onChange={(e) => setData(e.target.value)} /></div></div>
        {diferenca != null && diferenca !== 0 && <p className="flex items-center gap-2 rounded-md bg-destructive/5 p-3 text-sm text-destructive"><AlertTriangle className="size-4" /> Diferença de {money(diferenca)} em relação ao previsto.</p>}
        <div><label className={labelClass} htmlFor="cf-mot">Motivo {alvo.modo === "divergente" ? "*" : "(opcional)"}</label><Textarea id="cf-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={alvo.modo === "divergente" ? "Explique o que não bateu" : "Anotação da conferência"} /></div>
        {item.status !== "pendente" && <Button variant="ghost" className="justify-start text-muted-foreground" disabled={busy} onClick={() => { setBusy(true); void onPendente().finally(() => setBusy(false)); }}><RotateCcw className="size-4" /> Voltar a pendente</Button>}
        <DialogFooter className="gap-2 sm:space-x-0"><Button variant="outline" onClick={onClose}>Fechar</Button><Button variant="outline" className="border-destructive/30 text-destructive" disabled={busy} onClick={() => void salvar("divergente")}><AlertTriangle className="size-4" /> Não bateu</Button><Button disabled={busy || valor == null} onClick={() => void salvar("conferido")}><Check className="size-4" /> Salvar conferência</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EspecieConferencia({ dias, itens, status, podeEditar, loading, error, onRetry, onVerTodos, onConferir, onDivergente }: { dias: EspecieDia[]; itens: ConferenciaItem[]; status: FiltroStatus; podeEditar: boolean; loading: boolean; error: unknown; onRetry: () => void; onVerTodos: () => void; onConferir: (dia: string, ids: string[], total: number) => void; onDivergente: (dia: string, ids: string[]) => void }) {
  const porDia = new Map<string, ConferenciaItem[]>();
  for (const item of itens) porDia.set(item.data, [...(porDia.get(item.data) ?? []), item]);
  for (const fechamento of dias) if (!porDia.has(fechamento.data) && status === "todos") porDia.set(fechamento.data, []);
  const datas = [...porDia.entries()].filter(([, linhas]) => {
    if (status === "todos") return true;
    if (linhas.length === 0) return false;
    if (status === "pendente") return linhas.some((item) => item.status === "pendente");
    if (status === "divergente") return linhas.some((item) => item.status === "divergente");
    return linhas.every((item) => item.status === "conferido");
  }).sort(([a], [b]) => b.localeCompare(a));
  if (loading) return <FinanceiroLoading linhas={2} />;
  if (error) return <FinanceiroError mensagem={(error as Error).message} onRetry={onRetry} />;
  if (datas.length === 0) return <FinanceiroEmpty emDia={status === "pendente"} titulo={status === "pendente" ? "Dinheiro em dia" : "Nenhum fechamento encontrado"} descricao="O dinheiro lançado aparece junto do fechamento, sangrias e valor contado no dia." acao="Ver todos" onAcao={onVerTodos} />;
  return <div className="space-y-3">{datas.map(([dia, linhas]) => {
    const fechamento = dias.find((d) => d.data === dia);
    const pendentes = linhas.filter((item) => item.status === "pendente");
    const divergentes = linhas.filter((item) => item.status === "divergente");
    const total = somarValores(linhas, (item) => Number(item.bruto));
    const conferido = linhas.length > 0 && linhas.every((item) => item.status === "conferido");
    return <section key={dia} className="rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display font-bold">{formatDateOnlyISO(dia)}</h3><p className="text-xs text-muted-foreground">{fechamento?.status === "fechado" ? "Caixa fechado" : fechamento?.status === "reaberto" ? "Caixa reaberto" : "Fechamento não informado"}</p></div>{conferido ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><CheckCircle2 className="size-4" /> Conferido</span> : divergentes.length > 0 ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-destructive"><AlertTriangle className="size-4" /> Não bateu</span> : <span className="text-sm font-semibold text-warning-foreground">Pendente</span>}</div><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"><ValorEspecie label="Dinheiro lançado" valor={money(total)} /><ValorEspecie label="Informado no fechamento" valor={fechamento ? money(fechamento.informado) : "—"} /><ValorEspecie label="Sangrias / depósitos" valor={fechamento ? money(fechamento.sangrias) : "—"} /><ValorEspecie label="Diferença do fechamento" valor={fechamento ? money(fechamento.diferenca) : "—"} destaque={Number(fechamento?.diferenca ?? 0) !== 0} /></div>{fechamento?.motivo_diferenca && <p className="mt-3 text-xs text-destructive">Motivo do fechamento: {fechamento.motivo_diferenca}</p>}{divergentes[0]?.motivo && <p className="mt-3 text-xs text-destructive">Motivo da conferência: {divergentes[0].motivo}</p>}{podeEditar && pendentes.length > 0 && <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end"><Button variant="outline" className="border-destructive/30 text-destructive" onClick={() => onDivergente(dia, pendentes.map((item) => item.pagamento_id))}><AlertTriangle className="size-4" /> Não bateu</Button><Button onClick={() => onConferir(dia, pendentes.map((item) => item.pagamento_id), somarValores(pendentes, (item) => Number(item.liquido_previsto)))}><Banknote className="size-4" /> Conferir dinheiro do dia</Button></div>}</section>;
  })}</div>;
}

function ValorEspecie({ label, valor, destaque = false }: { label: string; valor: string; destaque?: boolean }) {
  return <div className="rounded-lg bg-secondary/50 p-3"><p className="text-[11px] text-muted-foreground">{label}</p><p className={cn("mt-1 text-right font-display text-sm font-bold tabular-nums", destaque && "text-destructive")}>{valor}</p></div>;
}

function DivergenciaEspecieDialog({ alvo, onClose, onDone }: { alvo: { dia: string; ids: string[] }; onClose: () => void; onDone: (motivo: string) => Promise<void> }) {
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Dinheiro não bateu</DialogTitle><DialogDescription>{formatDateOnlyISO(alvo.dia)} · informe o motivo da divergência.</DialogDescription></DialogHeader><Textarea aria-label="Motivo da divergência" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: diferença entre o dinheiro contado e o fechamento" /><DialogFooter><Button variant="outline" onClick={onClose}>Voltar</Button><Button variant="destructive" disabled={busy || !motivo.trim()} onClick={() => { setBusy(true); void onDone(motivo.trim()).finally(() => setBusy(false)); }}>Salvar divergência</Button></DialogFooter></DialogContent></Dialog>;
}
