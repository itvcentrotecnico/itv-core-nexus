import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { monthFromDateISO, type FinanceiroFluxo, type FinanceiroIndicadores } from "@/lib/financeiro";
import { fimDoMesISO } from "@/lib/financeiro-ui";
import { cn } from "@/lib/utils";
import { rpcFin } from "./shared";
import { FinanceiroEmpty, FinanceiroError, FinanceiroLoading, KpiCard } from "./ui";
import { ReceitasLinhas } from "./receitas-linhas";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));

export function VisaoGeralTab() {
  const [mes, setMes] = useState(monthFromDateISO(todayManausISO()));
  const from = `${mes}-01`;
  const to = fimDoMesISO(mes);
  const indQuery = useQuery({
    queryKey: ["financeiro", "indicadores", from, to],
    queryFn: () => rpcFin<FinanceiroIndicadores>("financeiro_indicadores", { p_from: from, p_to: to }),
  });
  const ind = indQuery.data;

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div><label htmlFor="vg-mes" className={labelClass}>Competência</label><input id="vg-mes" type="month" value={mes} onChange={(e) => setMes(e.target.value)} className={inputClass} /></div>
      </div>
      {indQuery.isLoading && <FinanceiroLoading linhas={2} />}
      {indQuery.error && <FinanceiroError mensagem={(indQuery.error as Error).message} onRetry={() => void indQuery.refetch()} />}
      <ReceitasLinhas from={from} to={to} />
      {ind && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <KpiCard label="Receita Líquida" value={money(ind.receita_liquida)} sub="Caixa no período" />
          <KpiCard label="Margem de Contribuição" value={money(ind.margem_contribuicao)} sub="Receita − Custos − Comissões" tone={ind.margem_contribuicao < 0 ? "bad" : "good"} />
          <KpiCard label="Despesas Operacionais" value={money(ind.despesas_operacionais)} sub="Competência do período" />
          <KpiCard label="Resultado antes da Folha" value={money(ind.resultado_antes_folha)} sub="Margem − Despesas" tone={ind.resultado_antes_folha < 0 ? "bad" : "good"} />
          <KpiCard label="Folha Gerencial" value={money(ind.folha_gerencial)} sub={`Pendente: ${money(ind.folha_pendente)}`} />
          <KpiCard label="Resultado Operacional" value={money(ind.resultado_operacional)} sub="Receita − Custos − Comissões − Despesas − Folha" tone={ind.resultado_operacional < 0 ? "bad" : "good"} />
          <KpiCard label="Margem Operacional" value={`${ind.margem_operacional.toFixed(1)}%`} sub="Resultado ÷ Receita" tone={ind.margem_operacional < 0 ? "bad" : "good"} />
          <KpiCard label="A Pagar (pendente)" value={money(ind.contas_pagar_pendente)} sub={`Vencido: ${money(ind.contas_pagar_vencido)}`} tone={ind.contas_pagar_vencido > 0 ? "bad" : undefined} />
          <KpiCard label="A Receber (pendente)" value={money(ind.contas_receber_pendente)} sub={`Vencido: ${money(ind.contas_receber_vencido)}`} tone={ind.contas_receber_vencido > 0 ? "bad" : undefined} />
          <KpiCard label="Entradas previstas 30d" value={money(ind.entradas_previstas_30d)} />
          <KpiCard label="Saldo Projetado 30d" value={money(ind.saldo_projetado_30d)} sub={`Saídas: ${money(ind.saidas_previstas_30d)}`} tone={ind.saldo_projetado_30d < 0 ? "bad" : "good"} />
        </div>
      )}
      {!indQuery.isLoading && !indQuery.error && !ind && <FinanceiroEmpty titulo="Sem indicadores neste mês" descricao="Escolha outra competência ou tente carregar novamente." acao="Tentar de novo" onAcao={() => void indQuery.refetch()} />}
      <p className="text-xs text-muted-foreground">Receitas e custos por linha; despesas gerais e folha no nível da empresa.</p>
    </div>
  );
}

export function FluxoTab() {
  const [from, setFrom] = useState(todayManausISO());
  const [to, setTo] = useState(() => new Date(Date.parse(`${todayManausISO()}T12:00:00Z`) + 29 * 86_400_000).toISOString().slice(0, 10));
  const fluxoQuery = useQuery({ queryKey: ["financeiro", "fluxo", from, to], queryFn: () => rpcFin<FinanceiroFluxo>("financeiro_fluxo", { p_from: from, p_to: to }) });
  const fluxo = fluxoQuery.data;
  const projecao = useMemo(() => {
    if (!fluxo?.dias?.length) return null;
    let saldo = Number(fluxo.saldo_inicial);
    let primeiroNegativo: { data: string; saldo: number } | null = null;
    const pontos = fluxo.dias.map((d) => {
      saldo += Number(d.entradas) - Number(d.saidas);
      if (!primeiroNegativo && saldo < 0) primeiroNegativo = { data: d.data, saldo };
      return { ...d, saldo };
    });
    const ate = (n: number) => {
      const slice = fluxo.dias.slice(0, n);
      return { entradas: slice.reduce((a, d) => a + Number(d.entradas), 0), saidas: slice.reduce((a, d) => a + Number(d.saidas), 0), saldo: pontos[Math.min(n, pontos.length) - 1]?.saldo ?? saldo };
    };
    return { pontos, primeiroNegativo, d7: ate(7), d15: ate(15), d30: ate(30) };
  }, [fluxo]);

  const controles = <div className="flex flex-wrap gap-3"><div><label htmlFor="fluxo-inicio" className={labelClass}>De</label><input id="fluxo-inicio" type="date" value={from} onChange={e => setFrom(e.target.value)} className={inputClass} /></div><div><label htmlFor="fluxo-fim" className={labelClass}>Até</label><input id="fluxo-fim" type="date" value={to} onChange={e => setTo(e.target.value)} className={inputClass} /></div></div>;
  if (fluxoQuery.isLoading) return <div className="space-y-4">{controles}<FinanceiroLoading linhas={3} /></div>;
  if (fluxoQuery.error) return <div className="space-y-4">{controles}<FinanceiroError mensagem={(fluxoQuery.error as Error).message} onRetry={() => void fluxoQuery.refetch()} /></div>;
  if (!fluxo || !projecao) return <div className="space-y-4">{controles}<FinanceiroEmpty titulo="Sem projeção no período" descricao="Os lançamentos e contas futuras aparecerão aqui." acao="Tentar de novo" onAcao={() => void fluxoQuery.refetch()} /></div>;

  const { pontos, d7, d15, d30 } = projecao;
  const alertaNegativo = pontos.find((ponto) => ponto.saldo < 0) ?? null;
  const W = 600;
  const H = 160;
  const minVal = Math.min(0, ...pontos.map((p) => p.saldo));
  const maxAbs = Math.max(1, ...pontos.map((p) => Math.abs(p.saldo)));
  const range = maxAbs - minVal || 1;
  const yOf = (v: number) => H - ((v - minVal) / range) * H;
  const line = pontos.map((p, i) => `${(i / Math.max(1, pontos.length - 1)) * W},${yOf(p.saldo)}`).join(" ");

  return (
    <div className="space-y-4">
      {controles}
      {alertaNegativo && <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"><strong>Atenção:</strong> projeção negativa em <strong>{formatDateOnlyISO(alertaNegativo.data)}</strong> — saldo de <strong className="text-destructive">{money(alertaNegativo.saldo)}</strong>.</div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Saldo inicial (hoje)" value={money(fluxo.saldo_inicial)} sub="Receita líquida acumulada do Caixa" />
        {[{ l: "7 dias", v: d7 }, { l: "15 dias", v: d15 }, { l: "30 dias", v: d30 }].map(({ l, v }) => <KpiCard key={l} label={`Saldo em ${l}`} value={money(v.saldo)} sub={`+${money(v.entradas)} / −${money(v.saidas)}`} tone={v.saldo < 0 ? "bad" : "good"} />)}
      </div>
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-bold">Saldo projetado — próximos 30 dias</h3>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label="Evolução do saldo projetado">
          <line x1={0} y1={yOf(0)} x2={W} y2={yOf(0)} stroke="var(--destructive)" strokeDasharray="4 3" strokeWidth={1} />
          <polyline points={line} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" />
        </svg>
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>{formatDateOnlyISO(pontos[0]?.data ?? from)}</span><span>{formatDateOnlyISO(pontos[pontos.length - 1]?.data ?? to)}</span></div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[480px] text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="px-4 py-2 font-medium">Data</th><th className="px-4 py-2 text-right font-medium">Entradas</th><th className="px-4 py-2 text-right font-medium">Saídas</th><th className="px-4 py-2 text-right font-medium">Saldo projetado</th></tr></thead>
          <tbody>{pontos.map((p) => <tr key={p.data} className={cn("border-b border-border last:border-0", p.saldo < 0 && "bg-destructive/5")}><td className="px-4 py-1.5">{formatDateOnlyISO(p.data)}</td><td className="px-4 py-1.5 text-right text-primary tabular-nums">{money(p.entradas)}</td><td className="px-4 py-1.5 text-right text-destructive tabular-nums">{money(p.saidas)}</td><td className={cn("px-4 py-1.5 text-right font-semibold tabular-nums", p.saldo < 0 ? "text-destructive" : "text-foreground")}>{money(p.saldo)}</td></tr>)}</tbody>
        </table>
      </div>
      <section className="space-y-2"><h3 className="font-display font-bold">Pagamentos da folha por conta de saída</h3><ul className="divide-y divide-border">{!fluxo.folha_pagamentos?.length && <li className="py-3 text-sm text-muted-foreground">Sem pagamentos de folha no período.</li>}{fluxo.folha_pagamentos?.map(p => <li key={p.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm"><div><p className="font-semibold">{p.colaborador}</p><p className="text-xs text-muted-foreground">{formatDateOnlyISO(p.data)} · {p.conta ?? "Conta não informada"}</p></div><span className="text-right font-bold text-destructive tabular-nums">{money(p.valor)}</span></li>)}</ul></section>
    </div>
  );
}
