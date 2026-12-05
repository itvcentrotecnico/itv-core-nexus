import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Pencil, Plus, Repeat2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { monthFromDateISO, type ContaFixa, type ContaPagarSaldo } from "@/lib/financeiro";
import { totalFixoPrevisto } from "@/lib/financeiro-natureza";
import { fimDoMesISO } from "@/lib/financeiro-ui";
import { useContasPagar } from "./hoje-tab";
import { useContasBancarias } from "./conferencia-tab";
import { ContaPagarForm } from "./forms";
import { NaturezaBadge, ReclassificarDialog } from "./natureza";
import { rpcFin, useFinanceiroRefs } from "./shared";
import { FinanceiroEmpty, FinanceiroError, FinanceiroLoading, KpiCard } from "./ui";

const money = (value: number | null | undefined) => formatCurrencyBRL(Number(value ?? 0));
const competenciaAtual = () => `${monthFromDateISO(todayManausISO())}-01`;

export function FixasTab({ can, onNova }: { can: ReturnType<typeof useAccess>["can"]; onNova: () => void }) {
  const qc = useQueryClient();
  const [mes, setMes] = useState(monthFromDateISO(todayManausISO()));
  const [editingModel, setEditingModel] = useState<ContaFixa | null>(null);
  const [editingConta, setEditingConta] = useState<ContaPagarSaldo | null>(null);
  const [reclass, setReclass] = useState<ContaPagarSaldo | null>(null);
  const [busy, setBusy] = useState(false);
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
  const contasMes = (contasQuery.data ?? []).filter((c) => c.conta_fixa_id && c.competencia?.slice(0, 7) === mes);
  const totalPrevisto = totalFixoPrevisto(modelos, `${mes}-01`);
  const ativos = modelos.filter((m) => m.ativa && m.inicio <= fimDoMesISO(mes) && (!m.fim || m.fim >= `${mes}-01`)).length;

  async function gerar() {
    setBusy(true);
    try {
      const r = await rpcFin("fin_contas_fixas_gerar", { p_competencia: `${mes}-01` });
      toast.success(`${Number(r["geradas"])} conta(s) gerada(s); ${Number(r["existentes"])} já existia(m).`);
      await qc.invalidateQueries({ queryKey: ["financeiro"] });
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3">
      <KpiCard label="Total fixo mensal previsto" value={money(totalPrevisto)} sub="Modelos ativos nesta competência" />
      <KpiCard label="Contas fixas ativas" value={String(ativos)} sub="Geração automática todo dia 1" />
      <div className="rounded-xl border border-border bg-card p-4"><label className="text-xs text-muted-foreground" htmlFor="fixas-mes">Competência</label><input id="fixas-mes" type="month" className={inputClass + " mt-1"} value={mes} onChange={(e) => setMes(e.target.value)} /></div>
    </div>
    <div className="flex flex-wrap justify-end gap-2 pb-20 sm:pb-0">
      {can("financeiro", "criar") && <Button variant="outline" disabled={busy} onClick={() => void gerar()}><CalendarPlus className="size-4" />{busy ? "Gerando…" : "Gerar contas fixas do mês"}</Button>}
      {can("financeiro", "criar") && <Button onClick={onNova}><Plus className="size-4" />Nova despesa fixa</Button>}
    </div>
    {modelosQuery.isLoading && <FinanceiroLoading linhas={2} />}
    {modelosQuery.error && <FinanceiroError mensagem={(modelosQuery.error as Error).message} onRetry={() => void modelosQuery.refetch()} />}
    <section className="space-y-3">
      <div><h3 className="font-display font-bold">Modelos de despesas fixas</h3><p className="text-sm text-muted-foreground">Encerrar um modelo não apaga as contas já geradas.</p></div>
      {!modelosQuery.isLoading && modelos.length === 0 && <FinanceiroEmpty titulo="Cadastre sua primeira despesa fixa" descricao="Inclua aluguel, energia, internet, sistemas e outros compromissos mensais com valor previsto." acao={can("financeiro", "criar") ? "Nova despesa fixa" : undefined} onAcao={can("financeiro", "criar") ? onNova : undefined} />}
      <ul className="grid gap-3 lg:grid-cols-2">{modelos.map((m) => <li key={m.id} className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{m.descricao}</p><p className="mt-1 text-xs text-muted-foreground">{m.categoria?.nome ?? "Sem categoria"}{m.fornecedor?.nome ? ` · ${m.fornecedor.nome}` : ""}</p></div><NaturezaBadge natureza="fixa" /></div>
        <div className="mt-3 flex items-end justify-between gap-3"><div><p className="text-right font-display text-xl font-bold tabular-nums">{money(m.valor_previsto)}</p><p className="text-xs text-muted-foreground">Vence todo dia {m.dia_vencimento} · desde {formatDateOnlyISO(m.inicio)}</p></div><Button size="sm" variant="outline" onClick={() => setEditingModel(m)}><Pencil className="size-3.5" />Editar</Button></div>
        {!m.ativa && <p className="mt-2 text-xs text-muted-foreground">Modelo inativo · contas anteriores preservadas{m.fim ? ` · fim ${formatDateOnlyISO(m.fim)}` : ""}</p>}
      </li>)}</ul>
    </section>
    <section className="space-y-3">
      <div><h3 className="font-display font-bold">Contas fixas geradas em {mes.split("-").reverse().join("/")}</h3><p className="text-sm text-muted-foreground">Edite o valor real quando a fatura chegar; o previsto fica preservado.</p></div>
      {!contasQuery.isLoading && contasMes.length === 0 && <FinanceiroEmpty titulo="Nenhuma conta fixa gerada neste mês" descricao="Cadastre os modelos e use o botão de geração mensal." />}
      <ul className="space-y-2">{contasMes.map((c) => <li key={c.id} className="rounded-xl border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><div><p className="font-semibold">{c.descricao}</p><p className="mt-1 text-xs text-muted-foreground">Vence {formatDateOnlyISO(c.vencimento)} · previsto {money(c.valor_previsto)}</p></div><div className="text-right"><p className="font-display text-lg font-bold tabular-nums">{money(c.valor_original)}</p><p className="text-xs text-muted-foreground">saldo {money(c.saldo)}</p></div></div>
        <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setEditingConta(c)}><Pencil className="size-3.5" />Editar valor real</Button>{can("financeiro", "editar") && <Button size="sm" variant="ghost" onClick={() => setReclass(c)}><Repeat2 className="size-3.5" />Reclassificar</Button>}</div>
      </li>)}</ul>
    </section>
    <ContaFixaForm open={!!editingModel} editing={editingModel} onClose={() => setEditingModel(null)} />
    <ContaPagarForm open={!!editingConta} editing={editingConta} onClose={() => setEditingConta(null)} />
    {reclass && <ReclassificarDialog tipo="conta" id={reclass.id} descricao={reclass.descricao} natureza={reclass.natureza} onClose={() => setReclass(null)} />}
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
