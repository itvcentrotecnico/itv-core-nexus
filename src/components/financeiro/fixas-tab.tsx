import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CalendarPlus, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { monthFromDateISO, type ContaFixa } from "@/lib/financeiro";
import { totalFixoPrevisto } from "@/lib/financeiro-natureza";
import { contaPagarAberta, somarValores, type FiltroPagar } from "@/lib/financeiro-ui";
import { useContasPagar } from "./hoje-tab";
import { useContasBancarias } from "./conferencia-tab";
import { ContasPagarTab } from "./pagar-tab";
import { NaturezaBadge } from "./natureza";
import { ExcluirButton, ExcluirFinanceiroDialog, type ExcluirAlvo } from "./excluir";
import { rpcFin, useFinanceiroRefs } from "./shared";
import { FinanceiroEmpty, FinanceiroError, FinanceiroLoading, KpiCard } from "./ui";

const money = (value: number | null | undefined) => formatCurrencyBRL(Number(value ?? 0));
const competenciaAtual = () => `${monthFromDateISO(todayManausISO())}-01`;

export function FixasTab({ can, onNova, filtroInicial = "todas", mes, onMesChange }: {
  can: ReturnType<typeof useAccess>["can"];
  onNova: () => void;
  filtroInicial?: FiltroPagar;
  mes: string;
  onMesChange: (mes: string) => void;
}) {
  const qc = useQueryClient();
  const hoje = todayManausISO();
  const [editingModel, setEditingModel] = useState<ContaFixa | null>(null);
  const [busy, setBusy] = useState(false);
  const [excluirAlvo, setExcluirAlvo] = useState<ExcluirAlvo | null>(null);
  const modelosQuery = useQuery({
    queryKey: ["financeiro", "contas-fixas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contas_fixas").select("*, categoria:categorias_financeiras(nome), fornecedor:fornecedores(nome), centro:centros_custo(nome)").order("descricao");
      if (error) throw error;
      return (data ?? []) as unknown as ContaFixa[];
    },
  });
  const contasQuery = useContasPagar();
  const modelos = useMemo(() => modelosQuery.data ?? [], [modelosQuery.data]);
  const contasMes = (contasQuery.data ?? []).filter((c) => c.natureza === "fixa" && c.competencia?.slice(0, 7) === mes && c.status !== "cancelado");
  const abertas = contasMes.filter(contaPagarAberta);
  const vencidas = abertas.filter((c) => c.vencimento < hoje);
  const totalPrevisto = totalFixoPrevisto(modelos, `${mes}-01`);

  async function gerar() {
    setBusy(true);
    try {
      const r = await rpcFin("fin_contas_fixas_gerar", { p_competencia: `${mes}-01` });
      toast.success(`${Number(r["geradas"])} conta(s) gerada(s); ${Number(r["existentes"])} já existia(m).`);
      await qc.invalidateQueries({ queryKey: ["financeiro"] });
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  }

  async function encerrar(modelo: ContaFixa) {
    setBusy(true);
    try {
      await rpcFin("fin_conta_fixa_salvar", {
        p_id: modelo.id, p_descricao: modelo.descricao, p_categoria_id: modelo.categoria_id, p_subcategoria_id: modelo.subcategoria_id,
        p_centro_custo_id: modelo.centro_custo_id, p_fornecedor_id: modelo.fornecedor_id, p_valor_previsto: modelo.valor_previsto,
        p_dia_vencimento: modelo.dia_vencimento, p_conta_bancaria_id: modelo.conta_bancaria_id, p_inicio: modelo.inicio,
        p_fim: modelo.fim ?? hoje, p_ativa: false,
      });
      toast.success("Despesa fixa encerrada. As contas já geradas foram preservadas.");
      await qc.invalidateQueries({ queryKey: ["financeiro"] });
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h2 className="font-display text-lg font-bold">Despesas Fixas</h2><p className="text-sm text-muted-foreground">Compromissos mensais gerados pelos modelos cadastrados.</p></div>
      <div><label className={labelClass} htmlFor="fixas-mes">Competência</label><input id="fixas-mes" type="month" className={inputClass} value={mes} onChange={(e) => onMesChange(e.target.value)} /></div>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard label="Total fixo mensal previsto" value={money(totalPrevisto)} sub="Modelos ativos nesta competência" />
      <KpiCard label="Pago no mês" value={money(somarValores(contasMes, (c) => Number(c.valor_pago)))} tone="good" />
      <KpiCard label="A pagar no mês" value={money(somarValores(abertas, (c) => Number(c.saldo)))} />
      <KpiCard label="Vencidas" value={money(somarValores(vencidas, (c) => Number(c.saldo)))} sub={`${vencidas.length} ${vencidas.length === 1 ? "conta" : "contas"}`} tone={vencidas.length > 0 ? "bad" : undefined} />
    </div>

    <ContasPagarTab can={can} filtroInicial={filtroInicial} natureza="fixa" mes={mes} />

    <section className="space-y-3 border-t border-border pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-lg font-bold">Cadastro de fixas</h3><p className="text-sm text-muted-foreground">Encerrar um modelo não apaga as contas já geradas.</p></div><div className="flex flex-wrap gap-2">{can("financeiro", "criar") && <Button variant="outline" disabled={busy} onClick={() => void gerar()}><CalendarPlus className="size-4" />{busy ? "Processando…" : "Gerar contas do mês"}</Button>}{can("financeiro", "criar") && <Button onClick={onNova}><Plus className="size-4" />Nova fixa</Button>}</div></div>
      {modelosQuery.isLoading && <FinanceiroLoading linhas={2} />}
      {modelosQuery.error && <FinanceiroError mensagem={(modelosQuery.error as Error).message} onRetry={() => void modelosQuery.refetch()} />}
      {!modelosQuery.isLoading && modelos.length === 0 && <FinanceiroEmpty titulo="Cadastre sua primeira despesa fixa" descricao="Inclua aluguel, energia, internet, sistemas e outros compromissos mensais com valor previsto." acao={can("financeiro", "criar") ? "Nova fixa" : undefined} onAcao={can("financeiro", "criar") ? onNova : undefined} />}
      <ul className="grid gap-3 lg:grid-cols-2">{modelos.map((m) => <li key={m.id} className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{m.descricao}</p><p className="mt-1 text-xs text-muted-foreground">{m.categoria?.nome ?? "Sem categoria"}{m.fornecedor?.nome ? ` · ${m.fornecedor.nome}` : ""}</p></div><NaturezaBadge natureza="fixa" /></div>
        <div className="mt-3 flex items-end justify-between gap-3"><div><p className="text-right font-display text-xl font-bold tabular-nums">{money(m.valor_previsto)}</p><p className="text-xs text-muted-foreground">Vence todo dia {m.dia_vencimento} · desde {formatDateOnlyISO(m.inicio)}</p></div><div className="flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setEditingModel(m)}><Pencil className="size-3.5" />Editar</Button>{m.ativa && can("financeiro", "editar") && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void encerrar(m)}><Archive className="size-3.5" />Encerrar</Button>}{can("financeiro", "excluir") && <ExcluirButton onClick={() => setExcluirAlvo({ tipo: "modelo", id: m.id, descricao: m.descricao, valor: Number(m.valor_previsto) })} />}</div></div>
        {!m.ativa && <p className="mt-2 text-xs text-muted-foreground">Modelo inativo · contas anteriores preservadas{m.fim ? ` · fim ${formatDateOnlyISO(m.fim)}` : ""}</p>}
      </li>)}</ul>
    </section>
    {excluirAlvo && <ExcluirFinanceiroDialog alvo={excluirAlvo} onClose={() => setExcluirAlvo(null)} />}
    <ContaFixaForm open={!!editingModel} editing={editingModel} onClose={() => setEditingModel(null)} />
  </div>;
}

export function ContaFixaForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: ContaFixa | null }) {
  const qc = useQueryClient();
  const refs = useFinanceiroRefs(open);
  const contas = useContasBancarias();
  const [busy, setBusy] = useState(false);
  const [descricao, setDescricao] = useState("");
  const [categoria, setCategoria] = useState("");
  const [subcategoria, setSubcategoria] = useState("");
  const [centro, setCentro] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [conta, setConta] = useState("");
  const [valor, setValor] = useState<number | null>(null);
  const [dia, setDia] = useState(5);
  const [inicio, setInicio] = useState(competenciaAtual());
  const [fim, setFim] = useState("");
  const [ativa, setAtiva] = useState(true);
  const [gerarAtual, setGerarAtual] = useState(true);

  useEffect(() => {
    if (!open) return;
    setDescricao(editing?.descricao ?? ""); setCategoria(editing?.categoria_id ?? ""); setSubcategoria(editing?.subcategoria_id ?? "");
    setCentro(editing?.centro_custo_id ?? ""); setFornecedor(editing?.fornecedor_id ?? ""); setConta(editing?.conta_bancaria_id ?? "");
    setValor(editing?.valor_previsto ?? null); setDia(editing?.dia_vencimento ?? 5); setInicio(editing?.inicio ?? competenciaAtual());
    setFim(editing?.fim ?? ""); setAtiva(editing?.ativa ?? true); setGerarAtual(!editing);
  }, [open, editing]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!descricao.trim() || !valor || !categoria) { toast.error("Informe descrição, categoria e valor previsto."); return; }
    setBusy(true);
    try {
      await rpcFin("fin_conta_fixa_salvar", {
        p_id: editing?.id ?? null, p_descricao: descricao.trim(), p_categoria_id: categoria, p_subcategoria_id: subcategoria || null,
        p_centro_custo_id: centro || null, p_fornecedor_id: fornecedor || null, p_valor_previsto: valor,
        p_dia_vencimento: dia, p_conta_bancaria_id: conta || null, p_inicio: inicio, p_fim: fim || null, p_ativa: ativa,
      });
      if (!editing && gerarAtual) await rpcFin("fin_contas_fixas_gerar", { p_competencia: competenciaAtual() });
      toast.success(editing ? "Modelo atualizado; contas anteriores preservadas." : gerarAtual ? "Despesa fixa criada e geração do mês executada." : "Despesa fixa criada.");
      await qc.invalidateQueries({ queryKey: ["financeiro"] });
      onClose();
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  }

  const r = refs.data;
  return <Dialog open={open} onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto max-sm:inset-x-4 max-sm:top-4 max-sm:w-auto max-sm:translate-x-0 max-sm:translate-y-0 sm:max-w-2xl">
    <DialogHeader><DialogTitle>{editing ? "Editar despesa fixa" : "Nova despesa fixa"}</DialogTitle><DialogDescription>O modelo gera uma conta por competência, sem duplicar.</DialogDescription></DialogHeader>
    <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className={labelClass} htmlFor="cf-desc">Descrição *</label><input id="cf-desc" className={inputClass} value={descricao} onChange={(e) => setDescricao(e.target.value)} required /></div>
      <div><label className={labelClass} htmlFor="cf-cat">Categoria *</label><select id="cf-cat" className={inputClass} value={categoria} onChange={(e) => { setCategoria(e.target.value); setSubcategoria(""); }} required><option value="">Selecione</option>{r?.categorias.filter((c) => c.ativo && c.tipo !== "receita").map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
      <div><label className={labelClass} htmlFor="cf-sub">Subcategoria</label><select id="cf-sub" className={inputClass} value={subcategoria} onChange={(e) => setSubcategoria(e.target.value)}><option value="">—</option>{r?.subcategorias.filter((s) => s.ativo && s.categoria_id === categoria).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></div>
      <div><label className={labelClass} htmlFor="cf-centro">Centro de custo</label><select id="cf-centro" className={inputClass} value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">—</option>{r?.centros.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
      <div><label className={labelClass} htmlFor="cf-forn">Fornecedor</label><select id="cf-forn" className={inputClass} value={fornecedor} onChange={(e) => setFornecedor(e.target.value)}><option value="">—</option>{r?.fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></div>
      <div><label className={labelClass} htmlFor="cf-valor">Valor previsto *</label><MoneyInput id="cf-valor" value={valor} onChange={setValor} /></div>
      <div><label className={labelClass} htmlFor="cf-dia">Dia de vencimento *</label><input id="cf-dia" type="number" inputMode="numeric" min={1} max={31} className={inputClass} value={dia} onChange={(e) => setDia(Number(e.target.value))} required /></div>
      <div className="sm:col-span-2"><label className={labelClass} htmlFor="cf-conta">Conta bancária de pagamento</label><select id="cf-conta" className={inputClass} value={conta} onChange={(e) => setConta(e.target.value)}><option value="">Definir no pagamento</option>{(contas.data ?? []).filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
      <div><label className={labelClass} htmlFor="cf-inicio">Início *</label><input id="cf-inicio" type="date" className={inputClass} value={inicio} onChange={(e) => setInicio(e.target.value)} required /></div>
      <div><label className={labelClass} htmlFor="cf-fim">Fim (opcional)</label><input id="cf-fim" type="date" className={inputClass} value={fim} onChange={(e) => setFim(e.target.value)} /></div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} />Modelo ativo</label>
      {!editing && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={gerarAtual} onChange={(e) => setGerarAtual(e.target.checked)} />Gerar a conta do mês atual</label>}
      <DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar despesa fixa"}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}
