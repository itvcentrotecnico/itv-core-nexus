import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Repeat2, Search, Wallet, XCircle, Zap } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { ViewToggleConferencia } from "@/components/caixa/lancamentos-conferencia";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { monthFromDateISO, STATUS_CONTA_PAGAR, STATUS_DESPESA, type ContaPagarSaldo, type Despesa } from "@/lib/financeiro";
import { alvoCancelamentoConta, contaPagarAberta, fimDoMesISO, somarValores, type FiltroPagar } from "@/lib/financeiro-ui";
import { cn } from "@/lib/utils";
import { ContaPagarForm, DespesaForm } from "./forms";
import { CancelarFinanceiroDialog, PagarDialog } from "./movimentos";
import { useContasPagar } from "./hoje-tab";
import { FinanceiroBadge, FinanceiroEmpty, FinanceiroError, FinanceiroLoading, KpiCard } from "./ui";
import { ReclassificarDialog } from "./natureza";
import { useDespesasViewMode } from "./view-mode";
import { useFinanceiroRefs } from "./shared";
import { ExcluirButton, ExcluirFinanceiroDialog, type ExcluirAlvo } from "./excluir";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));
type Situacao = "todas" | "paga" | "a_pagar" | "vencida";
type ItemVariavel =
  | { key: string; tipo: "conta"; descricao: string; categoria: string; centro: string; categoriaId: string; centroId: string; data: string; vencimento: string | null; valor: number; situacao: Exclude<Situacao, "todas">; conta: ContaPagarSaldo }
  | { key: string; tipo: "despesa"; descricao: string; categoria: string; centro: string; categoriaId: string; centroId: string; data: string; vencimento: string | null; valor: number; situacao: Exclude<Situacao, "todas">; despesa: Despesa };

export function VariaveisTab({ can, onRapida, filtroInicial = "todas", mes, onMesChange }: {
  can: ReturnType<typeof useAccess>["can"];
  onRapida: () => void;
  filtroInicial?: FiltroPagar;
  mes: string;
  onMesChange: (mes: string) => void;
}) {
  const hoje = todayManausISO();
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [centro, setCentro] = useState("");
  const [situacao, setSituacao] = useState<Situacao>(filtroInicial === "vencidas" ? "vencida" : filtroInicial === "todas" ? "todas" : "a_pagar");
  const [pagarTarget, setPagarTarget] = useState<ContaPagarSaldo | null>(null);
  const [editConta, setEditConta] = useState<ContaPagarSaldo | null>(null);
  const [editDespesa, setEditDespesa] = useState<Despesa | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ tipo: "pagar" | "despesa"; id: string; titulo: string } | null>(null);
  const [reclassTarget, setReclassTarget] = useState<{ tipo: "conta" | "despesa"; item: ContaPagarSaldo | Despesa } | null>(null);
  const [excluirAlvo, setExcluirAlvo] = useState<ExcluirAlvo | null>(null);
  const { view, mudarView } = useDespesasViewMode();
  const refs = useFinanceiroRefs(true);
  const contasQuery = useContasPagar();
  const despesasQuery = useQuery({
    queryKey: ["financeiro", "despesas", mes],
    queryFn: async () => {
      const { data, error } = await supabase.from("despesas").select("*, categoria:categorias_financeiras(nome), fornecedor:fornecedores(nome), centro:centros_custo(nome), responsavel:profiles!despesas_responsavel_id_fkey(full_name)")
        .eq("natureza", "variavel").gte("competencia", `${mes}-01`).lte("competencia", fimDoMesISO(mes)).order("data_lancamento", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Despesa[];
    },
  });

  const contasVariaveis = useMemo(() => (contasQuery.data ?? []).filter((conta) => conta.natureza === "variavel"), [contasQuery.data]);
  const contasMes = useMemo(() => contasVariaveis.filter((conta) => conta.competencia?.slice(0, 7) === mes), [contasVariaveis, mes]);
  const contasLista = useMemo(() => contasVariaveis.filter((conta) => conta.competencia?.slice(0, 7) === mes || (contaPagarAberta(conta) && conta.vencimento < hoje)), [contasVariaveis, mes, hoje]);
  const despesasMes = useMemo(() => (despesasQuery.data ?? []).filter((despesa) => despesa.status !== "cancelada"), [despesasQuery.data]);
  const pagasNaHora = despesasMes.filter((despesa) => !despesa.conta_pagar_id);
  const contasSemDespesa = contasMes.filter((conta) => !conta.despesa_id && conta.status !== "cancelado");
  const total = somarValores(despesasMes, (d) => Number(d.valor)) + somarValores(contasSemDespesa, (c) => Number(c.valor_original));
  const pago = somarValores(pagasNaHora.filter((d) => d.status === "paga"), (d) => Number(d.valor)) + somarValores(contasMes.filter((c) => c.status !== "cancelado"), (c) => Number(c.valor_pago));
  const abertas = contasVariaveis.filter(contaPagarAberta);
  const aPrazo = somarValores(abertas, (c) => Number(c.saldo));
  const vencidas = contasVariaveis.filter((c) => contaPagarAberta(c) && c.vencimento < hoje);

  const itens = useMemo<ItemVariavel[]>(() => {
    const dasContas: ItemVariavel[] = contasLista.map((conta) => ({
      key: `conta-${conta.id}`, tipo: "conta", descricao: conta.descricao, categoria: conta.categoria_id ?? "", centro: "", categoriaId: conta.categoria_id ?? "", centroId: conta.centro_custo_id ?? "",
      data: conta.data_emissao, vencimento: conta.vencimento, valor: Number(conta.valor_original),
      situacao: conta.status === "pago" ? "paga" : contaPagarAberta(conta) && conta.vencimento < hoje ? "vencida" : "a_pagar", conta,
    }));
    const dasDespesas: ItemVariavel[] = pagasNaHora.map((despesa) => ({
      key: `despesa-${despesa.id}`, tipo: "despesa", descricao: despesa.descricao, categoria: despesa.categoria?.nome ?? "Sem categoria", centro: despesa.centro?.nome ?? "", categoriaId: despesa.categoria_id ?? "", centroId: despesa.centro_custo_id ?? "",
      data: despesa.data_lancamento, vencimento: despesa.vencimento, valor: Number(despesa.valor), situacao: despesa.status === "paga" ? "paga" : "a_pagar", despesa,
    }));
    return [...dasContas, ...dasDespesas].sort((a, b) => (a.vencimento ?? a.data).localeCompare(b.vencimento ?? b.data));
  }, [contasLista, pagasNaHora, hoje]);

  const categorias = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const despesa of despesasMes) if (despesa.categoria_id) mapa.set(despesa.categoria_id, despesa.categoria?.nome ?? "Sem categoria");
    for (const conta of contasLista) if (conta.categoria_id && !mapa.has(conta.categoria_id)) mapa.set(conta.categoria_id, refs.data?.categorias.find((c) => c.id === conta.categoria_id)?.nome ?? "Categoria da conta");
    return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [despesasMes, contasLista, refs.data]);
  const centros = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const despesa of despesasMes) if (despesa.centro_custo_id) mapa.set(despesa.centro_custo_id, despesa.centro?.nome ?? "Centro de custo");
    for (const conta of contasLista) if (conta.centro_custo_id && !mapa.has(conta.centro_custo_id)) mapa.set(conta.centro_custo_id, refs.data?.centros.find((c) => c.id === conta.centro_custo_id)?.nome ?? "Centro de custo");
    return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [despesasMes, contasLista, refs.data]);

  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = itens.filter((item) => {
    if (situacao !== "todas" && item.situacao !== situacao) return false;
    if (categoria && item.categoriaId !== categoria) return false;
    if (centro && item.centroId !== centro) return false;
    if (termo && !`${item.descricao} ${item.categoria} ${item.centro} ${item.tipo === "conta" ? item.conta.fornecedor_nome ?? "" : item.despesa.fornecedor?.nome ?? ""}`.toLocaleLowerCase("pt-BR").includes(termo)) return false;
    return true;
  });

  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h2 className="font-display text-lg font-bold">Despesas Variáveis</h2><p className="text-sm text-muted-foreground">Gastos livres do mês, com vencidas anteriores mantidas na lista até o pagamento.</p></div>
      <div><label className={labelClass} htmlFor="var-mes">Competência</label><input id="var-mes" type="month" className={inputClass} value={mes} onChange={(e) => onMesChange(e.target.value)} /></div>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard label="Total do mês" value={money(total)} />
      <KpiCard label="Pago" value={money(pago)} tone="good" />
      <KpiCard label="A prazo em aberto" value={money(aPrazo)} />
      <KpiCard label="Vencidas" value={money(somarValores(vencidas, (c) => Number(c.saldo)))} sub={`${vencidas.length} ${vencidas.length === 1 ? "conta" : "contas"}`} tone={vencidas.length > 0 ? "bad" : undefined} />
    </div>
    {can("financeiro", "criar") && <Button size="lg" className="min-h-12 w-full sm:w-auto" onClick={onRapida}><Zap className="size-5" />Lançar despesa variável</Button>}

    <section className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_180px_180px_160px]">
        <div className="col-span-2 lg:col-span-1"><label className={labelClass} htmlFor="var-busca">Buscar</label><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input id="var-busca" className={cn(inputClass, "pl-9")} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Descrição ou fornecedor" /></div></div>
        <div><label className={labelClass} htmlFor="var-cat">Categoria</label><select id="var-cat" className={inputClass} value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Todas</option>{categorias.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></div>
        <div><label className={labelClass} htmlFor="var-centro">Centro de custo</label><select id="var-centro" className={inputClass} value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Todos</option>{centros.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></div>
        <div className="col-span-2 lg:col-span-1"><label className={labelClass} htmlFor="var-situacao">Situação</label><select id="var-situacao" className={inputClass} value={situacao} onChange={(e) => setSituacao(e.target.value as Situacao)}><option value="todas">Todas</option><option value="paga">Paga</option><option value="a_pagar">A pagar</option><option value="vencida">Vencida</option></select></div>
      </div>
    </section>

    <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{filtrados.length} {filtrados.length === 1 ? "lançamento" : "lançamentos"}</p><ViewToggleConferencia view={view} onChange={mudarView} /></div>
    {(despesasQuery.isLoading || contasQuery.isLoading) && <FinanceiroLoading linhas={4} />}
    {(despesasQuery.error || contasQuery.error) && <FinanceiroError mensagem={((despesasQuery.error ?? contasQuery.error) as Error).message} onRetry={() => { void despesasQuery.refetch(); void contasQuery.refetch(); }} />}
    {!despesasQuery.isLoading && !contasQuery.isLoading && filtrados.length === 0 && <FinanceiroEmpty titulo="Nenhuma despesa variável encontrada" descricao="Ajuste a busca e os filtros ou lance uma nova despesa." acao={can("financeiro", "criar") ? "Lançar despesa variável" : undefined} onAcao={can("financeiro", "criar") ? onRapida : undefined} />}
    <ul className={cn(view === "lista" ? "divide-y divide-border rounded-xl border border-border bg-card" : "grid gap-3 md:grid-cols-2 xl:grid-cols-3")}>{filtrados.map((item) => {
      const aberta = item.tipo === "conta" && contaPagarAberta(item.conta);
      return <li key={item.key} className={cn("bg-card p-4", view === "blocos" && "rounded-xl border border-border")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><div className="min-w-0"><p className="break-words text-sm font-semibold">{item.descricao}</p><p className="mt-1 text-xs text-muted-foreground">{item.tipo === "conta" ? item.conta.fornecedor_nome ?? "Conta a pagar" : item.despesa.fornecedor?.nome ?? "Paga na hora"} · {formatDateOnlyISO(item.data)}</p></div><div className="text-right"><p className="font-display font-bold tabular-nums">{money(item.valor)}</p>{item.tipo === "conta" ? item.situacao === "vencida" ? <FinanceiroBadge label="Vencida" className="bg-destructive/10 text-destructive" /> : <FinanceiroBadge {...STATUS_CONTA_PAGAR[item.conta.status]} /> : <FinanceiroBadge {...STATUS_DESPESA[item.despesa.status]} />}</div></div>
        <p className="mt-2 text-xs text-muted-foreground">{item.tipo === "conta" ? `${monthFromDateISO(item.conta.competencia ?? item.conta.data_emissao) !== mes ? `Competência ${monthFromDateISO(item.conta.competencia ?? item.conta.data_emissao).split("-").reverse().join("/")} · ` : ""}Vence ${formatDateOnlyISO(item.conta.vencimento)} · saldo ${money(item.conta.saldo)}` : `${item.categoria}${item.centro ? ` · ${item.centro}` : ""}`}</p>
        <div className="mt-3 flex flex-wrap gap-2">{aberta && can("financeiro", "pagar") && <Button size="sm" onClick={() => setPagarTarget(item.conta)}><Wallet className="size-4" />Pagar</Button>}{can("financeiro", "editar") && <Button size="sm" variant="outline" onClick={() => item.tipo === "conta" ? setEditConta(item.conta) : setEditDespesa(item.despesa)}><Pencil className="size-3.5" />Editar</Button>}{can("financeiro", "editar") && <Button size="sm" variant="ghost" onClick={() => setReclassTarget(item.tipo === "conta" ? { tipo: "conta", item: item.conta } : { tipo: "despesa", item: item.despesa })}><Repeat2 className="size-3.5" />Reclassificar</Button>}{can("financeiro", "cancelar") && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setCancelTarget(item.tipo === "conta" ? { ...alvoCancelamentoConta(item.conta), titulo: item.descricao } : { tipo: "despesa", id: item.despesa.id, titulo: item.descricao })}><XCircle className="size-3.5" />Cancelar</Button>}{can("financeiro", "excluir") && (item.tipo === "despesa" || Number(item.conta.valor_pago ?? 0) === 0) && <ExcluirButton onClick={() => setExcluirAlvo(item.tipo === "conta" ? { tipo: "conta", id: item.conta.id, descricao: item.descricao, valor: item.valor, vinculadaDespesa: !!item.conta.despesa_id } : { tipo: "despesa", id: item.despesa.id, descricao: item.descricao, valor: item.valor, temCustoOs: !!item.despesa.custo_os_id, temComprovante: !!item.despesa.comprovante_path })} />}</div>
      </li>;
    })}</ul>
    {pagarTarget && <PagarDialog conta={pagarTarget} onClose={() => setPagarTarget(null)} />}
    <ContaPagarForm open={!!editConta} editing={editConta} onClose={() => setEditConta(null)} />
    <DespesaForm open={!!editDespesa} editing={editDespesa} onClose={() => setEditDespesa(null)} />
    {cancelTarget && <CancelarFinanceiroDialog tipo={cancelTarget.tipo} id={cancelTarget.id} titulo={cancelTarget.titulo} onClose={() => setCancelTarget(null)} />}
    {excluirAlvo && <ExcluirFinanceiroDialog alvo={excluirAlvo} onClose={() => setExcluirAlvo(null)} />}
    {reclassTarget && <ReclassificarDialog tipo={reclassTarget.tipo} id={reclassTarget.item.id} descricao={reclassTarget.item.descricao} natureza={reclassTarget.item.natureza} onClose={() => setReclassTarget(null)} />}
  </div>;
}
