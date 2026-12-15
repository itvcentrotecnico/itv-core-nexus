import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Flag, Gauge, Target, TrendingUp } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import type { CaixaIndicadores } from "@/lib/caixa";
import { formatCurrencyBRL, todayManausISO } from "@/lib/format";
import {
  FAIXA_LABEL,
  RITMO_LABEL,
  SEMAFORO_LABEL,
  calcularProjecao,
  type MetasFaturamento,
  type Semaforo,
} from "@/lib/projecao";
import { cn } from "@/lib/utils";
import { MetasLinhasBarras } from "./metas-linhas";
import { faturamentoServicosAcessorios, type MetasLinhas } from "@/lib/linhas-negocio";

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const SEMAFORO_CLASSE: Record<Semaforo, string> = {
  vermelho: "border-destructive/30 bg-destructive/5 text-destructive",
  amarelo: "border-amber-500/30 bg-amber-500/5 text-amber-700",
  verde_claro: "border-primary/30 bg-primary/5 text-primary",
  verde: "border-primary/50 bg-primary/10 text-primary",
};

function Bloco({
  titulo,
  icone: Icone,
  children,
}: {
  titulo: string;
  icone: typeof Target;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-background p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {titulo}
        </p>
        <Icone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function fmtDias(v: number): string {
  return v.toFixed(1).replace(".", ",").replace(",0", "");
}

/**
 * Projeção de fechamento do mês: metas, ritmo necessário, projeção e marcos.
 * Usa exclusivamente a fonte do Caixa Diário (caixa_indicadores) do mês corrente.
 */
export function ProjecaoMesCard() {
  const hojeIso = todayManausISO();
  const hoje = useMemo(() => {
    const [y = 0, m = 1, d = 1] = hojeIso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }, [hojeIso]);

  const inicioMes = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const segunda = useMemo(() => {
    const s = new Date(hoje);
    s.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
    const primeiro = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    return iso(s < primeiro ? primeiro : s);
  }, [hoje]);

  const mesQuery = useQuery({
    queryKey: ["projecao-mes", inicioMes, hojeIso],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("caixa_indicadores", {
        p_from: inicioMes,
        p_to: hojeIso,
      });
      if (error) throw error;
      return data as unknown as CaixaIndicadores;
    },
  });

  const semanaQuery = useQuery({
    queryKey: ["projecao-semana", segunda, hojeIso],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("caixa_indicadores", {
        p_from: segunda,
        p_to: hojeIso,
      });
      if (error) throw error;
      return data as unknown as CaixaIndicadores;
    },
  });

  const metasQuery = useQuery({ queryKey: ["projecao-metas-linhas", inicioMes, hojeIso], queryFn: async () => {
    const { data, error } = await supabase.rpc("metas_por_linha", { p_ref: hojeIso });
    if (error) throw error;
    return data as unknown as MetasLinhas;
  } });
  const metas: MetasFaturamento = { piso: metasQuery.data?.piso ?? 0, meta: metasQuery.data?.linhas.find(l => l.linha === "total")?.meta ?? 0, desafio: metasQuery.data?.desafio ?? 0 };

  const ind = mesQuery.data;
  const semanaInd = semanaQuery.data;

  const p = useMemo(
    () =>
      calcularProjecao({
        faturamento: ind?.ok ? (ind.faturamento_final ?? 0) : 0,
        ticketMedio: ind?.ok ? (ind.ticket_medio ?? 0) : 0,
        hoje,
        realizadoSemana: semanaInd?.ok ? (semanaInd.faturamento_final ?? 0) : null,
        metas,
      }),
    [ind, semanaInd, hoje, metasQuery.data],
  );

  if (mesQuery.isLoading) {
    return (
      <div className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
        Carregando a projeção do mês…
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Meta Total ITV
          </p>
          <h2 className="font-display text-lg font-bold text-card-foreground">
            Projeção de {MESES[hoje.getMonth()]}
          </h2>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold",
            SEMAFORO_CLASSE[p.semaforo],
          )}
        >
          {SEMAFORO_LABEL[p.semaforo]}
        </span>
      </div>

      {/* Company total, including all business lines. */}
      <p className="mt-4 font-display text-3xl font-bold text-card-foreground">
        {formatCurrencyBRL(p.faturamento)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Faturamento total da empresa · faltam{" "}
        {formatCurrencyBRL(Math.max(p.metas.piso - p.faturamento, 0))} para o piso ·{" "}
        {fmtDias(p.diasDecorridos)} dias operacionais decorridos
      </p>
      <p className="mt-2 text-xs text-muted-foreground">Inclui serviços, acessórios e venda de televisores.</p>
      {ind?.ok && <div className="mt-2 space-y-1 text-sm">
        <p>Serviços + Acessórios (sem TVs): <strong className="tabular-nums">{formatCurrencyBRL(faturamentoServicosAcessorios(ind.receita_servicos ?? 0, ind.receita_acessorios ?? 0))}</strong></p>
        <p>Venda de Televisores: <strong className="tabular-nums">{formatCurrencyBRL(ind.receita_venda_tv ?? 0)}</strong></p>
      </div>}
      <div className="mt-5">
        {metasQuery.data?.ok && <MetasLinhasBarras dados={metasQuery.data} />}
        {metasQuery.isLoading && <div className="h-32 animate-pulse bg-muted" />}
        {(metasQuery.error || (metasQuery.data && !metasQuery.data.ok)) && <p className="text-sm text-destructive">Não foi possível carregar as metas por linha.</p>}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {/* 3. Próximo marco */}
        <Bloco titulo="Próximo marco" icone={Flag}>
          {p.proximoMarco ? (
            <>
              <p className="font-display text-xl font-bold text-foreground">
                {formatCurrencyBRL(p.proximoMarco.valor)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Faltam {formatCurrencyBRL(p.proximoMarco.falta)}
              </p>
            </>
          ) : (
            <p className="text-sm text-foreground">Todos os marcos do mês foram alcançados.</p>
          )}
        </Bloco>

        {/* 6. Projeção de fechamento */}
        <Bloco titulo="Projeção atual" icone={TrendingUp}>
          <p className="font-display text-xl font-bold text-foreground">
            {formatCurrencyBRL(p.projecao)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Faixa: {FAIXA_LABEL[p.faixa]} · média diária × dias operacionais restantes
          </p>
        </Bloco>
      </div>

      {/* 4. Quanto falta e 5. ritmo necessário por dia */}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {p.niveis.map((n) => (
          <div key={n.chave} className="rounded-lg border border-border bg-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {n.rotulo} — {formatCurrencyBRL(n.alvo)}
            </p>
            <p className="mt-1.5 font-display text-lg font-bold text-foreground">
              {n.falta > 0 ? `Faltam ${formatCurrencyBRL(n.falta)}` : "Alcançado"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {n.falta > 0
                ? `${formatCurrencyBRL(n.ritmoDiario)} por dia operacional`
                : "Nenhum valor pendente"}
            </p>
          </div>
        ))}
      </div>

      {/* Ritmo atual x necessário */}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Bloco titulo="Ritmo atual x necessário" icone={Gauge}>
          <div className="space-y-1 text-sm">
            <p className="text-foreground">
              Média atual:{" "}
              <strong className="font-semibold">{formatCurrencyBRL(p.mediaDiaria)}</strong>/dia
            </p>
            <p className="text-muted-foreground">
              Necessário para {formatCurrencyBRL(p.metas.desafio)}:{" "}
              {formatCurrencyBRL(p.ritmoNecessarioDesafio)}/dia
            </p>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                p.ritmoStatus === "acima"
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : p.ritmoStatus === "no_ritmo"
                    ? "border-border bg-muted text-muted-foreground"
                    : "border-amber-500/30 bg-amber-500/5 text-amber-700",
              )}
            >
              {RITMO_LABEL[p.ritmoStatus]}
            </span>
            <span className="text-xs text-muted-foreground">
              {p.diferencaRitmo >= 0 ? "+" : "−"}
              {formatCurrencyBRL(Math.abs(p.diferencaRitmo))}/dia ·{" "}
              {fmtDias(p.diasRestantes)} dias restantes
            </span>
          </div>
        </Bloco>

        {/* 7. Meta semanal */}
        <Bloco titulo="Meta desta semana" icone={CalendarClock}>
          {p.semana ? (
            <div className="space-y-1 text-sm">
              <p className="text-foreground">
                Realizado:{" "}
                <strong className="font-semibold">{formatCurrencyBRL(p.semana.realizado)}</strong>
              </p>
              <p className="text-muted-foreground">
                Meta necessária: {formatCurrencyBRL(p.semana.meta)}
              </p>
              <p className={cn(p.semana.falta > 0 ? "text-amber-700" : "text-primary")}>
                {p.semana.falta > 0
                  ? `Faltam ${formatCurrencyBRL(p.semana.falta)}`
                  : "Semana dentro da trajetória"}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Sem dados</p>
          )}
        </Bloco>
      </div>

      {/* 8 e 9. Simulador e cenários de ticket (progressive disclosure) */}
      <details className="mt-3 rounded-lg border border-border bg-background p-4">
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Simulador de ticket médio (estimativa)
        </summary>
        <p className="mt-3 text-xs text-muted-foreground">
          Ticket médio atual: {formatCurrencyBRL(p.ticketMedio)} — estimativa de lançamentos
          equivalentes, não uma previsão exata.
        </p>
        <ul className="mt-2 space-y-1 text-sm text-foreground">
          {p.niveis.map((n) => (
            <li key={n.chave}>
              Para {formatCurrencyBRL(n.alvo)}:{" "}
              {n.lancamentos == null
                ? "sem ticket médio no período"
                : n.lancamentos === 0
                  ? "alcançado"
                  : `aproximadamente ${n.lancamentos} lançamentos`}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Cenários de ticket para {formatCurrencyBRL(p.metas.desafio)}
        </p>
        <ul className="mt-2 space-y-1 text-sm text-foreground">
          {p.cenarios.map((c) => (
            <li key={c.ticket}>
              Ticket {formatCurrencyBRL(c.ticket)} → ~{c.lancamentos ?? "—"} lançamentos
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
