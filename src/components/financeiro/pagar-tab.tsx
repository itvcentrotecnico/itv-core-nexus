import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, Repeat2, Wallet, XCircle } from "lucide-react";

import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { STATUS_CONTA_PAGAR, type ContaPagarSaldo } from "@/lib/financeiro";
import { contaPagarAberta, filtrarContasPagar, somarValores, type FiltroPagar } from "@/lib/financeiro-ui";
import { cn } from "@/lib/utils";
import { ContaPagarForm } from "./forms";
import { CancelarFinanceiroDialog, MovimentosContaList, PagarDialog, PagarLoteDialog } from "./movimentos";
import { useContasPagar } from "./hoje-tab";
import { FinanceiroBadge, FinanceiroEmpty, FinanceiroError, FinanceiroLoading } from "./ui";
import { NaturezaBadge, ReclassificarDialog } from "./natureza";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));
const FILTROS: { key: FiltroPagar; label: string }[] = [
  { key: "vencidas", label: "Vencidas" },
  { key: "hoje", label: "Hoje" },
  { key: "7dias", label: "7 dias" },
  { key: "30dias", label: "30 dias" },
  { key: "todas", label: "Todas" },
];

export function ContasPagarTab({ can, filtroInicial, onNova }: { can: ReturnType<typeof useAccess>["can"]; filtroInicial: FiltroPagar; onNova: () => void }) {
  const [filtro, setFiltro] = useState<FiltroPagar>(filtroInicial);
  const [editing, setEditing] = useState<ContaPagarSaldo | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pagarTarget, setPagarTarget] = useState<ContaPagarSaldo | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ContaPagarSaldo | null>(null);
  const [expandida, setExpandida] = useState<string | null>(null);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  const [loteOpen, setLoteOpen] = useState(false);
  const [natureza, setNatureza] = useState<"todas" | "fixa" | "variavel">("todas");
  const [reclassTarget, setReclassTarget] = useState<ContaPagarSaldo | null>(null);
  const contasQuery = useContasPagar();
  const hoje = todayManausISO();
  const todas = contasQuery.data ?? [];
  const abertas = todas.filter(contaPagarAberta);
  const contas = filtrarContasPagar(todas, filtro, hoje).filter((conta) => natureza === "todas" || conta.natureza === natureza);
  const prioridade = filtrarContasPagar(todas, "prioridade", hoje);

  const grupos = useMemo(() => {
    const mapa = new Map<string, ContaPagarSaldo[]>();
    for (const conta of contas) mapa.set(conta.vencimento, [...(mapa.get(conta.vencimento) ?? []), conta]);
    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [contas]);
  const contasSelecionadas = abertas.filter((conta) => selecionadas.has(conta.id));
  const dataSelecionada = contasSelecionadas[0]?.vencimento ?? null;

  const alternar = (conta: ContaPagarSaldo) => {
    const novo = new Set(selecionadas);
    if (novo.has(conta.id)) novo.delete(conta.id);
    else {
      if (dataSelecionada && dataSelecionada !== conta.vencimento) novo.clear();
      novo.add(conta.id);
    }
    setSelecionadas(novo);
  };

  const selecionarDia = (contasDia: ContaPagarSaldo[]) => {
    const pagaveis = contasDia.filter(contaPagarAberta);
    const todasSelecionadas = pagaveis.length > 0 && pagaveis.every((conta) => selecionadas.has(conta.id));
    const novo = todasSelecionadas ? new Set<string>() : new Set(pagaveis.map((conta) => conta.id));
    setSelecionadas(novo);
  };

  const alterarFiltro = (novo: FiltroPagar) => {
    setFiltro(novo);
    setSelecionadas(new Set());
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0"><h2 className="font-display text-lg font-bold">Contas a pagar</h2><p className="text-sm text-muted-foreground">Pague uma conta ou selecione várias do mesmo vencimento.</p></div>
        {can("financeiro", "criar") && <Button variant="outline" onClick={onNova}><Plus className="size-4" /><span className="hidden sm:inline">Nova conta</span><span className="sm:hidden">Nova</span></Button>}
      </div>

      <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card">
        <ResumoPagar label="Vencidas" valor={somarValores(abertas.filter((c) => c.vencimento < hoje), (c) => Number(c.saldo))} destaque />
        <ResumoPagar label="Hoje" valor={somarValores(abertas.filter((c) => c.vencimento === hoje), (c) => Number(c.saldo))} />
        <ResumoPagar label="Total aberto" valor={somarValores(abertas, (c) => Number(c.saldo))} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filtrar contas a pagar">
        <button type="button" onClick={() => alterarFiltro("prioridade")} className={cn("min-h-10 shrink-0 rounded-full px-4 text-xs font-semibold", filtro === "prioridade" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>Prioridade · {prioridade.length}</button>
        {FILTROS.map((item) => <button key={item.key} type="button" onClick={() => alterarFiltro(item.key)} className={cn("min-h-10 shrink-0 rounded-full px-4 text-xs font-semibold", filtro === item.key ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>{item.label}</button>)}
      </div>

      <div className="flex gap-2" aria-label="Filtrar por natureza">{(["fixa", "variavel", "todas"] as const).map((item) => <button key={item} type="button" onClick={() => { setNatureza(item); setSelecionadas(new Set()); }} className={cn("min-h-10 flex-1 rounded-full px-3 text-xs font-semibold sm:flex-none", natureza === item ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground")}>{item === "fixa" ? "Fixas" : item === "variavel" ? "Variáveis" : "Todas"}</button>)}</div>

      {contasSelecionadas.length > 0 && (
        <div className="sticky top-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-card p-3 shadow-lg">
          <div><p className="text-sm font-semibold">{contasSelecionadas.length} {contasSelecionadas.length === 1 ? "conta selecionada" : "contas selecionadas"}</p><p className="text-xs text-muted-foreground">{formatDateOnlyISO(dataSelecionada!)} · <strong className="text-foreground tabular-nums">{money(somarValores(contasSelecionadas, (c) => Number(c.saldo)))}</strong></p></div>
          <div className="flex gap-2"><Button variant="ghost" size="sm" onClick={() => setSelecionadas(new Set())}>Limpar</Button><Button size="sm" onClick={() => setLoteOpen(true)}><Wallet className="size-4" /> Pagar selecionadas</Button></div>
        </div>
      )}

      {contasQuery.isLoading && <FinanceiroLoading linhas={4} />}
      {contasQuery.error && <FinanceiroError mensagem={(contasQuery.error as Error).message} onRetry={() => void contasQuery.refetch()} />}
      {!contasQuery.isLoading && !contasQuery.error && contas.length === 0 && <FinanceiroEmpty emDia={filtro !== "todas"} titulo={filtro === "prioridade" ? "Nenhuma conta para pagar" : "Nenhuma conta encontrada"} descricao={filtro === "prioridade" ? "Não há vencidas, contas de hoje ou vencimentos nos próximos 7 dias." : "Escolha outro período ou cadastre uma nova conta."} acao={can("financeiro", "criar") ? "Nova conta a pagar" : undefined} onAcao={can("financeiro", "criar") ? onNova : undefined} />}

      {grupos.map(([vencimento, contasDia]) => {
        const pagaveis = contasDia.filter(contaPagarAberta);
        const todasDoDia = pagaveis.length > 0 && pagaveis.every((conta) => selecionadas.has(conta.id));
        return (
          <section key={vencimento} className="overflow-hidden rounded-xl border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/40 px-3 py-3 sm:px-4">
              <div><h3 className={cn("font-display text-sm font-bold", vencimento < hoje && "text-destructive")}>{vencimento < hoje ? "Vencidas em " : vencimento === hoje ? "Vencem hoje · " : ""}{formatDateOnlyISO(vencimento)}</h3><p className="text-xs text-muted-foreground">{contasDia.length} {contasDia.length === 1 ? "conta" : "contas"} · saldo {money(somarValores(contasDia, (c) => Number(c.saldo)))}</p></div>
              {pagaveis.length > 1 && can("financeiro", "pagar") && <Button variant="ghost" size="sm" onClick={() => selecionarDia(contasDia)}>{todasDoDia ? "Limpar dia" : "Selecionar dia"}</Button>}
            </header>
            <ul className="divide-y divide-border">
              {contasDia.map((conta) => {
                const aberta = contaPagarAberta(conta);
                const expandidaAtual = expandida === conta.id;
                return (
                  <li key={conta.id} className="p-3 sm:p-4">
                    <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-2">
                      <div className="flex min-w-0 items-start gap-2">
                        {aberta && can("financeiro", "pagar") && <button type="button" aria-label={`Selecionar ${conta.descricao}`} aria-pressed={selecionadas.has(conta.id)} onClick={() => alternar(conta)} className={cn("mt-0.5 grid size-11 shrink-0 place-items-center rounded-md", selecionadas.has(conta.id) ? "text-primary" : "text-muted-foreground")}><span className={cn("grid size-5 place-items-center rounded border", selecionadas.has(conta.id) ? "border-primary bg-primary text-primary-foreground" : "border-input")}>{selecionadas.has(conta.id) && "✓"}</span></button>}
                        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setExpandida(expandidaAtual ? null : conta.id)} aria-expanded={expandidaAtual}>
                          <span className="flex items-center gap-1.5">{expandidaAtual ? <ChevronDown className="size-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}<span className="break-words text-sm font-semibold">{conta.descricao}</span></span>
                          <span className="mt-1 block truncate pl-6 text-xs text-muted-foreground">{conta.fornecedor_nome ?? "Sem fornecedor"}{conta.parcela_total ? ` · Parcela ${conta.parcela_atual}/${conta.parcela_total}` : ""}{conta.vencido && aberta ? ` · ${conta.dias_atraso}d de atraso` : ""}</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:justify-end">
                        <div className="text-right"><p className="font-display text-sm font-bold tabular-nums">{money(conta.saldo)}</p><div className="flex justify-end gap-1"><NaturezaBadge natureza={conta.natureza} /><FinanceiroBadge {...STATUS_CONTA_PAGAR[conta.status]} /></div></div>
                        {aberta && can("financeiro", "pagar") && <Button size="sm" className="min-h-11" onClick={() => setPagarTarget(conta)}><Wallet className="size-4" /> Pagar</Button>}
                      </div>
                    </div>
                    {expandidaAtual && <div className="mt-3 border-t border-border pt-3"><p className="text-xs text-muted-foreground">Original {money(conta.valor_original)} · Pago {money(conta.valor_pago)}{conta.observacao ? ` · ${conta.observacao}` : ""}</p><div className="mt-2 flex flex-wrap gap-2">{conta.status !== "cancelado" && can("financeiro", "editar") && <Button size="sm" variant="outline" onClick={() => { setEditing(conta); setFormOpen(true); }}><Pencil className="size-3.5" /> Editar</Button>}{conta.status !== "cancelado" && can("financeiro", "editar") && <Button size="sm" variant="ghost" onClick={() => setReclassTarget(conta)}><Repeat2 className="size-3.5" /> Reclassificar</Button>}{conta.status !== "cancelado" && can("financeiro", "cancelar") && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setCancelTarget(conta)}><XCircle className="size-3.5" /> Cancelar</Button>}</div><MovimentosContaList tipo="pagar" contaId={conta.id} podeEstornar={can("financeiro", "estornar")} /></div>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <ContaPagarForm open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
      {pagarTarget && <PagarDialog conta={pagarTarget} onClose={() => setPagarTarget(null)} />}
      {loteOpen && contasSelecionadas.length > 0 && <PagarLoteDialog contas={contasSelecionadas} onClose={() => setLoteOpen(false)} onDone={() => { setLoteOpen(false); setSelecionadas(new Set()); }} />}
      {cancelTarget && <CancelarFinanceiroDialog tipo="pagar" id={cancelTarget.id} titulo={cancelTarget.descricao} onClose={() => setCancelTarget(null)} />}
      {reclassTarget && <ReclassificarDialog tipo="conta" id={reclassTarget.id} descricao={reclassTarget.descricao} natureza={reclassTarget.natureza} onClose={() => setReclassTarget(null)} />}
    </div>
  );
}

function ResumoPagar({ label, valor, destaque = false }: { label: string; valor: number; destaque?: boolean }) {
  return <div className="p-3"><p className="text-[11px] text-muted-foreground">{label}</p><p className={cn("mt-1 whitespace-nowrap text-right font-display text-xs font-bold tabular-nums sm:text-base", destaque && valor > 0 && "text-destructive")}>{money(valor)}</p></div>;
}
