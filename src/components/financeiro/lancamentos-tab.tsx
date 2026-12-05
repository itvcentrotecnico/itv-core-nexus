import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpCircle, ChevronDown, ChevronRight, Pencil, Plus, Repeat2, Search, Wallet, XCircle, Zap } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import {
  FAIXAS_ATRASO,
  STATUS_CONTA_RECEBER,
  STATUS_DESPESA,
  monthFromDateISO,
  type ContaReceberSaldo,
  type Despesa,
} from "@/lib/financeiro";
import { fimDoMesISO, somarValores } from "@/lib/financeiro-ui";
import { cn } from "@/lib/utils";
import { ContaReceberForm, DespesaForm } from "./forms";
import { CancelarFinanceiroDialog, MovimentosContaList, ReceberDialog } from "./movimentos";
import { FinanceiroBadge, FinanceiroEmpty, FinanceiroError, FinanceiroLoading } from "./ui";
import { ReclassificarDialog } from "./natureza";
import { useBoletosCompensacao } from "@/components/caixa/boleto-compensacao";
import { BOLETO_SITUACAO } from "@/lib/boleto-compensacao";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));

export function DespesasTab({ can, onRapida }: { can: ReturnType<typeof useAccess>["can"]; onRapida: () => void }) {
  const [mes, setMes] = useState(monthFromDateISO(todayManausISO()));
  const [status, setStatus] = useState("");
  const [busca, setBusca] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Despesa | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Despesa | null>(null);
  const [reclassTarget, setReclassTarget] = useState<Despesa | null>(null);
  const despesasQuery = useQuery({
    queryKey: ["financeiro", "despesas", mes, status],
    queryFn: async () => {
      let query = supabase.from("despesas").select("*, categoria:categorias_financeiras(nome), fornecedor:fornecedores(nome), centro:centros_custo(nome), responsavel:profiles!despesas_responsavel_id_fkey(full_name)").eq("natureza", "variavel").gte("competencia", `${mes}-01`).lte("competencia", fimDoMesISO(mes)).order("data_lancamento", { ascending: false });
      if (status) query = query.eq("status", status as never);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as Despesa[];
    },
  });
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const despesas = (despesasQuery.data ?? []).filter((d) => !termo || [d.descricao, d.categoria?.nome, d.centro?.nome, d.fornecedor?.nome].some((texto) => texto?.toLocaleLowerCase("pt-BR").includes(termo)));
  const total = somarValores(despesas.filter((d) => d.status !== "cancelada"), (d) => Number(d.valor));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
        <div><label htmlFor="dp-mes" className={labelClass}>Mês</label><input id="dp-mes" type="month" value={mes} onChange={(e) => setMes(e.target.value)} className={inputClass} /></div>
        <div><label htmlFor="dp-status" className={labelClass}>Situação</label><select id="dp-status" value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}><option value="">Todas</option>{Object.entries(STATUS_DESPESA).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></div>
        <div className="col-span-2 min-w-0 flex-1"><label htmlFor="dp-busca" className={labelClass}>Buscar</label><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input id="dp-busca" value={busca} onChange={(e) => setBusca(e.target.value)} className={cn(inputClass, "pl-9")} placeholder="Descrição, categoria ou fornecedor" /></div></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">Total: <strong className="text-foreground tabular-nums">{money(total)}</strong></p>{can("financeiro", "criar") && <div className="flex gap-2"><Button variant="outline" size="sm" onClick={onRapida}><Zap className="size-4" /> Despesa variável</Button><Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="size-4" /> Completa</Button></div>}</div>
      {despesasQuery.isLoading && <FinanceiroLoading linhas={4} />}
      {despesasQuery.error && <FinanceiroError mensagem={(despesasQuery.error as Error).message} onRetry={() => void despesasQuery.refetch()} />}
      {!despesasQuery.isLoading && !despesasQuery.error && despesas.length === 0 && <FinanceiroEmpty titulo="Nenhuma despesa encontrada" descricao={busca ? "Tente outro termo de busca ou limpe os filtros." : "Comece pela despesa variável: leva poucos campos e aceita foto do comprovante."} acao={can("financeiro", "criar") ? "Lançar despesa variável" : undefined} onAcao={can("financeiro", "criar") ? onRapida : undefined} />}
      <ul className="space-y-2">{despesas.map((d) => <li key={d.id} className="rounded-xl border border-border bg-card p-4"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><p className="truncate font-medium">{d.descricao}</p><div className="mt-1"><FinanceiroBadge {...STATUS_DESPESA[d.status]} /></div></div><span className="text-right font-display font-bold tabular-nums">{money(d.valor)}</span></div><p className="mt-2 text-xs text-muted-foreground">{d.categoria?.nome ?? "Sem categoria"}{d.centro?.nome ? ` · ${d.centro.nome}` : ""}{d.fornecedor?.nome ? ` · ${d.fornecedor.nome}` : ""} · {formatDateOnlyISO(d.data_lancamento)}{d.vencimento ? ` · Vence ${formatDateOnlyISO(d.vencimento)}` : ""}</p>{d.status !== "cancelada" && (can("financeiro", "editar") || can("financeiro", "cancelar")) && <div className="mt-2 flex gap-2">{can("financeiro", "editar") && <Button size="sm" variant="outline" onClick={() => { setEditing(d); setFormOpen(true); }}><Pencil className="size-3.5" /> Editar</Button>}{can("financeiro", "editar") && <Button size="sm" variant="ghost" onClick={() => setReclassTarget(d)}><Repeat2 className="size-3.5" /> Reclassificar</Button>}{can("financeiro", "cancelar") && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setCancelTarget(d)}><XCircle className="size-3.5" /> Cancelar</Button>}</div>}{d.status === "cancelada" && d.motivo_cancelamento && <p className="mt-1 text-xs text-muted-foreground">Motivo: {d.motivo_cancelamento}</p>}</li>)}</ul>
      <DespesaForm open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
      {cancelTarget && <CancelarFinanceiroDialog tipo="despesa" id={cancelTarget.id} titulo={cancelTarget.descricao} onClose={() => setCancelTarget(null)} />}
      {reclassTarget && <ReclassificarDialog tipo="despesa" id={reclassTarget.id} descricao={reclassTarget.descricao} natureza={reclassTarget.natureza} onClose={() => setReclassTarget(null)} />}
    </div>
  );
}

export function ContasReceberTab({ can, onNova }: { can: ReturnType<typeof useAccess>["can"]; onNova: () => void }) {
  const [mes, setMes] = useState(monthFromDateISO(todayManausISO()));
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"abertas" | "vencidas" | "todas" | "canceladas">("abertas");
  const [faixa, setFaixa] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ContaReceberSaldo | null>(null);
  const [receberTarget, setReceberTarget] = useState<ContaReceberSaldo | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ContaReceberSaldo | null>(null);
  const [expandida, setExpandida] = useState<string | null>(null);
  const compensacaoQuery = useBoletosCompensacao();
  const compensacaoMap = new Map((compensacaoQuery.data?.itens ?? []).map((item) => [item.id, item]));
  const contasQuery = useQuery({
    queryKey: ["financeiro", "contas-receber"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contas_receber_saldos").select("*").order("vencimento", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ContaReceberSaldo[];
    },
  });
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const contas = (contasQuery.data ?? []).filter((conta) => {
    if (mes && monthFromDateISO(conta.competencia) !== mes) return false;
    if (termo && ![conta.cliente, conta.descricao, conta.os, conta.origem].some((texto) => texto?.toLocaleLowerCase("pt-BR").includes(termo))) return false;
    if (filtro === "abertas" && !(conta.status === "pendente" || conta.status === "parcialmente_recebido")) return false;
    if (filtro === "vencidas" && !(conta.vencido && conta.saldo > 0)) return false;
    if (filtro === "canceladas" && conta.status !== "cancelado") return false;
    if (faixa) { const f = FAIXAS_ATRASO.find((item) => item.key === faixa); if (f && !(conta.vencido && f.test(conta.dias_atraso) && conta.saldo > 0)) return false; }
    return true;
  });

  return (
    <div className="space-y-4">
      <div><h2 className="font-display text-lg font-bold">A Receber</h2><p className="text-sm text-muted-foreground">Contas a receber, boletos e respectivas compensações.</p></div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end"><div><label htmlFor="cr-mes" className={labelClass}>Mês</label><input id="cr-mes" type="month" value={mes} onChange={(e) => setMes(e.target.value)} className={inputClass} /></div><div><label htmlFor="cr-status" className={labelClass}>Situação</label><select id="cr-status" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} className={inputClass}><option value="abertas">Abertas</option><option value="vencidas">Vencidas</option><option value="todas">Todas</option><option value="canceladas">Canceladas</option></select></div><div className="col-span-2 min-w-0 flex-1"><label htmlFor="cr-busca" className={labelClass}>Buscar</label><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input id="cr-busca" value={busca} onChange={(e) => setBusca(e.target.value)} className={cn(inputClass, "pl-9")} placeholder="Cliente, OS ou descrição" /></div></div></div>
      <div className="flex flex-wrap items-center justify-between gap-2"><select aria-label="Faixa de atraso" value={faixa} onChange={(e) => setFaixa(e.target.value)} className={cn(inputClass, "w-auto text-xs")}><option value="">Todas as faixas de atraso</option>{FAIXAS_ATRASO.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>{can("financeiro", "criar") && <Button size="sm" onClick={onNova}><Plus className="size-4" /> Nova conta a receber</Button>}</div>
      {contasQuery.isLoading && <FinanceiroLoading linhas={4} />}{contasQuery.error && <FinanceiroError mensagem={(contasQuery.error as Error).message} onRetry={() => void contasQuery.refetch()} />}{!contasQuery.isLoading && !contasQuery.error && contas.length === 0 && <FinanceiroEmpty titulo="Nenhuma conta a receber" descricao="Ajuste o mês, a busca ou cadastre um novo valor a receber." acao={can("financeiro", "criar") ? "Nova conta a receber" : undefined} onAcao={can("financeiro", "criar") ? onNova : undefined} />}
      <ul className="space-y-2">{contas.map((conta) => <li key={conta.id} className="rounded-xl border border-border bg-card"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-4"><button type="button" className="min-w-0 text-left" onClick={() => setExpandida(expandida === conta.id ? null : conta.id)} aria-expanded={expandida === conta.id}><span className="flex items-center gap-2">{expandida === conta.id ? <ChevronDown className="size-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}<ArrowUpCircle className="size-4 shrink-0 text-primary" /><span className="truncate font-medium">{conta.cliente}</span></span><span className="mt-1 block truncate pl-6 text-xs text-muted-foreground">{conta.os ? `OS ${conta.os} · ` : ""}{conta.descricao} · Vence {formatDateOnlyISO(conta.vencimento)}</span>{compensacaoMap.has(conta.id) && <span className="mt-2 flex flex-wrap items-center gap-2 pl-6 text-xs"><FinanceiroBadge {...BOLETO_SITUACAO[compensacaoMap.get(conta.id)!.boleto_situacao]} /><span className="text-muted-foreground">Compensação prevista: {formatDateOnlyISO(compensacaoMap.get(conta.id)!.data_compensacao_prevista)}</span></span>}</button><div className="text-right"><p className="font-display font-bold tabular-nums">{money(conta.saldo)}</p><FinanceiroBadge {...STATUS_CONTA_RECEBER[conta.status]} /></div></div>{expandida === conta.id && <div className="border-t border-border px-3 pt-3"><p className="text-xs text-muted-foreground">Original {money(conta.valor_original)} · Recebido {money(conta.valor_recebido)}</p><div className="mt-2 flex flex-wrap gap-2">{conta.saldo > 0 && can("financeiro", "receber") && <Button size="sm" onClick={() => setReceberTarget(conta)}><Wallet className="size-3.5" /> Receber</Button>}{conta.status !== "cancelado" && can("financeiro", "editar") && <Button size="sm" variant="outline" onClick={() => { setEditing(conta); setFormOpen(true); }}><Pencil className="size-3.5" /> Editar</Button>}{conta.status !== "cancelado" && can("financeiro", "cancelar") && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setCancelTarget(conta)}><XCircle className="size-3.5" /> Cancelar</Button>}</div><MovimentosContaList tipo="receber" contaId={conta.id} podeEstornar={can("financeiro", "estornar")} /></div>}</li>)}</ul>
      <ContaReceberForm open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />{receberTarget && <ReceberDialog conta={receberTarget} onClose={() => setReceberTarget(null)} />}{cancelTarget && <CancelarFinanceiroDialog tipo="receber" id={cancelTarget.id} titulo={`${cancelTarget.cliente} — ${cancelTarget.descricao}`} onClose={() => setCancelTarget(null)} />}
    </div>
  );
}
