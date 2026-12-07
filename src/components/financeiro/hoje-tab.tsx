import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  LockKeyhole,
  ReceiptText,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { monthFromDateISO, type ContaPagarSaldo, type Despesa } from "@/lib/financeiro";
import {
  CONFERENCIA_INICIO_PADRAO,
  type ConferenciaIndicadores,
  type ConferenciaItem,
  type ContaBancaria,
  type EspecieDia,
  type StatusConferencia,
} from "@/lib/financeiro-conferencia";
import { addDiasISO, contaPagarAberta, diferencaDias, fimDoMesISO, somarValores } from "@/lib/financeiro-ui";
import { cn } from "@/lib/utils";
import { resumoNaturezaMes, totalFixoPrevisto } from "@/lib/financeiro-natureza";
import type { ContaFixa } from "@/lib/financeiro";
import { rpcFinRaw } from "./shared";
import { FinanceiroEmpty, FinanceiroError, FinanceiroLoading } from "./ui";
import { useContasBancarias } from "./conferencia-tab";
import { BoletosCompensacaoCard } from "./boletos-compensacao-card";
import { FolhaDoMesCard } from "@/components/folha/gerencial";

const money = (n: number | null | undefined) => formatCurrencyBRL(Number(n ?? 0));

export function useContasPagar() {
  return useQuery({
    queryKey: ["financeiro", "contas-pagar"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contas_pagar_saldos")
        .select("*")
        .order("vencimento", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ContaPagarSaldo[];
    },
  });
}

export function useConferenciasPadrao() {
  const hoje = todayManausISO();
  return useQuery({
    queryKey: ["financeiro", "conferencia", CONFERENCIA_INICIO_PADRAO, hoje],
    queryFn: () => rpcFinRaw<ConferenciaItem[]>("fin_conferencias_listar", {
      p_inicio: CONFERENCIA_INICIO_PADRAO,
      p_fim: hoje,
      p_conta: null,
      p_status: null,
    }),
  });
}

export function useFinanceiroTarefas() {
  const conferencias = useConferenciasPadrao();
  const pagar = useContasPagar();
  return { conferencias, pagar };
}

interface HojeTabProps {
  onConferir: (contaId: string | null, status: StatusConferencia) => void;
  onPagar: (natureza: "fixa" | "variavel", filtro: "vencidas" | "hoje" | "7dias") => void;
  onLancarDespesa: () => void;
}

export function HojeTab({ onConferir, onPagar, onLancarDespesa }: HojeTabProps) {
  const hoje = todayManausISO();
  const ontem = addDiasISO(hoje, -1);
  const mes = monthFromDateISO(hoje);
  const { conferencias, pagar } = useFinanceiroTarefas();
  const contas = useContasBancarias();
  const fechamentoOntem = useQuery({
    queryKey: ["financeiro", "conferencia-especie", ontem, ontem],
    queryFn: () => rpcFinRaw<EspecieDia[]>("fin_conferencia_especie", { p_inicio: ontem, p_fim: ontem }),
  });
  const modelosFixos = useQuery({
    queryKey: ["financeiro", "contas-fixas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contas_fixas").select("id, valor_previsto, ativa, inicio, fim");
      if (error) throw error;
      return (data ?? []) as ContaFixa[];
    },
  });
  const indicadoresMes = useQuery({
    queryKey: ["financeiro", "conferencia-ind", `${mes}-01`, hoje],
    queryFn: () => rpcFinRaw<ConferenciaIndicadores>("fin_conferencia_indicadores", { p_inicio: `${mes}-01`, p_fim: hoje }),
  });
  const despesasMes = useQuery({
    queryKey: ["financeiro", "despesas-resumo", mes],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("despesas")
        .select("id, valor, status, natureza, competencia")
        .gte("competencia", `${mes}-01`)
        .lte("competencia", fimDoMesISO(mes));
      if (error) throw error;
      return (data ?? []) as Pick<Despesa, "id" | "valor" | "status" | "natureza" | "competencia">[];
    },
  });

  const itens = conferencias.data ?? [];
  const pendentes = itens.filter((item) => item.status === "pendente");
  const divergentes = itens.filter((item) => item.status === "divergente");
  const abertas = (pagar.data ?? []).filter(contaPagarAberta);
  const vencidas = abertas.filter((conta) => diferencaDias(conta.vencimento, hoje) < 0);
  const hojePagar = abertas.filter((conta) => conta.vencimento === hoje);
  const proximos7 = abertas.filter((conta) => {
    const dias = diferencaDias(conta.vencimento, hoje);
    return dias >= 0 && dias <= 7;
  });
  const aPagarMes = abertas.filter((conta) => monthFromDateISO(conta.vencimento) === mes);
  const ontemFechado = fechamentoOntem.data?.some((dia) => dia.status === "fechado") ?? false;
  const despesasTotal = somarValores((despesasMes.data ?? []).filter((d) => d.status !== "cancelada"), (d) => Number(d.valor));
  const fixasMes = resumoNaturezaMes(pagar.data ?? [], (despesasMes.data ?? []) as Despesa[], "fixa", `${mes}-01`);
  const variaveisMes = resumoNaturezaMes(pagar.data ?? [], (despesasMes.data ?? []) as Despesa[], "variavel", `${mes}-01`);
  const fixasPrevisto = totalFixoPrevisto(modelosFixos.data ?? [], `${mes}-01`);
  const loading = conferencias.isLoading || pagar.isLoading || fechamentoOntem.isLoading;
  const erro = conferencias.error ?? pagar.error ?? fechamentoOntem.error;

  const porConta = useMemo(() => {
    return (contas.data ?? []).map((conta) => {
      const linhas = pendentes.filter((item) => item.conta_id === conta.id);
      return { conta, quantidade: linhas.length, valor: somarValores(linhas, (item) => Number(item.liquido_previsto)) };
    }).filter((linha) => linha.conta.ativo);
  }, [contas.data, pendentes]);
  const semVinculo = pendentes.filter((item) => !item.conta_id);

  if (loading) return <FinanceiroLoading linhas={5} />;
  if (erro) {
    return <FinanceiroError mensagem={(erro as Error).message} onRetry={() => {
      void conferencias.refetch();
      void pagar.refetch();
      void fechamentoOntem.refetch();
    }} />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-bold">O que precisa da sua atenção</h2>
        <p className="text-sm text-muted-foreground">Comece pelos cartões com pendências. Os demais já estão em dia.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <BoletosCompensacaoCard />
        <FolhaDoMesCard />
        <TaskCard
          icon={<ClipboardCheck className="size-5" />}
          titulo="Recebimentos para conferir"
          quantidade={pendentes.length}
          valor={somarValores(pendentes, (item) => Number(item.liquido_previsto))}
          vazio="Nenhum recebimento pendente"
          acao="Conferir agora"
          onClick={() => onConferir(null, "pendente")}
        >
          <div className="mt-3 space-y-1.5 border-t border-border pt-3">
            {porConta.map(({ conta, quantidade, valor }) => (
              <button key={conta.id} type="button" onClick={(event) => { event.stopPropagation(); onConferir(conta.id, "pendente"); }} className="flex min-h-8 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-xs hover:bg-secondary">
                <span className="truncate">{conta.nome}</span>
                <span className="shrink-0 text-right font-semibold tabular-nums">{quantidade} · {money(valor)}</span>
              </button>
            ))}
            {semVinculo.length > 0 && (
              <button type="button" onClick={(event) => { event.stopPropagation(); onConferir("sem-vinculo", "pendente"); }} className="flex min-h-8 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-xs hover:bg-secondary">
                <span>Sem vínculo</span><span className="font-semibold tabular-nums">{semVinculo.length} · {money(somarValores(semVinculo, (i) => Number(i.liquido_previsto)))}</span>
              </button>
            )}
          </div>
        </TaskCard>

        <TaskCard
          icon={<AlertTriangle className="size-5" />}
          titulo="Divergências abertas"
          quantidade={divergentes.length}
          valor={somarValores(divergentes, (item) => Number(item.liquido_previsto))}
          vazio="Nenhuma divergência aberta"
          acao="Revisar divergências"
          onClick={() => onConferir(null, "divergente")}
          destaque={divergentes.length > 0 ? "bad" : undefined}
        />
        <TaskCard
          icon={<CalendarClock className="size-5" />}
          titulo="Contas vencidas"
          quantidade={vencidas.length}
          valor={somarValores(vencidas, (conta) => Number(conta.saldo))}
          vazio="Nenhuma conta vencida"
          acao="Ver vencidas"
          onClick={() => onPagar("fixa", "vencidas")}
          acoes={[{ label: "Fixas", onClick: () => onPagar("fixa", "vencidas") }, { label: "Variáveis", onClick: () => onPagar("variavel", "vencidas") }]}
          destaque={vencidas.length > 0 ? "bad" : undefined}
        />
        <TaskCard
          icon={<CircleDollarSign className="size-5" />}
          titulo="Vencem hoje"
          quantidade={hojePagar.length}
          valor={somarValores(hojePagar, (conta) => Number(conta.saldo))}
          vazio="Nenhuma conta vence hoje"
          acao="Ver contas de hoje"
          onClick={() => onPagar("fixa", "hoje")}
          acoes={[{ label: "Fixas", onClick: () => onPagar("fixa", "hoje") }, { label: "Variáveis", onClick: () => onPagar("variavel", "hoje") }]}
        />
        <TaskCard
          icon={<ReceiptText className="size-5" />}
          titulo="Próximos 7 dias a pagar"
          quantidade={proximos7.length}
          valor={somarValores(proximos7, (conta) => Number(conta.saldo))}
          vazio="Nenhuma conta nos próximos 7 dias"
          acao="Ver próximos 7 dias"
          onClick={() => onPagar("fixa", "7dias")}
          acoes={[{ label: "Fixas", onClick: () => onPagar("fixa", "7dias") }, { label: "Variáveis", onClick: () => onPagar("variavel", "7dias") }]}
        />
        <section className={cn("rounded-xl border bg-card p-4", ontemFechado ? "border-primary/30" : "border-warning/40 bg-warning/5")}>
          <div className="flex items-start gap-3">
            <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", ontemFechado ? "bg-primary/10 text-primary" : "bg-warning/10 text-warning-foreground")}>
              <LockKeyhole className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold">Caixa de ontem fechado?</h3>
              <p className={cn("mt-1 text-lg font-bold", ontemFechado ? "text-primary" : "text-warning-foreground")}>{ontemFechado ? "Sim, em dia" : "Não"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{formatDateOnlyISO(ontem)} · {ontemFechado ? "Fechamento registrado." : "Sem fechamento ativo."}</p>
            </div>
          </div>
          {!ontemFechado && <p className="mt-3 rounded-md bg-warning/10 p-3 text-xs text-warning-foreground">A trava dos lançamentos conferidos depende do fechamento do dia no Caixa Diário.</p>}
        </section>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4"><div className="flex items-center justify-between"><h3 className="font-display font-bold">Fixas do mês</h3><span className="rounded-full bg-secondary px-2 py-1 text-[11px] font-semibold">{fixasMes.vencidas} vencida(s)</span></div><p className="mt-1 text-xs text-muted-foreground">Previsto: <strong className="text-foreground">{money(fixasPrevisto)}</strong></p><div className="mt-3 grid grid-cols-2 gap-2"><ResumoLinha titulo="Pago" valor={money(fixasMes.pago)} /><ResumoLinha titulo="A pagar" valor={money(fixasMes.aPagar)} /></div></section>
        <section className="rounded-xl border border-border bg-card p-4"><div className="flex items-center justify-between"><h3 className="font-display font-bold">Variáveis do mês</h3><span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">Livres</span></div><p className="mt-1 text-xs text-muted-foreground">Lançado: <strong className="text-foreground">{money(variaveisMes.total)}</strong></p><div className="mt-3 grid grid-cols-2 gap-2"><ResumoLinha titulo="Pago" valor={money(variaveisMes.pago)} /><ResumoLinha titulo="A prazo" valor={money(variaveisMes.aPagar)} /></div></section>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><h3 className="font-display font-bold">Resumo de {new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(new Date(`${hoje}T12:00:00Z`))}</h3><p className="text-xs text-muted-foreground">Uma leitura rápida do mês, sem substituir os relatórios.</p></div>
          <Button variant="outline" size="sm" onClick={onLancarDespesa}>Lançar variável</Button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <ResumoLinha titulo="Recebido conferido × lançado" valor={`${money(indicadoresMes.data?.valor_conferido)} × ${money(indicadoresMes.data?.valor_total)}`} loading={indicadoresMes.isLoading} />
          <ResumoLinha titulo="Despesas do mês" valor={money(despesasTotal)} loading={despesasMes.isLoading} />
          <ResumoLinha titulo="A pagar no mês" valor={money(somarValores(aPagarMes, (conta) => Number(conta.saldo)))} />
        </div>
      </section>

      {pendentes.length === 0 && divergentes.length === 0 && vencidas.length === 0 && hojePagar.length === 0 && (
        <FinanceiroEmpty emDia titulo="Tudo em dia por aqui" descricao="Não há conferências atrasadas, divergências ou contas vencendo hoje." />
      )}
    </div>
  );
}

function TaskCard({
  icon,
  titulo,
  quantidade,
  valor,
  vazio,
  acao,
  onClick,
  destaque,
  children,
  acoes,
}: {
  icon: React.ReactNode;
  titulo: string;
  quantidade: number;
  valor: number;
  vazio: string;
  acao: string;
  onClick: () => void;
  destaque?: "bad" | undefined;
  children?: React.ReactNode;
  acoes?: { label: string; onClick: () => void }[] | undefined;
}) {
  const emDia = quantidade === 0;
  return (
    <section className={cn("rounded-xl border bg-card p-4", emDia ? "border-primary/25" : destaque === "bad" ? "border-destructive/35" : "border-warning/35")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", emDia ? "bg-primary/10 text-primary" : destaque === "bad" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning-foreground")}>{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">{titulo}</h3>
          {emDia ? <p className="mt-2 flex items-center gap-1.5 font-semibold text-primary"><CheckCircle2 className="size-4" /> Em dia</p> : <p className="mt-1 text-2xl font-bold tabular-nums">{quantidade} <span className="text-sm font-medium text-muted-foreground">{quantidade === 1 ? "item" : "itens"}</span></p>}
          <p className={cn("mt-1 text-right font-display font-bold tabular-nums", emDia ? "text-sm text-muted-foreground" : "text-lg")}>{emDia ? vazio : money(valor)}</p>
        </div>
      </div>
      {children}
      {!emDia && (acoes ? <div className="mt-3 grid grid-cols-2 gap-2">{acoes.map((item) => <Button key={item.label} variant="outline" size="sm" onClick={item.onClick}>{item.label}<ArrowRight className="size-4" /></Button>)}</div> : <Button variant="ghost" size="sm" className="mt-3 w-full justify-between" onClick={onClick}>{acao}<ArrowRight className="size-4" /></Button>)}
    </section>
  );
}

function ResumoLinha({ titulo, valor, loading = false }: { titulo: string; valor: string; loading?: boolean }) {
  return <div className="rounded-lg bg-secondary/60 p-3"><p className="text-xs text-muted-foreground">{titulo}</p>{loading ? <div className="mt-2 h-5 animate-pulse rounded bg-primary/10" /> : <p className="mt-1 text-right font-display text-sm font-bold tabular-nums">{valor}</p>}</div>;
}
