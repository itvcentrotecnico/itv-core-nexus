import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpCircle,
  BarChart3,
  CheckCircle2,
  HandCoins,
  Home,
  Plus,
  Repeat2,
  Settings,
  TrendingDown,
  WalletCards,
  Zap,
} from "lucide-react";

import { useAccess } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { todayManausISO } from "@/lib/format";
import { contaPagarAberta } from "@/lib/financeiro-ui";
import type { FiltroPagar } from "@/lib/financeiro-ui";
import { monthFromDateISO } from "@/lib/financeiro";
import type { StatusConferencia } from "@/lib/financeiro-conferencia";
import { cn } from "@/lib/utils";
import { CategoriasTab } from "@/components/financeiro/categorias-tab";
import { DreTab } from "@/components/financeiro/dre-tab";
import { TributosTab } from "@/components/financeiro/tributos-tab";
import { ConferenciaTab, type ConferenciaAtalho } from "@/components/financeiro/conferencia-tab";
import { ContasBancariasTab } from "@/components/financeiro/contas-bancarias-tab";
import { DespesaRapidaDialog } from "@/components/financeiro/despesa-rapida";
import { HojeTab, useFinanceiroTarefas } from "@/components/financeiro/hoje-tab";
import { ContasReceberTab } from "@/components/financeiro/lancamentos-tab";
import { FluxoTab, VisaoGeralTab } from "@/components/financeiro/relatorios-tab";
import { ContaReceberForm } from "@/components/financeiro/forms";
import { ContaFixaForm, FixasTab } from "@/components/financeiro/fixas-tab";
import { VariaveisTab } from "@/components/financeiro/variaveis-tab";
import { AdiantamentoFinanceiroDialog, CustoPessoalTab } from "@/components/folha/gerencial";
import { ComissaoPagaFinanceiroDialog } from "@/components/folha/comissao-paga-dialog";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({
    meta: [
      { title: "Financeiro — Despesas e Recebimentos | ITV" },
      { name: "description", content: "Tarefas de hoje, conferência, despesas fixas e variáveis, contas a receber e relatórios da ITV." },
      { property: "og:title", content: "Financeiro — Despesas e Recebimentos | ITV" },
      { property: "og:description", content: "Tarefas de hoje, conferência, despesas fixas e variáveis, contas a receber e relatórios da ITV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FinanceiroPage,
});

type Section = "hoje" | "conferir" | "fixas" | "variaveis" | "receber" | "relatorios" | "configuracoes";
type ReportTab = "visao" | "dre" | "fluxo" | "tributos" | "pessoal";
type ConfigTab = "contas" | "categorias";

const SECTIONS: { key: Exclude<Section, "configuracoes">; label: string; mobileLabel: string; icon: typeof Home }[] = [
  { key: "hoje", label: "Hoje", mobileLabel: "Hoje", icon: Home },
  { key: "conferir", label: "Conferir", mobileLabel: "Conferir", icon: CheckCircle2 },
  { key: "fixas", label: "Despesas Fixas", mobileLabel: "Fixas", icon: Repeat2 },
  { key: "variaveis", label: "Despesas Variáveis", mobileLabel: "Variáveis", icon: TrendingDown },
  { key: "receber", label: "A Receber", mobileLabel: "Receber", icon: WalletCards },
  { key: "relatorios", label: "Relatórios", mobileLabel: "Relatórios", icon: BarChart3 },
];

function FinanceiroPage() {
  const { can } = useAccess();
  const hoje = todayManausISO();
  const mesAtual = monthFromDateISO(hoje);
  const [section, setSection] = useState<Section>("hoje");
  const [reportTab, setReportTab] = useState<ReportTab>("visao");
  const [configTab, setConfigTab] = useState<ConfigTab>("contas");
  const [mesFixas, setMesFixas] = useState(mesAtual);
  const [mesVariaveis, setMesVariaveis] = useState(mesAtual);
  const [despesaRapidaOpen, setDespesaRapidaOpen] = useState(false);
  const [novaContaReceberOpen, setNovaContaReceberOpen] = useState(false);
  const [novaContaFixaOpen, setNovaContaFixaOpen] = useState(false);
  const [adiantamentoOpen, setAdiantamentoOpen] = useState(false);
  const [comissaoPagaOpen, setComissaoPagaOpen] = useState(false);
  const [conferenciaAtalho, setConferenciaAtalho] = useState<ConferenciaAtalho>({ contaId: null, status: "pendente", periodo: "padrao" });
  const [fixasFiltro, setFixasFiltro] = useState<FiltroPagar>("todas");
  const [variaveisFiltro, setVariaveisFiltro] = useState<FiltroPagar>("todas");
  const { conferencias, pagar } = useFinanceiroTarefas();

  const pendentesConferencia = (conferencias.data ?? []).filter((item) => item.status === "pendente").length;
  const urgentes = (natureza: "fixa" | "variavel") => (pagar.data ?? []).filter((conta) => conta.natureza === natureza && contaPagarAberta(conta) && conta.vencimento <= hoje).length;
  const badges: Partial<Record<Section, number>> = { conferir: pendentesConferencia, fixas: urgentes("fixa"), variaveis: urgentes("variavel") };

  const abrirConferencia = (contaId: string | null, status: StatusConferencia) => {
    setConferenciaAtalho({ contaId, status, periodo: "padrao" });
    setSection("conferir");
  };
  const abrirDespesas = (natureza: "fixa" | "variavel", filtro: FiltroPagar) => {
    if (natureza === "fixa") { setFixasFiltro(filtro); setSection("fixas"); }
    else { setVariaveisFiltro(filtro); setSection("variaveis"); }
  };
  const abrirLancamento = (tipo: "despesa" | "receber" | "fixa" | "adiantamento" | "comissao") => {
    if (tipo === "despesa") setDespesaRapidaOpen(true);
    if (tipo === "receber") setNovaContaReceberOpen(true);
    if (tipo === "fixa") setNovaContaFixaOpen(true);
    if (tipo === "adiantamento") setAdiantamentoOpen(true);
    if (tipo === "comissao") setComissaoPagaOpen(true);
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-bold text-foreground">Financeiro</h1>
          <p className="mt-1 truncate text-sm text-muted-foreground">O que precisa da sua atenção hoje.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {can("financeiro", "criar") && <LaunchMenu onSelect={abrirLancamento} className="hidden sm:inline-flex" />}
          <Button variant="outline" size="icon" className="size-10" aria-label="Configurações do Financeiro" onClick={() => setSection("configuracoes")}><Settings className="size-5" /></Button>
        </div>
      </header>

      {can("financeiro", "editar") && can("financeiro", "estornar") && can("financeiro", "excluir") && (
        <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
          <strong>Autorização para corrigir:</strong> o Financeiro pode editar valores incorretos, estornar pagamentos e excluir lançamentos duplicados sem pagamento. Informe o motivo quando solicitado; o histórico das ações fica preservado.
          {can("caixa", "reabrir") && " Também pode reabrir o Caixa com justificativa para corrigir seus lançamentos. Se necessário, desfaça a conferência antes da correção."}
        </p>
      )}

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1" role="tablist" aria-label="Seções do Financeiro">
        {SECTIONS.map((item) => {
          const badge = badges[item.key] ?? 0;
          return (
            <button key={item.key} type="button" role="tab" aria-selected={section === item.key} onClick={() => setSection(item.key)} className={cn("relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[9px] font-semibold transition-colors sm:min-h-12 sm:min-w-[148px] sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs lg:text-sm", section === item.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
              <item.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 whitespace-normal text-center leading-tight sm:text-left"><span className="sm:hidden">{item.mobileLabel}</span><span className="hidden sm:inline">{item.label}</span></span>
              {badge > 0 && <span className={cn("absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full px-1 py-0.5 text-[10px] font-bold tabular-nums sm:static sm:ml-0.5", section === item.key ? "bg-primary-foreground text-primary" : "bg-destructive text-destructive-foreground")}>{badge}</span>}
            </button>
          );
        })}
      </nav>

      {section === "hoje" && <HojeTab onConferir={abrirConferencia} onPagar={abrirDespesas} onLancarDespesa={() => setDespesaRapidaOpen(true)} />}
      {section === "conferir" && <ConferenciaTab podeEditar={can("financeiro", "editar")} atalho={conferenciaAtalho} />}
      {section === "fixas" && <FixasTab can={can} onNova={() => setNovaContaFixaOpen(true)} filtroInicial={fixasFiltro} mes={mesFixas} onMesChange={setMesFixas} />}
      {section === "variaveis" && <VariaveisTab can={can} onRapida={() => setDespesaRapidaOpen(true)} filtroInicial={variaveisFiltro} mes={mesVariaveis} onMesChange={setMesVariaveis} />}
      {section === "receber" && <ContasReceberTab can={can} onNova={() => setNovaContaReceberOpen(true)} />}
      {section === "relatorios" && (
        <div className="space-y-4">
          <SubTabs value={reportTab} onChange={setReportTab} items={[{ key: "visao", label: "Visão Geral" }, { key: "dre", label: "DRE" }, { key: "fluxo", label: "Fluxo de Caixa" }, { key: "tributos", label: "Tributos" }, { key: "pessoal", label: "Custo de pessoal" }]} label="Relatórios financeiros" />
          {reportTab === "visao" && <VisaoGeralTab />}
          {reportTab === "dre" && <DreTab />}
          {reportTab === "fluxo" && <FluxoTab />}
          {reportTab === "tributos" && <TributosTab />}
          {reportTab === "pessoal" && can("folha", "visualizar") && <CustoPessoalTab />}
        </div>
      )}
      {section === "configuracoes" && (
        <div className="space-y-4">
          <div><h2 className="font-display text-lg font-bold">Configurações</h2><p className="text-sm text-muted-foreground">Contas, vínculos e categorias usadas nos lançamentos.</p></div>
          <SubTabs value={configTab} onChange={setConfigTab} items={[{ key: "contas", label: "Contas Bancárias" }, { key: "categorias", label: "Categorias" }]} label="Configurações financeiras" />
          {configTab === "contas" ? <ContasBancariasTab podeEditar={can("financeiro", "editar")} /> : <CategoriasTab podeConfigurar={can("financeiro", "configurar")} />}
        </div>
      )}

      {can("financeiro", "criar") && <LaunchMenu onSelect={abrirLancamento} floating className="sm:hidden" />}
      {adiantamentoOpen && <AdiantamentoFinanceiroDialog onClose={() => setAdiantamentoOpen(false)} />}
      {comissaoPagaOpen && <ComissaoPagaFinanceiroDialog onClose={() => setComissaoPagaOpen(false)} />}
      <DespesaRapidaDialog open={despesaRapidaOpen} onClose={() => setDespesaRapidaOpen(false)} />
      <ContaReceberForm open={novaContaReceberOpen} onClose={() => setNovaContaReceberOpen(false)} editing={null} />
      <ContaFixaForm open={novaContaFixaOpen} onClose={() => setNovaContaFixaOpen(false)} editing={null} />
    </div>
  );
}

function SubTabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (value: T) => void; items: { key: T; label: string }[]; label: string }) {
  return <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary p-1" role="tablist" aria-label={label}>{items.map((item) => <button key={item.key} type="button" role="tab" aria-selected={value === item.key} onClick={() => onChange(item.key)} className={cn("min-h-10 shrink-0 rounded-md px-3 text-xs font-semibold sm:px-4 sm:text-sm", value === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{item.label}</button>)}</div>;
}

function LaunchMenu({ onSelect, floating = false, className }: { onSelect: (tipo: "despesa" | "receber" | "fixa" | "adiantamento" | "comissao") => void; floating?: boolean; className?: string }) {
  const { can } = useAccess();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button className={cn(floating && "fixed bottom-20 right-4 z-40 h-14 rounded-full px-5 shadow-xl", className)}><Plus className="size-5" /> Lançar</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 p-2">
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("despesa")}><Zap className="size-4 text-primary" /> Despesa variável</DropdownMenuItem>
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("fixa")}><Repeat2 className="size-4 text-primary" /> Despesa fixa (novo modelo)</DropdownMenuItem>
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("receber")}><ArrowUpCircle className="size-4 text-primary" /> Conta a receber</DropdownMenuItem>
        {can("folha", "criar") && can("folha", "pagar") && <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("comissao")}><HandCoins className="size-4 text-primary" /> Comissão paga</DropdownMenuItem>}
        {can("folha", "criar") && <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("adiantamento")}><WalletCards className="size-4 text-primary" /> Adiantamento a colaborador</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
