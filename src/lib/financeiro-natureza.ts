import type { ContaFixa, ContaPagarSaldo, Despesa } from "./financeiro";

export function totalFixoPrevisto(modelos: ContaFixa[], competencia: string): number {
  const inicio = `${competencia.slice(0, 7)}-01`;
  const fim = new Date(Date.UTC(Number(competencia.slice(0, 4)), Number(competencia.slice(5, 7)), 0)).toISOString().slice(0, 10);
  return Math.round(modelos.filter((m) => m.ativa && m.inicio <= fim && (!m.fim || m.fim >= inicio)).reduce((total, m) => total + Number(m.valor_previsto), 0) * 100) / 100;
}

export function pontoEquilibrio(despesasFixas: number, margemContribuicao: number, receitaLiquida: number): number | null {
  if (receitaLiquida <= 0 || margemContribuicao <= 0) return null;
  return Math.round(despesasFixas / (margemContribuicao / receitaLiquida) * 100) / 100;
}

export function resumoNaturezaMes(contas: ContaPagarSaldo[], despesas: Despesa[], natureza: "fixa" | "variavel", competencia: string) {
  const contasMes = contas.filter((c) => c.natureza === natureza && c.competencia?.slice(0, 7) === competencia.slice(0, 7) && c.status !== "cancelado");
  const despesasMes = despesas.filter((d) => d.natureza === natureza && d.competencia.slice(0, 7) === competencia.slice(0, 7) && d.status !== "cancelada");
  const total = Math.round(despesasMes.reduce((s, d) => s + Number(d.valor), 0) * 100) / 100;
  const pago = Math.round(contasMes.reduce((s, c) => s + Number(c.valor_pago), 0) * 100) / 100;
  const aPagar = Math.round(contasMes.reduce((s, c) => s + Number(c.saldo), 0) * 100) / 100;
  return { total, pago, aPagar, vencidas: contasMes.filter((c) => c.vencido && c.saldo > 0).length };
}
