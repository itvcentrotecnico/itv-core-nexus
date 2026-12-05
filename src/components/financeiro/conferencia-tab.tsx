import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Banknote, Check, Lock, MoreHorizontal, WalletCards } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoneyInput } from "@/components/caixa/money-input";
import { LancamentosConferencia, ViewToggleConferencia, type ViewModeConferencia } from "@/components/caixa/lancamentos-conferencia";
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
import { periodoConferencia, somarValores, type PeriodoConferencia } from "@/lib/financeiro-ui";
import {
  ITENS_CONFERENCIA,
  ITEM_LABEL,
  modelosDoFinanceiro,
  type ItemConferencia,
  type LancamentoConferencia,
} from "@/lib/conferencia-lancamentos";
import { useConferenciaActions } from "@/lib/use-conferencia-actions";
import { rpcFin, rpcFinRaw } from "./shared";
import { FinanceiroEmpty, FinanceiroError, FinanceiroLoading } from "./ui";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));
type FiltroStatus = StatusConferencia | "todos";
const VIEW_KEY = "itv:financeiro:conferencia:view-mode";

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
  const hoje = todayManausISO();
  const periodoInicial = periodoConferencia(atalho.periodo ?? "padrao", hoje, CONFERENCIA_INICIO_PADRAO);
  const [inicio, setInicio] = useState(periodoInicial.inicio);
  const [fim, setFim] = useState(periodoInicial.fim);
  const [periodo, setPeriodo] = useState<PeriodoConferencia>(atalho.periodo ?? "padrao");
  const [conta, setConta] = useState(atalho.contaId ?? "");
  const [status, setStatus] = useState<FiltroStatus>(atalho.status);
  const [view, setView] = useState<ViewModeConferencia>("lista");
  const [detalhe, setDetalhe] = useState<{ item: ConferenciaItem; modo: "detalhe" | "divergente" } | null>(null);
  const [confirmacao, setConfirmacao] = useState<{ modelos: LancamentoConferencia[]; titulo: string; total: number } | null>(null);
  const [divergenciaDia, setDivergenciaDia] = useState<{ dia: string; modelos: LancamentoConferencia[] } | null>(null);
  const contas = useContasBancarias();
  const { confirmar, divergir, desfazer, refresh } = useConferenciaActions();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === "lista" || saved === "blocos") setView(saved);
      else if (window.matchMedia("(max-width: 767px)").matches) setView("blocos");
    } catch {
      // A preferência é opcional.
    }
  }, []);
  const mudarView = (nova: ViewModeConferencia) => {
    setView(nova);
    try { window.localStorage.setItem(VIEW_KEY, nova); } catch { /* armazenamento opcional */ }
  };

  const lista = useQuery({
    queryKey: ["financeiro", "conferencia", inicio, fim],
    queryFn: () => rpcFinRaw<ConferenciaItem[]>("fin_conferencias_listar", { p_inicio: inicio, p_fim: fim, p_conta: null, p_status: null }),
  });
  const ind = useQuery({
    queryKey: ["financeiro", "conferencia-ind", inicio, fim],
    queryFn: () => rpcFinRaw<ConferenciaIndicadores>("fin_conferencia_indicadores", { p_inicio: inicio, p_fim: fim }),
  });
  const ehContaEspecie = contas.data?.some((c) => c.id === conta && c.tipo === "especie") ?? false;
  const especie = useQuery({
    queryKey: ["financeiro", "conferencia-especie", inicio, fim],
    queryFn: () => rpcFinRaw<EspecieDia[]>("fin_conferencia_especie", { p_inicio: inicio, p_fim: fim }),
    enabled: ehContaEspecie,
  });

  const itens = lista.data ?? [];
  const modelos = useMemo(() => modelosDoFinanceiro(itens), [itens]);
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

  const aplicarPeriodo = (atalhoPeriodo: Exclude<PeriodoConferencia, "personalizado">) => {
    const novo = periodoConferencia(atalhoPeriodo, hoje, CONFERENCIA_INICIO_PADRAO);
    setInicio(novo.inicio);
    setFim(novo.fim);
    setPeriodo(atalhoPeriodo);
  };
  const pertenceConta = (item: ConferenciaItem) => conta === "sem-vinculo" ? !item.conta_id : item.conta_id === conta;
  const modelosConta = modelos.filter((modelo) => modelo.itensFinanceiros?.some(pertenceConta));
  const modelosFiltrados = modelosConta.filter((modelo) => status === "todos" || modelo.status === status);
  const porDia = useMemo(() => {
    const grupos = new Map<string, LancamentoConferencia[]>();
    for (const modelo of modelosFiltrados) grupos.set(modelo.data, [...(grupos.get(modelo.data) ?? []), modelo]);
    if (ehEspecie && status === "todos") {
      for (const dia of especie.data ?? []) if (!grupos.has(dia.data)) grupos.set(dia.data, []);
    }
    return [...grupos.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [modelosFiltrados, ehEspecie, especie.data, status]);
  const temSemVinculo = itens.some((item) => !item.conta_id);
  const diferencaReal = somarValores(itens.filter((item) => item.status === "conferido"), (item) => Number(item.diferenca ?? 0));
  const pct = ind.data && ind.data.total > 0 ? (100 * ind.data.conferidos) / ind.data.total : 0;

  const abrirDetalhe = (modelo: LancamentoConferencia, pagamentoId?: string) => {
    const item = modelo.itensFinanceiros?.find((linha) => linha.pagamento_id === pagamentoId) ?? modelo.itensFinanceiros?.[0];
    if (item) setDetalhe({ item, modo: "detalhe" });
  };
  const finalizarDetalhe = (modo: "conferido" | "divergente", id: string) => {
    setDetalhe(null);
    toast.success(modo === "conferido" ? "Recebimento conferido." : "Divergência registrada.", {
      duration: 5000,
      action: { label: "Desfazer", onClick: () => void desfazer([id]) },
    });
    void refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold">Conferir recebimentos</h2>
          <p className="text-sm text-muted-foreground">Confira OS, valor e método no Caixa ou aqui. O resultado é o mesmo nos dois lugares.</p>
        </div>
        <ViewToggleConferencia view={view} onChange={mudarView} />
      </div>

      <div className="rounded-xl border border-border bg-card p-3">
        <div className="flex gap-1 overflow-x-auto pb-1" aria-label="Atalhos de período">
          {([["padrao", "Desde 01/12"], ["hoje", "Hoje"], ["ontem", "Ontem"], ["semana", "Esta semana"], ["mes", "Este mês"]] as const).map(([key, label]) => (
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
          const pendentes = modelos.filter((modelo) => modelo.status === "pendente" && modelo.itensFinanceiros?.some((item) => item.conta_id === c.id)).length;
          return <AccountTab key={c.id} label={c.nome} icon={c.tipo === "especie" ? <Banknote className="size-4" /> : <WalletCards className="size-4" />} count={pendentes} selected={conta === c.id} onClick={() => setConta(c.id)} />;
        })}
        {(temSemVinculo || conta === "sem-vinculo") && <AccountTab label="Sem vínculo" icon={<WalletCards className="size-4" />} count={modelos.filter((modelo) => modelo.status === "pendente" && modelo.itensFinanceiros?.some((item) => !item.conta_id)).length} selected={conta === "sem-vinculo"} onClick={() => setConta("sem-vinculo")} />}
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
      {ehEspecie && especie.error && <FinanceiroError mensagem={(especie.error as Error).message} onRetry={() => void especie.refetch()} />}

      {!lista.isLoading && !lista.error && porDia.length === 0 && (
        <FinanceiroEmpty emDia={status === "pendente"} titulo={status === "pendente" ? "Tudo conferido nesta conta" : "Nenhum recebimento encontrado"} descricao={status === "pendente" ? "Não há pendências no período e conta selecionados." : "Ajuste o período ou veja outra situação."} acao={status === "pendente" ? "Ver conferidos" : "Ver todos"} onAcao={() => setStatus(status === "pendente" ? "conferido" : "todos")} />
      )}

      {!lista.isLoading && !lista.error && porDia.map(([dia, modelosDia]) => {
        const modelosContaDia = modelosConta.filter((modelo) => modelo.data === dia);
        const itensContaDia = modelosContaDia.flatMap((modelo) => modelo.itensFinanceiros ?? []).filter(pertenceConta);
        const pendentesDia = modelosContaDia.filter((modelo) => modelo.status === "pendente");
        const conferidosDia = modelosContaDia.filter((modelo) => modelo.status === "conferido");
        const idsConferidos = new Set(conferidosDia.flatMap((modelo) => modelo.pagamentoIds));
        const totalPrevisto = somarValores(itensContaDia, (item) => Number(item.liquido_previsto));
        const totalConferido = somarValores(itensContaDia.filter((item) => idsConferidos.has(item.pagamento_id)), (item) => Number(item.valor_liquido_real ?? item.liquido_previsto));
        const totalPendente = somarValores(itensContaDia.filter((item) => item.status === "pendente"), (item) => Number(item.liquido_previsto));
        const fechamento = (especie.data ?? []).find((item) => item.data === dia);
        return (
          <section key={dia} className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
            <header className="border-b border-border pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div><h3 className="font-display text-sm font-bold">{formatDateOnlyISO(dia)} {modelosContaDia[0]?.itensFinanceiros?.[0]?.dia_fechado && <span className="ml-1 inline-flex items-center gap-1 text-xs font-normal text-muted-foreground"><Lock className="size-3" /> dia fechado</span>}</h3><p className="text-xs text-muted-foreground">{modelosContaDia.length} {modelosContaDia.length === 1 ? "lançamento" : "lançamentos"}</p></div>
                {podeEditar && pendentesDia.length > 0 && <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" className="border-destructive/30 text-destructive" onClick={() => setDivergenciaDia({ dia, modelos: pendentesDia })}><AlertTriangle className="size-4" />Não bateu</Button><Button size="sm" onClick={() => setConfirmacao({ modelos: pendentesDia, titulo: ehEspecie ? `Conferir dinheiro de ${formatDateOnlyISO(dia)}` : `Conferir ${formatDateOnlyISO(dia)}`, total: totalPendente })}><Check className="size-4" />{ehEspecie ? "Conferir dinheiro do dia" : "Bateu com o extrato — conferir o dia"}</Button></div>}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-right text-xs">
                <div><p className="text-left text-muted-foreground">Líquido previsto</p><p className="font-semibold tabular-nums">{money(totalPrevisto)}</p></div>
                <div><p className="text-left text-muted-foreground">Conferido</p><p className="font-semibold text-primary tabular-nums">{money(totalConferido)}</p></div>
                <div><p className="text-left text-muted-foreground">Pendente</p><p className={cn("font-semibold tabular-nums", totalPendente > 0 && "text-warning-foreground")}>{money(totalPendente)}</p></div>
              </div>
              {ehEspecie && <EspecieResumo fechamento={fechamento} />}
            </header>
            {modelosDia.length > 0 && <LancamentosConferencia view={view} modelos={modelosDia} podeConferir={podeEditar} onConfirmar={confirmar} onDivergente={divergir} onDetalhe={(modelo) => abrirDetalhe(modelo)} onPagamentoClick={(modelo, pagamentoId) => abrirDetalhe(modelo, pagamentoId)} acoes={(modelo) => <DropdownMenu><DropdownMenuTrigger asChild><button type="button" aria-label="Ações da conferência" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"><MoreHorizontal className="size-4" /></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => abrirDetalhe(modelo)}>Detalhes bancários</DropdownMenuItem></DropdownMenuContent></DropdownMenu>} />}
          </section>
        );
      })}

      {detalhe && <ConferenciaDetalheDialog alvo={detalhe} onClose={() => setDetalhe(null)} onDone={(modo) => finalizarDetalhe(modo, detalhe.item.pagamento_id)} onPendente={async () => { await desfazer([detalhe.item.pagamento_id]); setDetalhe(null); }} />}

      {confirmacao && <Dialog open onOpenChange={(open) => !open && setConfirmacao(null)}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{confirmacao.titulo}</DialogTitle><DialogDescription>Você está conferindo {confirmacao.modelos.length} {confirmacao.modelos.length === 1 ? "lançamento" : "lançamentos"}. OS, valor e método serão confirmados.</DialogDescription></DialogHeader><div className="rounded-lg bg-secondary p-4 text-center"><p className="text-xs text-muted-foreground">Total desta conta no dia</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{money(confirmacao.total)}</p></div><p className="text-xs text-muted-foreground">Se houver pagamento misto, o lançamento inteiro será confirmado, inclusive as parcelas em outras contas.</p><DialogFooter><Button variant="outline" onClick={() => setConfirmacao(null)}>Voltar</Button><Button onClick={() => { const atual = confirmacao; setConfirmacao(null); void confirmar(atual.modelos); }}><Check className="size-4" />Tudo certo, conferir</Button></DialogFooter></DialogContent></Dialog>}

      {divergenciaDia && <DivergenciaDiaDialog alvo={divergenciaDia} onClose={() => setDivergenciaDia(null)} onSalvar={async (itensDivergentes, motivo) => { const ok = await divergir(divergenciaDia.modelos, itensDivergentes, motivo); if (ok) setDivergenciaDia(null); }} />}
    </div>
  );
}

function AccountTab({ label, icon, count, selected, onClick }: { label: string; icon: React.ReactNode; count: number; selected: boolean; onClick: () => void }) {
  return <button type="button" role="tab" aria-selected={selected} onClick={onClick} className={cn("flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-semibold", selected ? "border-primary bg-primary/5 text-primary" : "border-border bg-card text-muted-foreground")}>{icon}<span>{label}</span>{count > 0 && <span className={cn("rounded-full px-2 py-0.5 text-[11px] tabular-nums", selected ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>{count}</span>}</button>;
}

function CompactKpi({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" | "warning" | undefined }) {
  return <div className="min-w-0 p-3 first:border-0 [&:nth-child(n+3)]:border-t sm:[&:nth-child(n+3)]:border-t-0"><p className="text-[11px] leading-tight text-muted-foreground">{label}</p><p className={cn("mt-1 whitespace-nowrap text-right font-display text-xs font-bold tabular-nums sm:text-base", tone === "good" && "text-primary", tone === "bad" && "text-destructive", tone === "warning" && "text-warning-foreground")}>{value}</p></div>;
}

function EspecieResumo({ fechamento }: { fechamento: EspecieDia | undefined }) {
  return <div className="mt-3 rounded-lg bg-secondary/50 p-3"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><ValorEspecie label="Fechamento" valor={fechamento?.status === "fechado" ? "Fechado" : fechamento?.status === "reaberto" ? "Reaberto" : "Não informado"} /><ValorEspecie label="Dinheiro informado" valor={fechamento ? money(fechamento.informado) : "—"} /><ValorEspecie label="Sangrias / depósitos" valor={fechamento ? money(fechamento.sangrias) : "—"} /><ValorEspecie label="Diferença" valor={fechamento ? money(fechamento.diferenca) : "—"} destaque={Number(fechamento?.diferenca ?? 0) !== 0} /></div>{fechamento?.motivo_diferenca && <p className="mt-2 text-xs text-destructive">Motivo do fechamento: {fechamento.motivo_diferenca}</p>}</div>;
}

function ValorEspecie({ label, valor, destaque = false }: { label: string; valor: string; destaque?: boolean }) {
  return <div><p className="text-[11px] text-muted-foreground">{label}</p><p className={cn("mt-1 text-right font-display text-sm font-bold tabular-nums", destaque && "text-destructive")}>{valor}</p></div>;
}

function DivergenciaDiaDialog({ alvo, onClose, onSalvar }: { alvo: { dia: string; modelos: LancamentoConferencia[] }; onClose: () => void; onSalvar: (itens: ItemConferencia[], motivo: string) => Promise<void> }) {
  const [itens, setItens] = useState<ItemConferencia[]>([]);
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Divergência no dia</DialogTitle><DialogDescription>{formatDateOnlyISO(alvo.dia)} · {alvo.modelos.length} {alvo.modelos.length === 1 ? "lançamento" : "lançamentos"}. Marque o que não bateu.</DialogDescription></DialogHeader><div className="grid grid-cols-3 gap-2">{ITENS_CONFERENCIA.map((item) => <label key={item} className={cn("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-semibold", itens.includes(item) ? "border-destructive bg-destructive/5 text-destructive" : "border-border")}><input type="checkbox" className="size-4 accent-destructive" checked={itens.includes(item)} onChange={() => setItens((atual) => atual.includes(item) ? atual.filter((valor) => valor !== item) : [...atual, item])} />{ITEM_LABEL[item]}</label>)}</div><Textarea aria-label="Motivo da divergência" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Explique o que não bateu" /><DialogFooter><Button variant="outline" onClick={onClose}>Voltar</Button><Button variant="destructive" disabled={busy || itens.length === 0 || !motivo.trim()} onClick={() => { setBusy(true); void onSalvar(itens, motivo).finally(() => setBusy(false)); }}>Salvar divergência</Button></DialogFooter></DialogContent></Dialog>;
}

function ConferenciaDetalheDialog({ alvo, onClose, onDone, onPendente }: { alvo: { item: ConferenciaItem; modo: "detalhe" | "divergente" }; onClose: () => void; onDone: (modo: "conferido" | "divergente") => void; onPendente: () => Promise<void> }) {
  const { item } = alvo;
  const [valor, setValor] = useState<number | null>(item.valor_liquido_real ?? Number(item.liquido_previsto));
  const [data, setData] = useState(item.data_credito ?? todayManausISO());
  const [motivo, setMotivo] = useState(item.motivo ?? "");
  const [itensDivergentes, setItensDivergentes] = useState<ItemConferencia[]>((item.itens_divergentes ?? []).filter((valorItem): valorItem is ItemConferencia => ITENS_CONFERENCIA.includes(valorItem as ItemConferencia)));
  const [busy, setBusy] = useState(false);
  const diferenca = diferencaConferencia(valor, item.liquido_previsto);

  const salvar = async (modo: "conferido" | "divergente") => {
    if (modo === "divergente" && (itensDivergentes.length === 0 || !motivo.trim())) { toast.error("Selecione o item divergente e informe o motivo."); return; }
    setBusy(true);
    try {
      await rpcFin("fin_conferir", {
        p_ids: [item.pagamento_id], p_status: modo, p_valor_liquido: valor, p_data_credito: data, p_motivo: motivo.trim() || null,
        p_itens_conferidos: modo === "conferido" ? [...ITENS_CONFERENCIA] : null,
        p_itens_divergentes: modo === "divergente" ? itensDivergentes : null,
      });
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
        {alvo.modo === "divergente" && <div className="grid grid-cols-3 gap-2">{ITENS_CONFERENCIA.map((itemConferencia) => <label key={itemConferencia} className={cn("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-semibold", itensDivergentes.includes(itemConferencia) ? "border-destructive bg-destructive/5 text-destructive" : "border-border")}><input type="checkbox" className="size-4 accent-destructive" checked={itensDivergentes.includes(itemConferencia)} onChange={() => setItensDivergentes((atual) => atual.includes(itemConferencia) ? atual.filter((valorItem) => valorItem !== itemConferencia) : [...atual, itemConferencia])} />{ITEM_LABEL[itemConferencia]}</label>)}</div>}
        <div><label className={labelClass} htmlFor="cf-mot">Motivo {alvo.modo === "divergente" ? "*" : "(opcional)"}</label><Textarea id="cf-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={alvo.modo === "divergente" ? "Explique o que não bateu" : "Anotação da conferência"} /></div>
        {item.status !== "pendente" && <Button variant="ghost" className="justify-start text-muted-foreground" disabled={busy} onClick={() => { setBusy(true); void onPendente().finally(() => setBusy(false)); }}>Voltar a pendente</Button>}
        <DialogFooter className="gap-2 sm:space-x-0"><Button variant="outline" onClick={onClose}>Fechar</Button><Button variant="outline" className="border-destructive/30 text-destructive" disabled={busy} onClick={() => void salvar("divergente")}><AlertTriangle className="size-4" /> Não bateu</Button><Button disabled={busy || valor == null} onClick={() => void salvar("conferido")}><Check className="size-4" /> Salvar conferência</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
