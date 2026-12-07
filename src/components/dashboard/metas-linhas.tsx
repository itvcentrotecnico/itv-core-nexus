import { LINHA_LABEL, type MetasLinhas } from "@/lib/linhas-negocio";
import { formatCurrencyBRL } from "@/lib/format";
import { Progress } from "@/components/ui/progress";

export function MetasLinhasBarras({ dados }: { dados: MetasLinhas }) {
  return <section className="space-y-4" aria-label="Metas por linha de negócio">{dados.linhas.map(l => <div key={l.linha} className="space-y-1.5"><div className="flex flex-wrap justify-between gap-1 text-sm"><strong>{LINHA_LABEL[l.linha]}</strong><span className="text-right tabular-nums">{formatCurrencyBRL(l.realizado)} / {l.meta === null ? "Sem meta" : formatCurrencyBRL(l.meta)}</span></div><Progress value={Math.min(l.percentual ?? 0,100)} aria-label={`Progresso ${LINHA_LABEL[l.linha]}`} /><div className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground"><span>{l.percentual === null ? "Sem meta cadastrada" : `${l.percentual.toFixed(1).replace(".",",")}% atingido`}</span>{l.gap !== null && <span className="text-right tabular-nums">Faltam {formatCurrencyBRL(l.gap)} · {formatCurrencyBRL(l.ritmo_dia_util ?? 0)}/dia útil</span>}</div></div>)}</section>;
}