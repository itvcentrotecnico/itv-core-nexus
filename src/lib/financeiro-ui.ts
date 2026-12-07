import type { ContaPagarSaldo } from "@/lib/financeiro";

export type PeriodoConferencia = "padrao" | "hoje" | "ontem" | "semana" | "mes" | "personalizado";
export type FiltroPagar = "prioridade" | "vencidas" | "hoje" | "7dias" | "30dias" | "todas";

export function alvoCancelamentoConta(conta: { id: string; despesa_id: string | null }): { tipo: "despesa" | "pagar"; id: string } {
  return conta.despesa_id ? { tipo: "despesa", id: conta.despesa_id } : { tipo: "pagar", id: conta.id };
}

export function addDiasISO(iso: string, dias: number): string {
  const data = new Date(`${iso}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

export function fimDoMesISO(mes: string): string {
  const [ano, mesNumero] = mes.split("-").map(Number);
  return new Date(Date.UTC(ano ?? 2026, mesNumero ?? 1, 0)).toISOString().slice(0, 10);
}

export function inicioSemanaISO(hoje: string): string {
  const data = new Date(`${hoje}T12:00:00Z`);
  const dia = data.getUTCDay();
  const desdeSegunda = dia === 0 ? 6 : dia - 1;
  data.setUTCDate(data.getUTCDate() - desdeSegunda);
  return data.toISOString().slice(0, 10);
}

export function periodoConferencia(
  atalho: Exclude<PeriodoConferencia, "personalizado">,
  hoje: string,
  inicioPadrao: string,
): { inicio: string; fim: string } {
  if (atalho === "hoje" || atalho === "ontem") {
    const dia = atalho === "hoje" ? hoje : addDiasISO(hoje, -1);
    return { inicio: dia, fim: dia };
  }
  if (atalho === "semana") return { inicio: inicioSemanaISO(hoje), fim: hoje };
  if (atalho === "mes") return { inicio: hoje.slice(0, 8) + "01", fim: hoje };
  return { inicio: inicioPadrao, fim: hoje };
}

export function diferencaDias(data: string, referencia: string): number {
  return Math.round((Date.parse(`${data}T12:00:00Z`) - Date.parse(`${referencia}T12:00:00Z`)) / 86_400_000);
}

export function contaPagarAberta(conta: ContaPagarSaldo): boolean {
  return (conta.status === "pendente" || conta.status === "parcialmente_pago") && Number(conta.saldo) > 0;
}

export function filtrarContasPagar(
  contas: ContaPagarSaldo[],
  filtro: FiltroPagar,
  hoje: string,
): ContaPagarSaldo[] {
  return contas.filter((conta) => {
    if (filtro === "todas") return true;
    if (!contaPagarAberta(conta)) return false;
    const dias = diferencaDias(conta.vencimento, hoje);
    if (filtro === "vencidas") return dias < 0;
    if (filtro === "hoje") return dias === 0;
    if (filtro === "7dias") return dias >= 0 && dias <= 7;
    if (filtro === "30dias") return dias >= 0 && dias <= 30;
    return dias <= 7;
  });
}

export function agruparPorData<T extends { data?: string; vencimento?: string }>(
  itens: T[],
): [string, T[]][] {
  const grupos = new Map<string, T[]>();
  for (const item of itens) {
    const data = item.data ?? item.vencimento ?? "";
    grupos.set(data, [...(grupos.get(data) ?? []), item]);
  }
  return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function somarValores<T>(itens: T[], valor: (item: T) => number): number {
  return Math.round(itens.reduce((total, item) => total + Number(valor(item) || 0), 0) * 100) / 100;
}
