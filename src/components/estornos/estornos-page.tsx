import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Loader2, Pencil, Plus, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KpiCard } from "@/components/caixa/kpi-card";
import { ComprasPecas } from "@/components/estornos/compras-pecas";
import { EstornoFormDialog } from "@/components/estornos/estorno-form";
import { useAccess } from "@/hooks/use-auth";
import { GRUPO_RECEITA_LABEL, inputClass, labelClass } from "@/lib/caixa";
import { mensagemErro } from "@/lib/erros";
import { formatCurrencyBRL, formatDateOnlyISO, formatDateTimeITV, todayManausISO } from "@/lib/format";
import {
  CHAVES_AFETADAS_POR_ESTORNO,
  MOTIVOS_ESTORNO,
  cancelarEstorno,
  formaDevolucaoLabel,
  historicoEstorno,
  listarEstornos,
  motivoEstornoLabel,
  type Estorno,
} from "@/lib/estornos";
import { cn } from "@/lib/utils";

function Selos({ e }: { e: Estorno }) {
  return (
    <span className="flex flex-wrap gap-1">
      {e.status === "cancelado" && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Cancelado</span>}
      {e.comissao_entrega && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-foreground">Comissão de entrega vinculada</span>}
      {e.conta_receber_aberta && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-foreground">Conta a receber em aberto</span>}
      {e.dia_fechado && e.status === "ativo" && <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Caixa fechado</span>}
    </span>
  );
}

function Acoes({ e, onEditar, onCancelar, onHistorico }: { e: Estorno; onEditar: () => void; onCancelar: () => void; onHistorico: () => void }) {
  const btn = "inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary";
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      {e.pode_editar && <button type="button" className={btn} onClick={onEditar}><Pencil className="h-3.5 w-3.5" aria-hidden="true" />Editar</button>}
      {e.pode_cancelar && <button type="button" className={cn(btn, "text-destructive")} onClick={onCancelar}><XCircle className="h-3.5 w-3.5" aria-hidden="true" />Cancelar</button>}
      <button type="button" className={btn} onClick={onHistorico}><History className="h-3.5 w-3.5" aria-hidden="true" />Histórico</button>
    </span>
  );
}

const CAMPOS_HISTORICO: { campo: string; label: string; fmt: (v: unknown) => string }[] = [
  { campo: "valor", label: "Valor", fmt: (v) => formatCurrencyBRL(Number(v ?? 0)) },
  { campo: "data_estorno", label: "Data", fmt: (v) => (typeof v === "string" ? formatDateOnlyISO(v) : "—") },
  { campo: "motivo_codigo", label: "Motivo", fmt: (v) => motivoEstornoLabel(v as string | null) },
  { campo: "forma_estorno", label: "Forma de devolução", fmt: (v) => formaDevolucaoLabel(v as string | null) },
  { campo: "observacao", label: "Observação", fmt: (v) => (typeof v === "string" && v ? v : "—") },
  { campo: "motivo_cancelamento", label: "Motivo do cancelamento", fmt: (v) => (typeof v === "string" && v ? v : "—") },
];
const ACAO_LABEL: Record<string, string> = { criar: "Lançado", editar: "Editado", cancelar: "Cancelado" };

function HistoricoDialog({ estorno, onOpenChange }: { estorno: Estorno | null; onOpenChange: (o: boolean) => void }) {
  const q = useQuery({
    queryKey: ["estornos", "historico", estorno?.id],
    enabled: !!estorno,
    queryFn: () => historicoEstorno(estorno!.id),
  });
  return (
    <Dialog open={!!estorno} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Histórico do estorno</DialogTitle>
          <DialogDescription>Quem lançou, editou ou cancelou, com os valores antes e depois.</DialogDescription>
        </DialogHeader>
        {q.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {q.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar o histórico.</p>}
        <ol className="space-y-3">
          {(q.data ?? []).map((h, i) => {
            const mudancas = CAMPOS_HISTORICO.filter((c) => (h.antes ? JSON.stringify(h.antes[c.campo] ?? null) !== JSON.stringify(h.depois?.[c.campo] ?? null) : h.depois?.[c.campo] != null));
            return (
              <li key={i} className="rounded-md border border-border bg-card p-3 text-sm">
                <p className="font-semibold text-foreground">{ACAO_LABEL[h.acao] ?? h.acao} por {h.usuario ?? "—"}</p>
                <p className="text-xs text-muted-foreground">{formatDateTimeITV(h.quando)}</p>
                <ul className="mt-2 space-y-0.5 text-xs text-foreground">
                  {mudancas.map((c) => (
                    <li key={c.campo}>
                      <span className="text-muted-foreground">{c.label}: </span>
                      {h.antes ? <>{c.fmt(h.antes[c.campo])} → <strong>{c.fmt(h.depois?.[c.campo])}</strong></> : <strong>{c.fmt(h.depois?.[c.campo])}</strong>}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

function CancelarDialog({ estorno, onOpenChange }: { estorno: Estorno | null; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  async function confirmar() {
    if (!estorno) return;
    if (!motivo.trim()) {
      toast.error("Informe o motivo do cancelamento.");
      return;
    }
    setSaving(true);
    try {
      await cancelarEstorno(estorno.id, motivo.trim());
      toast.success("Estorno cancelado.");
      for (const k of CHAVES_AFETADAS_POR_ESTORNO) void qc.invalidateQueries({ queryKey: [k] });
      setMotivo("");
      onOpenChange(false);
    } catch (e) {
      toast.error(mensagemErro(e, "Não foi possível cancelar o estorno."));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={!!estorno} onOpenChange={(o) => { if (!o) setMotivo(""); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar estorno</DialogTitle>
          <DialogDescription>O estorno deixa de descontar o faturamento, mas continua na lista como cancelado.</DialogDescription>
        </DialogHeader>
        {estorno && (
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">
            {formatCurrencyBRL(estorno.valor)} · {formatDateOnlyISO(estorno.data_estorno)} · {estorno.lancamento.os ? `OS ${estorno.lancamento.os}` : "Sem OS"} · {estorno.lancamento.cliente ?? "—"}
          </p>
        )}
        <div>
          <label htmlFor="est-cancel-motivo" className={labelClass}>Motivo do cancelamento</label>
          <textarea id="est-cancel-motivo" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={cn(inputClass, "resize-none")} />
        </div>
        <DialogFooter>
          <button type="button" onClick={() => onOpenChange(false)} className="rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary">Voltar</button>
          <button type="button" onClick={confirmar} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-md bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Confirmar cancelamento
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EstornosPage() {
  const { can } = useAccess();
  const podePecas = can("pecas", "criar") || can("pecas", "visualizar") || can("pecas", "visualizar_todos");
  const [aba, setAba] = useState<"estornos" | "pecas">("estornos");
  const hoje = todayManausISO();
  const [from, setFrom] = useState(`${hoje.slice(0, 8)}01`);
  const [to, setTo] = useState(hoje);
  const [vendedor, setVendedor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Estorno | null>(null);
  const [cancelando, setCancelando] = useState<Estorno | null>(null);
  const [historico, setHistorico] = useState<Estorno | null>(null);

  const periodoValido = !!from && !!to && from <= to;
  const q = useQuery({
    queryKey: ["estornos", "lista", from, to, vendedor, motivo],
    enabled: periodoValido,
    queryFn: () => listarEstornos({ from, to, vendedor, motivo }),
  });
  const itens = useMemo(() => q.data?.itens ?? [], [q.data]);
  const t = q.data?.totais;

  const abrirNovo = () => { setEditando(null); setFormOpen(true); };
  const abrirEdicao = (e: Estorno) => { setEditando(e); setFormOpen(true); };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Estornos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {aba === "pecas" ? "Compra de peças do dia, com OS e tipo de peça." : "Devoluções a clientes vinculadas a lançamentos do Caixa. O estorno desconta o faturamento na data em que foi feito."}
          </p>
        </div>
        {aba === "estornos" && q.data?.pode_criar && (
          <button type="button" onClick={abrirNovo} className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Lançar estorno
          </button>
        )}
      </div>

      {podePecas && (
        <div role="tablist" aria-label="Seções" className="inline-flex rounded-lg border border-border bg-card p-1 text-sm">
          {([["estornos", "Estornos"], ["pecas", "Compra de peças"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={aba === k} onClick={() => setAba(k)} className={cn("rounded-md px-4 py-1.5 font-medium transition-colors", aba === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary")}>
              {label}
            </button>
          ))}
        </div>
      )}

      {aba === "pecas" && podePecas && <ComprasPecas />}

      {aba === "estornos" && (<>
      <section aria-label="Filtros" className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="est-f-de" className={labelClass}>De</label>
          <input id="est-f-de" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="est-f-ate" className={labelClass}>Até</label>
          <input id="est-f-ate" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="est-f-vendedor" className={labelClass}>Vendedor</label>
          <select id="est-f-vendedor" value={vendedor} onChange={(e) => setVendedor(e.target.value)} className={inputClass}>
            <option value="">Todos</option>
            {(q.data?.vendedores ?? []).map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="est-f-motivo" className={labelClass}>Motivo</label>
          <select id="est-f-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} className={inputClass}>
            <option value="">Todos</option>
            {MOTIVOS_ESTORNO.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
      </section>

      <section aria-label="Totais do período" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Total estornado" value={formatCurrencyBRL(t?.valor ?? 0)} sub="Estornos ativos no período" highlight />
        <KpiCard label="Estornos" value={String(t?.quantidade ?? 0)} sub={t?.cancelados ? `${t.cancelados} cancelado(s)` : "Nenhum cancelado"} />
        <KpiCard label="Devolvido em dinheiro" value={formatCurrencyBRL(t?.dinheiro ?? 0)} sub="Reduz o dinheiro esperado do caixa" />
        <KpiCard label="Por linha de negócio" value={formatCurrencyBRL(t?.servicos ?? 0)} sub={`Serviços · TVs ${formatCurrencyBRL(t?.venda_tv ?? 0)} · Acessórios ${formatCurrencyBRL(t?.acessorios ?? 0)}`} />
      </section>

      {!periodoValido && <p role="alert" className="text-sm text-destructive">Informe um período válido.</p>}
      {q.isLoading && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
      {q.isError && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {mensagemErro(q.error, "Não foi possível carregar os estornos.")}{" "}
          <button type="button" className="font-semibold underline" onClick={() => void q.refetch()}>Tentar de novo</button>
        </div>
      )}

      {q.isSuccess && itens.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-card/60 p-10 text-center">
          <Undo2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-foreground">Nenhum estorno no período</p>
          <p className="mt-1 text-sm text-muted-foreground">Os estornos lançados aparecem aqui com o lançamento original.</p>
        </div>
      )}

      {itens.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card lg:block">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Estorno</th>
                  <th className="px-4 py-3">Motivo e devolução</th>
                  <th className="px-4 py-3">Lançamento original</th>
                  <th className="px-4 py-3">Linha</th>
                  <th className="px-4 py-3 text-right">Valor da venda</th>
                  <th className="px-4 py-3 text-right">Estornado</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((e) => (
                  <tr key={e.id} className={cn("border-b border-border align-top last:border-0", e.status === "cancelado" && "opacity-70")}>
                    <td className="px-4 py-3">
                      <span className="block font-medium text-foreground">{formatDateOnlyISO(e.data_estorno)}</span>
                      <span className="block text-xs text-muted-foreground">por {e.responsavel ?? "—"}</span>
                      <span className="mt-1 block"><Selos e={e} /></span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-foreground">{motivoEstornoLabel(e.motivo_codigo)}</span>
                      <span className="block text-xs text-muted-foreground">{formaDevolucaoLabel(e.forma_estorno)}</span>
                      {e.observacao && <span className="mt-1 block max-w-xs text-xs text-muted-foreground">{e.observacao}</span>}
                      {e.status === "cancelado" && <span className="mt-1 block max-w-xs text-xs text-muted-foreground">Cancelado por {e.cancelado_por ?? "—"}: {e.motivo_cancelamento}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-foreground">{formatDateOnlyISO(e.lancamento.data_lancamento)} · {e.lancamento.os ? `OS ${e.lancamento.os}` : "Sem OS"}</span>
                      <span className="block max-w-xs truncate text-xs text-muted-foreground">{e.lancamento.cliente ?? "Cliente não informado"}</span>
                      <span className="block text-xs text-muted-foreground">Vendedor: {e.lancamento.vendedor ?? "—"}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{e.lancamento.grupo_receita ? GRUPO_RECEITA_LABEL[e.lancamento.grupo_receita] : "Sem categoria"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-muted-foreground">{formatCurrencyBRL(e.lancamento.valor_final)}</td>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-foreground", e.status === "cancelado" && "line-through")}>{formatCurrencyBRL(e.valor)}</td>
                    <td className="px-4 py-3"><Acoes e={e} onEditar={() => abrirEdicao(e)} onCancelar={() => setCancelando(e)} onHistorico={() => setHistorico(e)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 lg:hidden" aria-label="Estornos">
            {itens.map((e) => (
              <li key={e.id} className={cn("rounded-xl border border-border bg-card p-4 text-sm", e.status === "cancelado" && "opacity-70")}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{formatDateOnlyISO(e.data_estorno)} · {motivoEstornoLabel(e.motivo_codigo)}</p>
                    <p className="text-xs text-muted-foreground">{formaDevolucaoLabel(e.forma_estorno)} · por {e.responsavel ?? "—"}</p>
                  </div>
                  <p className={cn("shrink-0 font-display text-base font-bold tabular-nums text-foreground", e.status === "cancelado" && "line-through")}>{formatCurrencyBRL(e.valor)}</p>
                </div>
                <div className="mt-2"><Selos e={e} /></div>
                <dl className="mt-3 space-y-1 border-t border-border pt-3 text-xs">
                  <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Venda</dt><dd className="text-right text-foreground">{formatDateOnlyISO(e.lancamento.data_lancamento)} · {e.lancamento.os ? `OS ${e.lancamento.os}` : "Sem OS"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="shrink-0 text-muted-foreground">Cliente</dt><dd className="min-w-0 truncate text-right text-foreground">{e.lancamento.cliente ?? "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Linha</dt><dd className="text-right text-foreground">{e.lancamento.grupo_receita ? GRUPO_RECEITA_LABEL[e.lancamento.grupo_receita] : "Sem categoria"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Valor da venda</dt><dd className="text-right tabular-nums text-foreground">{formatCurrencyBRL(e.lancamento.valor_final)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Vendedor</dt><dd className="text-right text-foreground">{e.lancamento.vendedor ?? "—"}</dd></div>
                </dl>
                {e.observacao && <p className="mt-2 text-xs text-muted-foreground">{e.observacao}</p>}
                {e.status === "cancelado" && <p className="mt-2 text-xs text-muted-foreground">Cancelado por {e.cancelado_por ?? "—"}: {e.motivo_cancelamento}</p>}
                <div className="mt-3"><Acoes e={e} onEditar={() => abrirEdicao(e)} onCancelar={() => setCancelando(e)} onHistorico={() => setHistorico(e)} /></div>
              </li>
            ))}
          </ul>
        </>
      )}

      </>)}

      <EstornoFormDialog open={formOpen} onOpenChange={setFormOpen} editando={editando} />
      <CancelarDialog estorno={cancelando} onOpenChange={(o) => !o && setCancelando(null)} />
      <HistoricoDialog estorno={historico} onOpenChange={(o) => !o && setHistorico(null)} />
    </div>
  );
}
