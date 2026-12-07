import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Paperclip, Users, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, todayManausISO } from "@/lib/format";
import { STATUS_COMPETENCIA, type Colaborador } from "@/lib/folha";
import { proximaCompetencia, type FolhaPainel } from "@/lib/folha-gerencial";
import { rpcFin } from "@/components/financeiro/shared";
import { useContasBancarias } from "@/components/financeiro/conferencia-tab";
import { FinanceiroLoading, FinanceiroError } from "@/components/financeiro/ui";
import { AlterarSalarioDialog, invalidateFolha } from "./colaborador-form";

const money = (v: number) => formatCurrencyBRL(Number(v));
export function useFolhaPainel(competencia = todayManausISO().slice(0, 7) + "-01", enabled = true) {
  return useQuery({ queryKey: ["folha", "painel", competencia], enabled, queryFn: () => rpcFin<FolhaPainel>("folha_painel_gerencial", { p_competencia: competencia }) });
}

export function SalariosVigentes() {
  const { can } = useAccess();
  const q = useFolhaPainel();
  const [editando, setEditando] = useState<Colaborador | null>(null);
  if (q.isLoading) return <FinanceiroLoading linhas={2} />;
  if (q.error) return <FinanceiroError mensagem={(q.error as Error).message} onRetry={() => void q.refetch()} />;
  return <section className="space-y-3 border-b border-border pb-5">
    <h2 className="font-display text-lg font-bold">Salários vigentes</h2>
    <ul className="divide-y divide-border">{q.data?.salarios.map(c => <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="col-span-2 min-w-0 sm:col-span-1"><p className="font-semibold">{c.nome}</p><p className="text-xs text-muted-foreground">{c.tipo_vinculo || "Vínculo não informado"}</p></div>
      <span className={c.salario_atual == null ? "text-sm font-semibold text-warning-foreground" : "text-right text-sm font-bold tabular-nums"}>{c.salario_atual == null ? "Não cadastrado" : money(c.salario_atual)}</span>
      {can("folha", "editar") && <Button size="sm" variant="outline" onClick={() => setEditando(c)}>Definir salário</Button>}
    </li>)}</ul>
    {editando && <AlterarSalarioDialog colaborador={editando} onClose={() => setEditando(null)} />}
  </section>;
}

export function EntregasPendentes({ competencia }: { competencia: string }) {
  const q = useFolhaPainel(competencia);
  if (!q.data?.entregas_pendentes) return null;
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm text-warning-foreground"><span>{q.data.entregas_pendentes} comissões de entrega aguardando validação — {money(q.data.entregas_valor)}</span><Button asChild size="sm" variant="outline"><Link to="/comissao-entrega">Comissão de Entrega <ArrowRight className="size-4" /></Link></Button></div>;
}

export function FolhaDoMesCard() {
  const { can } = useAccess();
  const q = useFolhaPainel(undefined, can("folha", "visualizar"));
  if (!can("folha", "visualizar")) return null;
  const r = q.data?.resumo;
  return <section className="rounded-lg border border-border bg-card p-4">
    <h3 className="flex items-center gap-2 font-semibold"><Users className="size-5 text-primary" />Folha do mês</h3>
    {q.isLoading ? <FinanceiroLoading linhas={1} /> : q.error ? <FinanceiroError mensagem={(q.error as Error).message} onRetry={() => void q.refetch()} /> : <><p className="mt-2 text-sm font-semibold">{q.data?.competencia ? STATUS_COMPETENCIA[q.data.competencia.status].label : "Não aberta"}</p><dl className="mt-3 grid grid-cols-3 gap-2 text-xs">{[{ l: "Total", v: r?.total_folha ?? 0 }, { l: "Pago", v: r?.total_pago ?? 0 }, { l: "Saldo", v: (r?.total_folha ?? 0) - (r?.total_pago ?? 0) }].map(x => <div key={x.l}><dt className="text-muted-foreground">{x.l}</dt><dd className="mt-1 break-words text-right font-bold tabular-nums">{money(x.v)}</dd></div>)}</dl></>}
    <Button asChild variant="ghost" size="sm" className="mt-3 w-full justify-between"><Link to="/colaboradores" search={{ aba: "folha" }}>Abrir Folha <ArrowRight className="size-4" /></Link></Button>
  </section>;
}

export async function enviarComprovanteFolha(file: File | null, data: string): Promise<string | null> {
  if (!file) return null;
  const ext = file.type === "application/pdf" ? "pdf" : "jpg";
  const path = `folha/${data.slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("financeiro-comprovantes").upload(path, file, { contentType: file.type });
  if (error) throw new Error("Não foi possível enviar o comprovante.");
  return path;
}

export function ContaComprovanteFields({ conta, setConta, file, setFile, prefix }: { conta: string; setConta: (v: string) => void; file: File | null; setFile: (v: File | null) => void; prefix: string }) {
  const q = useContasBancarias();
  return <><div><label htmlFor={`${prefix}-conta`} className={labelClass}>Conta bancária de saída *</label><select id={`${prefix}-conta`} value={conta} onChange={e => setConta(e.target.value)} required className={inputClass}><option value="">Selecione…</option>{q.data?.filter(c => c.ativo).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div><div><label htmlFor={`${prefix}-file`} className={labelClass}><Paperclip className="mr-1 inline size-4" />Comprovante (opcional)</label><label htmlFor={`${prefix}-file`} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground"><Paperclip className="size-4 shrink-0" /><span className="min-w-0 truncate">{file?.name ?? "Selecionar foto ou PDF"}</span></label><input id={`${prefix}-file`} type="file" accept="image/*,application/pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} /></div></>;
}

export function AdiantamentoFinanceiroDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const q = useFolhaPainel();
  const [colaborador, setColaborador] = useState("");
  const [data, setData] = useState(todayManausISO());
  const [valor, setValor] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [conta, setConta] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  async function salvar(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const path = await enviarComprovanteFolha(file, data);
      await rpcFin("folha_adiantamento_registrar", { p_colaborador_id: colaborador, p_data: data, p_valor: valor, p_competencia: proximaCompetencia(data), p_motivo: motivo, p_conta_bancaria_id: conta, p_comprovante_path: path });
      invalidateFolha(qc); toast.success("Adiantamento registrado para desconto na próxima competência."); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={o => !o && onClose()}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Adiantamento a colaborador</DialogTitle><DialogDescription>Desconto na próxima competência: {proximaCompetencia(data).slice(0, 7).split("-").reverse().join("/")}.</DialogDescription></DialogHeader><form onSubmit={salvar} className="space-y-3"><div><label htmlFor="adf-colab" className={labelClass}>Colaborador *</label><select id="adf-colab" className={inputClass} value={colaborador} onChange={e => setColaborador(e.target.value)} required><option value="">Selecione…</option>{q.data?.salarios.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div><div className="grid grid-cols-2 gap-3"><div><label htmlFor="adf-valor" className={labelClass}>Valor *</label><MoneyInput id="adf-valor" value={valor} onChange={setValor} /></div><div><label htmlFor="adf-data" className={labelClass}>Data *</label><input id="adf-data" type="date" className={inputClass} value={data} onChange={e => setData(e.target.value)} required /></div></div><ContaComprovanteFields prefix="adf" conta={conta} setConta={setConta} file={file} setFile={setFile} /><div><label htmlFor="adf-motivo" className={labelClass}>Motivo *</label><input id="adf-motivo" value={motivo} onChange={e => setMotivo(e.target.value)} required className={inputClass} /></div><DialogFooter><Button variant="outline" type="button" onClick={onClose}>Cancelar</Button><Button disabled={busy || !valor || valor <= 0 || !conta || !colaborador || !motivo.trim()}>{busy ? "Registrando…" : "Registrar adiantamento"}</Button></DialogFooter></form></DialogContent></Dialog>;
}

export function CustoPessoalTab() {
  const [mes, setMes] = useState(todayManausISO().slice(0, 7));
  const q = useFolhaPainel(`${mes}-01`);
  const pessoas = q.data?.pessoal ?? [];
  const terceiros = q.data?.terceiros ?? [];
  const pago = pessoas.reduce((s,c) => s + Number(c.pago), 0) + terceiros.reduce((s,c) => s + Number(c.pago), 0);
  const previsto = pessoas.reduce((s,c) => s + Number(c.total), 0) + terceiros.reduce((s,c) => s + Number(c.valor), 0);
  return <section className="space-y-4"><div><label htmlFor="cp-mes" className={labelClass}>Competência</label><input id="cp-mes" type="month" value={mes} onChange={e => setMes(e.target.value)} className={`${inputClass} sm:w-56`} /></div><h2 className="font-display text-lg font-bold">Custo de pessoal do mês</h2>{q.isLoading ? <FinanceiroLoading linhas={3} /> : q.error ? <FinanceiroError mensagem={(q.error as Error).message} onRetry={() => void q.refetch()} /> : <><div className="grid grid-cols-2 gap-4 border-y border-border py-4"><div><p className="text-xs text-muted-foreground">Previsto / aprovado</p><p className="mt-1 text-right font-bold tabular-nums">{money(previsto)}</p></div><div><p className="text-xs text-muted-foreground">Efetivamente pago</p><p className="mt-1 text-right font-bold text-primary tabular-nums">{money(pago)}</p></div></div>{[{ titulo: "Folha por colaborador", rows: pessoas.map(c => ({ id: c.colaborador_id, nome: c.nome, previsto: c.total, pago: c.pago })) }, { titulo: "Serviços terceirizados", rows: terceiros.map(c => ({ id: c.id, nome: c.descricao, previsto: c.valor, pago: c.pago })) }].map(g => <div key={g.titulo}><h3 className="mb-2 font-semibold">{g.titulo}</h3><ul className="divide-y divide-border">{!g.rows.length && <li className="py-3 text-sm text-muted-foreground">Sem dados</li>}{g.rows.map(c => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0 flex-1 break-words">{c.nome}</span><div className="text-right tabular-nums"><p className="font-semibold">{money(c.pago)} pago</p><p className="text-xs text-muted-foreground">{money(c.previsto)} previsto</p></div></li>)}</ul></div>)}</>}</section>;
}