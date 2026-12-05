import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, ChevronDown, LayoutGrid, List, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  ITEM_LABEL,
  ITENS_CONFERENCIA,
  type ItemConferencia,
  type LancamentoConferencia,
} from "@/lib/conferencia-lancamentos";
import type { StatusConferencia } from "@/lib/financeiro-conferencia";
import { formatCurrencyBRL, formatDateOnlyISO } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ViewModeConferencia = "lista" | "blocos";
type Confirmar = (modelos: LancamentoConferencia[]) => Promise<boolean>;
type Divergir = (modelos: LancamentoConferencia[], itens: ItemConferencia[], motivo: string) => Promise<boolean>;

export function ViewToggleConferencia({ view, onChange }: { view: ViewModeConferencia; onChange: (view: ViewModeConferencia) => void }) {
  return (
    <div role="group" aria-label="Visualização" className="flex items-center gap-1 rounded-md border border-border bg-background p-1">
      {([["lista", "Lista", List], ["blocos", "Blocos", LayoutGrid]] as const).map(([key, label, Icon]) => (
        <button key={key} type="button" aria-pressed={view === key} onClick={() => onChange(key)} className={cn("inline-flex min-h-8 items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors", view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
          <Icon className="size-3.5" aria-hidden="true" />{label}
        </button>
      ))}
    </div>
  );
}

export function SeloConferencia({ modelo }: { modelo: LancamentoConferencia }) {
  const itens = modelo.itensDivergentes.map((item) => ITEM_LABEL[item]).join(", ");
  if (modelo.status === "divergente") {
    return (
      <details className="group inline-block max-w-full text-left">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full bg-destructive/10 px-2 py-1 text-[11px] font-semibold text-destructive">
          <AlertTriangle className="size-3" />Divergente{itens ? `: ${itens}` : ""}
        </summary>
        {modelo.motivo && <p className="mt-1 max-w-64 text-xs leading-relaxed text-destructive">{modelo.motivo}</p>}
      </details>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold", modelo.status === "conferido" ? "bg-primary/10 text-primary" : "bg-warning/10 text-warning-foreground")}>
      {modelo.status === "conferido" && <CheckCircle2 className="size-3" />}
      {modelo.status === "conferido" ? "Conferido ✓" : "Pendente"}
    </span>
  );
}

function ConferenciaFooter({ modelo, podeConferir, onConfirmar, onDivergente }: {
  modelo: LancamentoConferencia;
  podeConferir: boolean;
  onConfirmar: Confirmar;
  onDivergente: Divergir;
}) {
  const [marcados, setMarcados] = useState<ItemConferencia[]>(modelo.itensConferidos);
  const [divergenteAberto, setDivergenteAberto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    setMarcados(modelo.status === "conferido" ? [...ITENS_CONFERENCIA] : []);
  }, [modelo.id, modelo.status, modelo.conferidoEm]);

  const alternar = (item: ItemConferencia) => {
    setMarcados((atual) => atual.includes(item) ? atual.filter((valor) => valor !== item) : [...atual, item]);
  };
  const confirmar = async () => {
    setBusy(true);
    const ok = await onConfirmar([modelo]);
    setBusy(false);
    if (ok) {
      setSaindo(true);
      window.setTimeout(() => setSaindo(false), 220);
    }
  };

  return (
    <div className={cn("mt-3 border-t border-border pt-3", saindo && "saindo")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Conferência financeira</p>
        <SeloConferencia modelo={modelo} />
      </div>
      {podeConferir && modelo.ativo && modelo.status !== "conferido" && (
        <>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {ITENS_CONFERENCIA.map((item) => (
              <label key={item} className="flex min-h-8 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input type="checkbox" className="size-4 accent-primary" checked={marcados.includes(item)} onChange={() => alternar(item)} disabled={busy} />
                {ITEM_LABEL[item]}
              </label>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-10 border-destructive/30 text-destructive" disabled={busy} onClick={() => setDivergenteAberto(true)}>
              <AlertTriangle className="size-4" />Não bateu
            </Button>
            <Button type="button" size="sm" className="min-h-10" disabled={busy || marcados.length !== 3} onClick={() => void confirmar()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Confirmar
            </Button>
          </div>
          <Button type="button" variant="ghost" size="sm" className="mt-1 min-h-9 w-full text-primary" disabled={busy} onClick={() => { setMarcados([...ITENS_CONFERENCIA]); void confirmar(); }}>
            <CheckCircle2 className="size-4" />Tudo certo ✓
          </Button>
        </>
      )}
      {divergenteAberto && (
        <NaoBateuDialog modelo={modelo} busy={busy} onClose={() => setDivergenteAberto(false)} onSalvar={async (itens, motivo) => {
          setBusy(true);
          const ok = await onDivergente([modelo], itens, motivo);
          setBusy(false);
          if (ok) {
            setDivergenteAberto(false);
            setSaindo(true);
            window.setTimeout(() => setSaindo(false), 220);
          }
        }} />
      )}
    </div>
  );
}

function NaoBateuDialog({ modelo, busy, onClose, onSalvar }: {
  modelo: LancamentoConferencia;
  busy: boolean;
  onClose: () => void;
  onSalvar: (itens: ItemConferencia[], motivo: string) => Promise<void>;
}) {
  const [itens, setItens] = useState<ItemConferencia[]>(modelo.itensDivergentes);
  const [motivo, setMotivo] = useState(modelo.motivo ?? "");
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Não bateu</DialogTitle>
          <DialogDescription>OS {modelo.os ?? "—"} · marque o que divergiu e explique o motivo.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2">
          {ITENS_CONFERENCIA.map((item) => (
            <label key={item} className={cn("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-semibold", itens.includes(item) ? "border-destructive bg-destructive/5 text-destructive" : "border-border")}>
              <input type="checkbox" className="size-4 accent-destructive" checked={itens.includes(item)} onChange={() => setItens((atual) => atual.includes(item) ? atual.filter((valor) => valor !== item) : [...atual, item])} />
              {ITEM_LABEL[item]}
            </label>
          ))}
        </div>
        <div>
          <label htmlFor={`motivo-${modelo.id}`} className="mb-1.5 block text-sm font-medium">Motivo obrigatório</label>
          <Textarea id={`motivo-${modelo.id}`} value={motivo} onChange={(event) => setMotivo(event.target.value)} placeholder="Ex.: o valor registrado difere do comprovante" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Voltar</Button>
          <Button variant="destructive" disabled={busy || itens.length === 0 || !motivo.trim()} onClick={() => void onSalvar(itens, motivo)}>
            {busy && <Loader2 className="size-4 animate-spin" />}Salvar divergência
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface SharedProps {
  modelos: LancamentoConferencia[];
  podeConferir: boolean;
  onConfirmar: Confirmar;
  onDivergente: Divergir;
  acoes?: ((modelo: LancamentoConferencia) => ReactNode) | undefined;
  detalhes?: ((modelo: LancamentoConferencia) => ReactNode) | undefined;
  onDetalhe?: ((modelo: LancamentoConferencia) => void) | undefined;
  onPagamentoClick?: ((modelo: LancamentoConferencia, pagamentoId: string) => void) | undefined;
  selecionados?: Set<string> | undefined;
  onSelecionar?: ((modelo: LancamentoConferencia) => void) | undefined;
}

function Selecao({ modelo, selecionados, onSelecionar }: Pick<SharedProps, "selecionados" | "onSelecionar"> & { modelo: LancamentoConferencia }) {
  if (!selecionados || !onSelecionar || !modelo.ativo || modelo.status === "conferido") return null;
  return <input type="checkbox" aria-label={`Selecionar OS ${modelo.os ?? "sem OS"}`} className="size-4 shrink-0 accent-primary" checked={selecionados.has(modelo.id)} onChange={() => onSelecionar(modelo)} />;
}

function Metodo({ modelo, onPagamentoClick }: Pick<SharedProps, "onPagamentoClick"> & { modelo: LancamentoConferencia }) {
  if (!onPagamentoClick) return <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{modelo.metodo}</p>;
  return (
    <div className="flex flex-wrap gap-x-1 gap-y-1 text-xs text-muted-foreground">
      {modelo.pagamentos.map((pagamento, index) => (
        <button key={pagamento.id} type="button" className="text-left underline decoration-border underline-offset-2 hover:text-primary" onClick={() => onPagamentoClick(modelo, pagamento.id)}>
          {index > 0 ? "+ " : ""}{pagamento.descricao}
        </button>
      ))}
    </div>
  );
}

function Card({ modelo, ...props }: SharedProps & { modelo: LancamentoConferencia }) {
  const [aberto, setAberto] = useState(false);
  return (
    <li className="group flex h-full min-w-0 flex-col rounded-xl border border-border bg-card p-4 transition-all duration-200 group-has-[.saindo]:translate-x-2 group-has-[.saindo]:opacity-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Selecao modelo={modelo} selecionados={props.selecionados} onSelecionar={props.onSelecionar} />
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-foreground">{modelo.os ? `OS ${modelo.os}` : "Sem OS"}</p>
            <p className="truncate text-sm text-muted-foreground">{modelo.cliente ?? "Cliente não informado"}</p>
          </div>
        </div>
        {props.acoes?.(modelo)}
      </div>
      <p className="mt-3 text-right font-display text-2xl font-bold tabular-nums text-foreground">{formatCurrencyBRL(modelo.valorPago)}</p>
      <div className="mt-2 min-h-8"><Metodo modelo={modelo} onPagamentoClick={props.onPagamentoClick} /></div>
      {(props.detalhes || props.onDetalhe) && (
        <button type="button" onClick={() => props.onDetalhe ? props.onDetalhe(modelo) : setAberto((valor) => !valor)} aria-expanded={props.onDetalhe ? undefined : aberto} className="mt-2 inline-flex min-h-8 items-center gap-1 self-start text-xs font-medium text-primary hover:underline">
          {props.onDetalhe ? "Detalhes bancários" : aberto ? "Ocultar detalhes" : "Ver detalhes"}<ChevronDown className={cn("size-3.5 transition-transform", aberto && "rotate-180")} />
        </button>
      )}
      {aberto && props.detalhes && <div className="mt-2 border-t border-border pt-3">{props.detalhes(modelo)}</div>}
      <div className="mt-auto"><ConferenciaFooter modelo={modelo} podeConferir={props.podeConferir} onConfirmar={props.onConfirmar} onDivergente={props.onDivergente} /></div>
    </li>
  );
}

type SortKey = "data" | "os" | "cliente" | "valor" | "metodo" | "conferencia";
function SortButton({ label, column, sort, onSort, className }: { label: string; column: SortKey; sort: { key: SortKey; direction: "asc" | "desc" }; onSort: (key: SortKey) => void; className?: string }) {
  return <button type="button" onClick={() => onSort(column)} className={cn("inline-flex items-center gap-1 text-left uppercase", className)}>{label}{sort.key === column && <span aria-hidden="true">{sort.direction === "asc" ? "↑" : "↓"}</span>}</button>;
}

function MobileRow({ modelo, ...props }: SharedProps & { modelo: LancamentoConferencia }) {
  return (
    <li className="group border-b border-border p-3 transition-all duration-200 last:border-0 group-has-[.saindo]:translate-x-2 group-has-[.saindo]:opacity-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-2"><Selecao modelo={modelo} selecionados={props.selecionados} onSelecionar={props.onSelecionar} /><div><p className="text-xs text-muted-foreground">{formatDateOnlyISO(modelo.data)}</p><p className="font-display text-sm font-bold">{modelo.os ? `OS ${modelo.os}` : "Sem OS"}</p></div></div>
        <div className="flex items-start gap-2"><p className="font-display text-lg font-bold tabular-nums">{formatCurrencyBRL(modelo.valorPago)}</p>{props.acoes?.(modelo)}</div>
      </div>
      <p className="mt-1 truncate text-sm">{modelo.cliente ?? "Cliente não informado"}</p>
      <div className="mt-1"><Metodo modelo={modelo} onPagamentoClick={props.onPagamentoClick} /></div>
      {props.onDetalhe && <Button variant="ghost" size="sm" className="mt-1 min-h-8 px-0 text-primary" onClick={() => props.onDetalhe!(modelo)}>Detalhes bancários</Button>}
      <ConferenciaFooter modelo={modelo} podeConferir={props.podeConferir} onConfirmar={props.onConfirmar} onDivergente={props.onDivergente} />
    </li>
  );
}

export function LancamentosConferencia({ view, ...props }: SharedProps & { view: ViewModeConferencia }) {
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>({ key: "data", direction: "desc" });
  const ordenados = useMemo(() => {
    const valor = (modelo: LancamentoConferencia): string | number => {
      if (sort.key === "valor") return modelo.valorPago;
      if (sort.key === "metodo") return modelo.metodo;
      if (sort.key === "conferencia") return modelo.status;
      return modelo[sort.key] ?? "";
    };
    return [...props.modelos].sort((a, b) => {
      const resultado = typeof valor(a) === "number" ? Number(valor(a)) - Number(valor(b)) : String(valor(a)).localeCompare(String(valor(b)), "pt-BR", { numeric: true });
      return sort.direction === "asc" ? resultado : -resultado;
    });
  }, [props.modelos, sort]);
  const onSort = (key: SortKey) => setSort((atual) => ({ key, direction: atual.key === key && atual.direction === "asc" ? "desc" : "asc" }));

  if (view === "blocos") {
    return <ul className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4">{props.modelos.map((modelo) => <Card key={modelo.id} modelo={modelo} {...props} />)}</ul>;
  }

  return (
    <>
      <ul className="rounded-xl border border-border bg-card md:hidden">{props.modelos.map((modelo) => <MobileRow key={modelo.id} modelo={modelo} {...props} />)}</ul>
      <div className="hidden max-h-[70vh] overflow-auto rounded-xl border border-border bg-card md:block">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="sticky top-0 z-10 bg-card shadow-[0_1px_0_hsl(var(--border))]">
            <tr className="text-xs font-semibold text-muted-foreground">
              <th className="px-3 py-3 text-left"><SortButton label="Data" column="data" sort={sort} onSort={onSort} /></th>
              <th className="px-3 py-3 text-left"><SortButton label="OS" column="os" sort={sort} onSort={onSort} /></th>
              <th className="px-3 py-3 text-left"><SortButton label="Cliente" column="cliente" sort={sort} onSort={onSort} /></th>
              <th className="px-3 py-3 text-right"><SortButton label="Valor pago" column="valor" sort={sort} onSort={onSort} className="ml-auto" /></th>
              <th className="px-3 py-3 text-left"><SortButton label="Método" column="metodo" sort={sort} onSort={onSort} /></th>
              <th className="px-3 py-3 text-left"><SortButton label="Conferência" column="conferencia" sort={sort} onSort={onSort} /></th>
              <th className="px-3 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {ordenados.map((modelo) => (
              <tr key={modelo.id} className="group border-t border-border align-top transition-all duration-200 hover:bg-secondary/30 group-has-[.saindo]:translate-x-2 group-has-[.saindo]:opacity-0">
                <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{formatDateOnlyISO(modelo.data)}</td>
                <td className="px-3 py-3"><div className="flex items-center gap-2"><Selecao modelo={modelo} selecionados={props.selecionados} onSelecionar={props.onSelecionar} /><strong>{modelo.os ?? "—"}</strong></div></td>
                <td className="max-w-44 truncate px-3 py-3">{modelo.cliente ?? "—"}</td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums">{formatCurrencyBRL(modelo.valorPago)}</td>
                <td className="max-w-56 px-3 py-3"><Metodo modelo={modelo} onPagamentoClick={props.onPagamentoClick} /></td>
                <td className="min-w-72 px-3 py-3"><ConferenciaFooter modelo={modelo} podeConferir={props.podeConferir} onConfirmar={props.onConfirmar} onDivergente={props.onDivergente} /></td>
                <td className="px-3 py-3 text-right">{props.acoes?.(modelo)}{props.onDetalhe && <Button variant="ghost" size="sm" onClick={() => props.onDetalhe!(modelo)}>Detalhes</Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
