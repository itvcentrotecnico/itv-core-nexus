import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  CheckCircle2,
  Home,
  Plus,
  Repeat2,
  ReceiptText,
  Settings,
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
import type { StatusConferencia } from "@/lib/financeiro-conferencia";
import { cn } from "@/lib/utils";
import { CategoriasTab } from "@/components/financeiro/categorias-tab";
import { DreTab } from "@/components/financeiro/dre-tab";
import { TributosTab } from "@/components/financeiro/tributos-tab";
import { ConferenciaTab, type ConferenciaAtalho } from "@/components/financeiro/conferencia-tab";
import { ContasBancariasTab } from "@/components/financeiro/contas-bancarias-tab";
import { DespesaRapidaDialog } from "@/components/financeiro/despesa-rapida";
import { HojeTab, useFinanceiroTarefas } from "@/components/financeiro/hoje-tab";
import { ContasPagarTab } from "@/components/financeiro/pagar-tab";
import { ContasReceberTab, DespesasTab } from "@/components/financeiro/lancamentos-tab";
import { FluxoTab, VisaoGeralTab } from "@/components/financeiro/relatorios-tab";
import { ContaPagarForm, ContaReceberForm } from "@/components/financeiro/forms";
import { ContaFixaForm, FixasTab } from "@/components/financeiro/fixas-tab";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({
    meta: [
      { title: "Financeiro — Tarefas e Conferência | ITV" },
      { name: "description", content: "Tarefas de hoje, conferência por conta, pagamentos e lançamentos financeiros da ITV." },
      { property: "og:title", content: "Financeiro — Tarefas e Conferência | ITV" },
      { property: "og:description", content: "Tarefas de hoje, conferência por conta, pagamentos e lançamentos financeiros da ITV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FinanceiroPage,
});

type Section = "hoje" | "conferir" | "pagar" | "lancamentos" | "relatorios" | "configuracoes";
type ReportTab = "visao" | "dre" | "fluxo" | "tributos";
type LaunchTab = "variaveis" | "fixas" | "receber";
type ConfigTab = "contas" | "categorias";

const SECTIONS: { key: Exclude<Section, "configuracoes">; label: string; mobileLabel: string; icon: typeof Home }[] = [
  { key: "hoje", label: "Hoje", mobileLabel: "Hoje", icon: Home },
  { key: "conferir", label: "Conferir", mobileLabel: "Conferir", icon: CheckCircle2 },
  { key: "pagar", label: "Pagar", mobileLabel: "Pagar", icon: WalletCards },
  { key: "lancamentos", label: "Lançamentos", mobileLabel: "Lançar", icon: ReceiptText },
  { key: "relatorios", label: "Relatórios", mobileLabel: "Relatórios", icon: BarChart3 },
];

function FinanceiroPage() {
  const { can } = useAccess();
  const hoje = todayManausISO();
  const [section, setSection] = useState<Section>("hoje");
  const [reportTab, setReportTab] = useState<ReportTab>("visao");
  const [launchTab, setLaunchTab] = useState<LaunchTab>("variaveis");
  const [configTab, setConfigTab] = useState<ConfigTab>("contas");
  const [despesaRapidaOpen, setDespesaRapidaOpen] = useState(false);
  const [novaContaPagarOpen, setNovaContaPagarOpen] = useState(false);
  const [novaContaReceberOpen, setNovaContaReceberOpen] = useState(false);
  const [novaContaFixaOpen, setNovaContaFixaOpen] = useState(false);
  const [conferenciaAtalho, setConferenciaAtalho] = useState<ConferenciaAtalho>({ contaId: null, status: "pendente", periodo: "padrao" });
  const [pagarFiltro, setPagarFiltro] = useState<FiltroPagar>("prioridade");
  const { conferencias, pagar } = useFinanceiroTarefas();

  const pendentesConferencia = (conferencias.data ?? []).filter((item) => item.status === "pendente").length;
  const contasUrgentes = (pagar.data ?? []).filter((conta) => contaPagarAberta(conta) && conta.vencimento <= hoje).length;
  const badges: Partial<Record<Section, number>> = { conferir: pendentesConferencia, pagar: contasUrgentes };

  const abrirConferencia = (contaId: string | null, status: StatusConferencia) => {
    setConferenciaAtalho({ contaId, status, periodo: "padrao" });
    setSection("conferir");
  };
  const abrirPagar = (filtro: FiltroPagar) => {
    setPagarFiltro(filtro);
    setSection("pagar");
  };
  const abrirLancamento = (tipo: "despesa" | "pagar" | "receber" | "fixa") => {
    if (tipo === "despesa") setDespesaRapidaOpen(true);
    if (tipo === "pagar") setNovaContaPagarOpen(true);
    if (tipo === "receber") setNovaContaReceberOpen(true);
    if (tipo === "fixa") setNovaContaFixaOpen(true);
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

      <nav className="grid grid-cols-5 gap-1 rounded-xl border border-border bg-card p-1" role="tablist" aria-label="Seções do Financeiro">
        {SECTIONS.map((item) => {
          const badge = badges[item.key] ?? 0;
          return (
            <button key={item.key} type="button" role="tab" aria-selected={section === item.key} onClick={() => setSection(item.key)} className={cn("relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[10px] font-semibold transition-colors sm:min-h-12 sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm", section === item.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
              <item.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap"><span className="sm:hidden">{item.mobileLabel}</span><span className="hidden sm:inline">{item.label}</span></span>
              {badge > 0 && <span className={cn("absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full px-1 py-0.5 text-[10px] font-bold tabular-nums sm:static sm:ml-0.5", section === item.key ? "bg-primary-foreground text-primary" : "bg-destructive text-destructive-foreground")}>{badge}</span>}
            </button>
          );
        })}
      </nav>

      {section === "hoje" && <HojeTab onConferir={abrirConferencia} onPagar={abrirPagar} onLancarDespesa={() => setDespesaRapidaOpen(true)} />}
      {section === "conferir" && <ConferenciaTab podeEditar={can("financeiro", "editar")} atalho={conferenciaAtalho} />}
      {section === "pagar" && <ContasPagarTab can={can} filtroInicial={pagarFiltro} onNova={() => setNovaContaPagarOpen(true)} />}
      {section === "lancamentos" && (
        <div className="space-y-4">
          <SubTabs value={launchTab} onChange={setLaunchTab} items={[{ key: "variaveis", label: "Variáveis" }, { key: "fixas", label: "Fixas" }, { key: "receber", label: "Contas a Receber" }]} label="Tipos de lançamento" />
          {launchTab === "variaveis" && <DespesasTab can={can} onRapida={() => setDespesaRapidaOpen(true)} />}
          {launchTab === "fixas" && <FixasTab can={can} onNova={() => setNovaContaFixaOpen(true)} />}
          {launchTab === "receber" && <ContasReceberTab can={can} onNova={() => setNovaContaReceberOpen(true)} />}
        </div>
      )}
      {section === "relatorios" && (
        <div className="space-y-4">
          <SubTabs value={reportTab} onChange={setReportTab} items={[{ key: "visao", label: "Visão Geral" }, { key: "dre", label: "DRE" }, { key: "fluxo", label: "Fluxo de Caixa" }, { key: "tributos", label: "Tributos" }]} label="Relatórios financeiros" />
          {reportTab === "visao" && <VisaoGeralTab />}
          {reportTab === "dre" && <DreTab />}
          {reportTab === "fluxo" && <FluxoTab />}
          {reportTab === "tributos" && <TributosTab />}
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
      <DespesaRapidaDialog open={despesaRapidaOpen} onClose={() => setDespesaRapidaOpen(false)} />
      <ContaPagarForm open={novaContaPagarOpen} onClose={() => setNovaContaPagarOpen(false)} editing={null} />
      <ContaReceberForm open={novaContaReceberOpen} onClose={() => setNovaContaReceberOpen(false)} editing={null} />
      <ContaFixaForm open={novaContaFixaOpen} onClose={() => setNovaContaFixaOpen(false)} editing={null} />
    </div>
  );
}

function SubTabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (value: T) => void; items: { key: T; label: string }[]; label: string }) {
  return <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary p-1" role="tablist" aria-label={label}>{items.map((item) => <button key={item.key} type="button" role="tab" aria-selected={value === item.key} onClick={() => onChange(item.key)} className={cn("min-h-10 shrink-0 rounded-md px-3 text-xs font-semibold sm:px-4 sm:text-sm", value === item.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>{item.label}</button>)}</div>;
}

function LaunchMenu({ onSelect, floating = false, className }: { onSelect: (tipo: "despesa" | "pagar" | "receber" | "fixa") => void; floating?: boolean; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button className={cn(floating && "fixed bottom-20 right-4 z-40 h-14 rounded-full px-5 shadow-xl", className)}><Plus className="size-5" /> Lançar</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56 p-2">
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("despesa")}><Zap className="size-4 text-primary" /> Despesa variável</DropdownMenuItem>
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("fixa")}><Repeat2 className="size-4 text-primary" /> Nova despesa fixa</DropdownMenuItem>
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("pagar")}><ArrowDownCircle className="size-4 text-destructive" /> Conta a pagar</DropdownMenuItem>
        <DropdownMenuItem className="min-h-12" onSelect={() => onSelect("receber")}><ArrowUpCircle className="size-4 text-primary" /> Conta a receber</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
