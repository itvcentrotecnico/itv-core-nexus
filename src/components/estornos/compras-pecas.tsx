import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Package, Plus, XCircle } from "lucide-react";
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
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import {
  CHAVES_AFETADAS_POR_COMPRA_PECA,
  cancelarCompraPeca,
  listarComprasPecas,
  registrarCompraPeca,
  totalCompraPeca,
  validarCompraPeca,
  type CompraPeca,
} from "@/lib/compras-pecas";
import { mensagemErro } from "@/lib/erros";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { cn } from "@/lib/utils";

const btnSecundario = "rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary";

function CompraFormDialog({ open, onOpenChange, tipos }: { open: boolean; onOpenChange: (o: boolean) => void; tipos: { id: string; nome: string }[] }) {
  const qc = useQueryClient();
  const hoje = todayManausISO();
  const [data, setData] = useState(hoje);
  const [os, setOs] = useState("");
  const [tipoPecaId, setTipoPecaId] = useState("");
  const [descricao, setDescricao] = useState("");
  const [quantidade, setQuantidade] = useState("1");
  const [valorUnitario, setValorUnitario] = useState<number | null>(null);
  const [observacao, setObservacao] = useState("");
  const [registroId, setRegistroId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setData(todayManausISO());
    setOs("");
    setTipoPecaId("");
    setDescricao("");
    setQuantidade("1");
    setValorUnitario(null);
    setObservacao("");
    setRegistroId(crypto.randomUUID());
  }, [open]);

  const qtd = quantidade.trim() === "" ? null : Number(quantidade.replace(",", "."));
  const qtdValida = qtd !== null && Number.isFinite(qtd) ? qtd : null;
  const total = totalCompraPeca(qtdValida, valorUnitario);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const pendencia = validarCompraPeca({ data, os, tipoPecaId, quantidade: qtdValida, valorUnitario }, hoje);
    if (pendencia || qtdValida === null || valorUnitario === null) {
      toast.error(pendencia ?? "Confira os campos.");
      return;
    }
    setSaving(true);
    try {
      await registrarCompraPeca(registroId, { data, os, tipoPecaId, quantidade: qtdValida, valorUnitario, descricao, observacao });
      toast.success("Compra de peça lançada. O custo já entrou na OS.");
      for (const k of CHAVES_AFETADAS_POR_COMPRA_PECA) void qc.invalidateQueries({ queryKey: [k] });
      onOpenChange(false);
    } catch (err) {
      toast.error(mensagemErro(err, "Não foi possível lançar a compra."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lançar compra de peça</DialogTitle>
          <DialogDescription>O valor vira custo de peça da OS informada.</DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cp-data" className={labelClass}>Data da compra *</label>
              <input id="cp-data" type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="cp-os" className={labelClass}>OS *</label>
              <input id="cp-os" type="text" inputMode="numeric" autoComplete="off" maxLength={30} value={os} onChange={(e) => setOs(e.target.value)} placeholder="Número da OS" className={inputClass} />
            </div>
          </div>
          <div>
            <label htmlFor="cp-tipo" className={labelClass}>Tipo de peça *</label>
            <select id="cp-tipo" value={tipoPecaId} onChange={(e) => setTipoPecaId(e.target.value)} className={inputClass}>
              <option value="">Selecione…</option>
              {tipos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="cp-descricao" className={labelClass}>Peça comprada (opcional)</label>
            <input id="cp-descricao" type="text" maxLength={120} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: barra de LED 55 polegadas" className={inputClass} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cp-qtd" className={labelClass}>Quantidade *</label>
              <input id="cp-qtd" type="text" inputMode="decimal" autoComplete="off" value={quantidade} onChange={(e) => setQuantidade(e.target.value.replace(/[^0-9.,]/g, ""))} className={inputClass} />
            </div>
            <div>
              <label htmlFor="cp-valor" className={labelClass}>Valor de cada peça *</label>
              <MoneyInput id="cp-valor" value={valorUnitario} onChange={setValorUnitario} className={inputClass} placeholder="0,00" />
            </div>
          </div>
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">
            Custo da compra: <strong className="tabular-nums">{formatCurrencyBRL(total)}</strong>
          </p>
          <div>
            <label htmlFor="cp-obs" className={labelClass}>Observação (opcional)</label>
            <textarea id="cp-obs" rows={2} maxLength={300} value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Fornecedor, nota, forma de pagamento…" className={cn(inputClass, "resize-none")} />
          </div>
          <DialogFooter>
            <button type="button" onClick={() => onOpenChange(false)} className={btnSecundario}>Voltar</button>
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Salvar compra
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CancelarCompraDialog({ compra, onOpenChange }: { compra: CompraPeca | null; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  async function confirmar() {
    if (!compra) return;
    if (!motivo.trim()) {
      toast.error("Informe o motivo do cancelamento.");
      return;
    }
    setSaving(true);
    try {
      await cancelarCompraPeca(compra.id, motivo.trim());
      toast.success("Compra cancelada.");
      for (const k of CHAVES_AFETADAS_POR_COMPRA_PECA) void qc.invalidateQueries({ queryKey: [k] });
      setMotivo("");
      onOpenChange(false);
    } catch (e) {
      toast.error(mensagemErro(e, "Não foi possível cancelar a compra."));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={!!compra} onOpenChange={(o) => { if (!o) setMotivo(""); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar compra de peça</DialogTitle>
          <DialogDescription>O custo sai da OS, mas a compra continua na lista como cancelada.</DialogDescription>
        </DialogHeader>
        {compra && (
          <p className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">
            {formatCurrencyBRL(compra.valor_total)} · {formatDateOnlyISO(compra.data)} · OS {compra.os} · {compra.tipo_peca}
          </p>
        )}
        <div>
          <label htmlFor="cp-cancel-motivo" className={labelClass}>Motivo do cancelamento</label>
          <textarea id="cp-cancel-motivo" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={cn(inputClass, "resize-none")} />
        </div>
        <DialogFooter>
          <button type="button" onClick={() => onOpenChange(false)} className={btnSecundario}>Voltar</button>
          <button type="button" onClick={confirmar} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-md bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Confirmar cancelamento
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Situacao({ c }: { c: CompraPeca }) {
  if (c.status === "cancelado") return <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Cancelada</span>;
  if (c.devolvido > 0) return <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-foreground">Devolução de {formatCurrencyBRL(c.devolvido)}</span>;
  return null;
}

export function ComprasPecas() {
  const hoje = todayManausISO();
  const [from, setFrom] = useState(hoje);
  const [to, setTo] = useState(hoje);
  const [tipo, setTipo] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [cancelando, setCancelando] = useState<CompraPeca | null>(null);

  const periodoValido = !!from && !!to && from <= to;
  const q = useQuery({
    queryKey: ["compras-pecas", from, to],
    enabled: periodoValido,
    queryFn: () => listarComprasPecas(from, to),
  });
  const itens = useMemo(() => (q.data?.itens ?? []).filter((c) => !tipo || c.tipo_peca === tipo), [q.data, tipo]);
  const t = q.data?.totais;
  const porTipo = t?.por_tipo ?? [];
  const btn = "inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-secondary";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Gastos do dia com compra de peças. Cada compra vira custo de peça da OS.
          {q.data && !q.data.ve_todas && " Você vê as compras que lançou."}
        </p>
        {q.data?.pode_criar && (
          <button type="button" onClick={() => setFormOpen(true)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Lançar compra de peça
          </button>
        )}
      </div>

      <section aria-label="Filtros das compras" className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-3">
        <div>
          <label htmlFor="cp-f-de" className={labelClass}>De</label>
          <input id="cp-f-de" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="cp-f-ate" className={labelClass}>Até</label>
          <input id="cp-f-ate" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="cp-f-tipo" className={labelClass}>Tipo de peça</label>
          <select id="cp-f-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={inputClass}>
            <option value="">Todos</option>
            {(q.data?.tipos_peca ?? []).map((x) => <option key={x.id} value={x.nome}>{x.nome}</option>)}
          </select>
        </div>
      </section>

      <section aria-label="Totais das compras" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Custo com peças" value={formatCurrencyBRL(t?.valor ?? 0)} sub="Compras válidas no período" highlight />
        <KpiCard label="Compras" value={String(t?.quantidade ?? 0)} sub={t?.cancelados ? `${t.cancelados} cancelada(s)` : "Nenhuma cancelada"} />
        <KpiCard label="OS com compra" value={String(t?.os ?? 0)} sub="Ordens de serviço no período" />
        <KpiCard label="Maior gasto por tipo" value={formatCurrencyBRL(porTipo[0]?.valor ?? 0)} sub={porTipo[0]?.tipo ?? "Sem dados"} />
      </section>

      {porTipo.length > 1 && (
        <ul aria-label="Custo por tipo de peça" className="flex flex-wrap gap-2 text-xs">
          {porTipo.map((p) => (
            <li key={p.tipo} className="rounded-full border border-border bg-card px-3 py-1 text-foreground">
              {p.tipo}: <strong className="tabular-nums">{formatCurrencyBRL(p.valor)}</strong>
            </li>
          ))}
        </ul>
      )}

      {!periodoValido && <p role="alert" className="text-sm text-destructive">Informe um período válido.</p>}
      {q.isLoading && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
      {q.isError && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {mensagemErro(q.error, "Não foi possível carregar as compras de peças.")}{" "}
          <button type="button" className="font-semibold underline" onClick={() => void q.refetch()}>Tentar de novo</button>
        </div>
      )}

      {q.isSuccess && itens.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-card/60 p-10 text-center">
          <Package className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-foreground">Nenhuma compra de peça no período</p>
          <p className="mt-1 text-sm text-muted-foreground">As compras lançadas aparecem aqui com a OS e o tipo de peça.</p>
        </div>
      )}

      {itens.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card lg:block">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">OS</th>
                  <th className="px-4 py-3">Tipo de peça</th>
                  <th className="px-4 py-3 text-right">Qtd.</th>
                  <th className="px-4 py-3 text-right">Valor unitário</th>
                  <th className="px-4 py-3 text-right">Custo</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((c) => (
                  <tr key={c.id} className={cn("border-b border-border align-top last:border-0", c.status === "cancelado" && "opacity-70")}>
                    <td className="px-4 py-3">
                      <span className="block font-medium text-foreground">{formatDateOnlyISO(c.data)}</span>
                      <span className="block text-xs text-muted-foreground">por {c.responsavel ?? "—"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-foreground">OS {c.os}</span>
                      <span className="block max-w-xs truncate text-xs text-muted-foreground">{c.cliente ?? "Cliente não localizado no Caixa"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block text-foreground">{c.tipo_peca}</span>
                      {c.descricao !== c.tipo_peca && <span className="block max-w-xs text-xs text-muted-foreground">{c.descricao}</span>}
                      {c.observacao && <span className="block max-w-xs text-xs text-muted-foreground">{c.observacao}</span>}
                      {c.status === "cancelado" && <span className="block max-w-xs text-xs text-muted-foreground">Cancelada por {c.cancelado_por ?? "—"}: {c.motivo_cancelamento}</span>}
                      <span className="mt-1 block"><Situacao c={c} /></span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{c.quantidade}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-muted-foreground">{formatCurrencyBRL(c.valor_unitario)}</td>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-foreground", c.status === "cancelado" && "line-through")}>{formatCurrencyBRL(c.valor_total)}</td>
                    <td className="px-4 py-3 text-right">
                      {c.pode_cancelar && <button type="button" className={btn} onClick={() => setCancelando(c)}><XCircle className="h-3.5 w-3.5" aria-hidden="true" />Cancelar</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 lg:hidden" aria-label="Compras de peças">
            {itens.map((c) => (
              <li key={c.id} className={cn("rounded-xl border border-border bg-card p-4 text-sm", c.status === "cancelado" && "opacity-70")}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">OS {c.os} · {c.tipo_peca}</p>
                    <p className="truncate text-xs text-muted-foreground">{formatDateOnlyISO(c.data)} · por {c.responsavel ?? "—"}</p>
                  </div>
                  <p className={cn("shrink-0 font-display text-base font-bold tabular-nums text-foreground", c.status === "cancelado" && "line-through")}>{formatCurrencyBRL(c.valor_total)}</p>
                </div>
                <div className="mt-2"><Situacao c={c} /></div>
                <dl className="mt-3 space-y-1 border-t border-border pt-3 text-xs">
                  <div className="flex justify-between gap-2"><dt className="shrink-0 text-muted-foreground">Cliente</dt><dd className="min-w-0 truncate text-right text-foreground">{c.cliente ?? "Não localizado no Caixa"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Quantidade</dt><dd className="text-right tabular-nums text-foreground">{c.quantidade} × {formatCurrencyBRL(c.valor_unitario)}</dd></div>
                  {c.descricao !== c.tipo_peca && <div className="flex justify-between gap-2"><dt className="shrink-0 text-muted-foreground">Peça</dt><dd className="min-w-0 text-right text-foreground">{c.descricao}</dd></div>}
                </dl>
                {c.observacao && <p className="mt-2 text-xs text-muted-foreground">{c.observacao}</p>}
                {c.status === "cancelado" && <p className="mt-2 text-xs text-muted-foreground">Cancelada por {c.cancelado_por ?? "—"}: {c.motivo_cancelamento}</p>}
                {c.pode_cancelar && <div className="mt-3 flex justify-end"><button type="button" className={btn} onClick={() => setCancelando(c)}><XCircle className="h-3.5 w-3.5" aria-hidden="true" />Cancelar</button></div>}
              </li>
            ))}
          </ul>
        </>
      )}

      <CompraFormDialog open={formOpen} onOpenChange={setFormOpen} tipos={q.data?.tipos_peca ?? []} />
      <CancelarCompraDialog compra={cancelando} onOpenChange={(o) => !o && setCancelando(null)} />
    </div>
  );
}
