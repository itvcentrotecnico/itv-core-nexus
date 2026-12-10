import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

import { formatCurrencyBRL, formatDateOnlyISO } from "@/lib/format";
import { rotuloFaixa, rpcPremio, type PremioPainel } from "@/lib/premio";

/** Prêmio por desempenho do mês: contagem validada, faixa atual e quanto falta. */
export function PremioCard({ tecnicoId }: { tecnicoId: string }) {
  const q = useQuery({
    queryKey: ["premio", "painel", tecnicoId],
    queryFn: () => rpcPremio<PremioPainel>("premio_desempenho_painel", { p_tecnico_id: tecnicoId }),
  });
  const d = q.data;
  if (!d?.ok || !d.regra) return null;
  const v = d.contagem.validados;
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <Trophy className="size-4 text-primary" />
        <h3 className="font-display text-sm font-semibold text-foreground">
          Prêmio por desempenho do mês
        </h3>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Item titulo="TVs validadas" valor={String(v)} sub="Sem retornos em garantia" />
        <Item
          titulo="Faixa atual"
          valor={formatCurrencyBRL(Number(d.faixa?.valor ?? 0))}
          sub={d.faixa ? `${rotuloFaixa(d.faixa)} TVs` : "Abaixo da primeira faixa"}
        />
        <Item
          titulo="Próxima faixa"
          valor={d.proxima ? `Faltam ${d.proxima.faltam} TVs` : "Faixa máxima"}
          sub={d.proxima ? `${formatCurrencyBRL(Number(d.proxima.valor))} a partir de ${d.proxima.minimo}` : "Parabéns!"}
        />
        <Item titulo="Aguardando validação" valor={String(d.contagem.pendentes)} sub="Ainda não contam" />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Apuração em {d.apuracao ? formatDateOnlyISO(d.apuracao) : "—"} · pago com a folha do mês
        seguinte, após aprovação do gestor.
        {d.comissao && ` Situação: ${d.comissao.status} (${formatCurrencyBRL(Number(d.comissao.valor_final))}).`}
      </p>
    </section>
  );
}

function Item({ titulo, valor, sub }: { titulo: string; valor: string; sub: string }) {
  return (
    <div className="rounded-lg border border-border/70 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{titulo}</p>
      <p className="mt-1 font-display text-lg font-bold text-card-foreground">{valor}</p>
      <p className="text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}
