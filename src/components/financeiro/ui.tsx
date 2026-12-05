import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function FinanceiroLoading({ linhas = 4 }: { linhas?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Carregando">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20" />)}
      </div>
      {Array.from({ length: linhas }, (_, i) => <Skeleton key={i} className="h-24" />)}
      <span className="sr-only">Carregando informações…</span>
    </div>
  );
}

export function FinanceiroError({ mensagem, onRetry }: { mensagem: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center" role="alert">
      <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
      <div>
        <p className="font-semibold text-foreground">Não foi possível carregar</p>
        <p className="mt-1 text-sm text-muted-foreground">{mensagem}</p>
      </div>
      <Button variant="outline" onClick={onRetry}>Tentar de novo</Button>
    </div>
  );
}

export function FinanceiroEmpty({
  titulo,
  descricao,
  acao,
  onAcao,
  emDia = false,
}: {
  titulo: string;
  descricao: string;
  acao?: string | undefined;
  onAcao?: (() => void) | undefined;
  emDia?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-4 py-8 text-center">
      {emDia && <CheckCircle2 className="size-6 text-primary" aria-hidden="true" />}
      <p className={cn("font-semibold", emDia ? "text-primary" : "text-foreground")}>{titulo}</p>
      <p className="max-w-md text-sm text-muted-foreground">{descricao}</p>
      {acao && onAcao && <Button variant="outline" size="sm" className="mt-2" onClick={onAcao}>{acao}</Button>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "good" | "bad" | undefined;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-right font-display text-xl font-bold tabular-nums", tone === "good" && "text-primary", tone === "bad" && "text-destructive")}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function FinanceiroBadge({ label, className }: { label: string; className: string }) {
  return <span className={cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", className)}>{label}</span>;
}
