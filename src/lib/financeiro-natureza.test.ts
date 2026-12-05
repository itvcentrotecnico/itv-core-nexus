import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ContaFixa, ContaPagarSaldo, Despesa } from "./financeiro";
import { pontoEquilibrio, resumoNaturezaMes, totalFixoPrevisto } from "./financeiro-natureza";

const migration = readFileSync("drizzle/migrations/0024_create_fixed_and_variable_expenses.sql", "utf8");
const modelo = (id: string, valor: number, ativa = true): ContaFixa => ({ id, valor_previsto: valor, ativa, inicio: "2026-01-01", fim: null } as ContaFixa);

describe("despesas fixas e variáveis", () => {
  it("soma somente modelos ativos e vigentes no total fixo mensal", () => {
    expect(totalFixoPrevisto([modelo("a", 1200), modelo("b", 350.5), modelo("c", 900, false)], "2026-12-01")).toBe(1550.5);
    expect(totalFixoPrevisto([{ ...modelo("a", 100), inicio: "2027-01-01" }], "2026-12-01")).toBe(0);
  });

  it("calcula ponto de equilíbrio pela margem percentual e não inventa valor sem margem", () => {
    expect(pontoEquilibrio(2000, 4000, 10000)).toBe(5000);
    expect(pontoEquilibrio(2000, 0, 10000)).toBeNull();
    expect(pontoEquilibrio(2000, 1000, 0)).toBeNull();
  });

  it("separa os totais do mês por natureza sem misturar fixas e variáveis", () => {
    const contas = [
      { id: "f", natureza: "fixa", competencia: "2026-12-01", status: "pendente", valor_pago: 100, saldo: 200, vencido: true },
      { id: "v", natureza: "variavel", competencia: "2026-12-01", status: "pendente", valor_pago: 30, saldo: 70, vencido: false },
    ] as ContaPagarSaldo[];
    const despesas = [
      { natureza: "fixa", competencia: "2026-12-01", status: "pendente", valor: 300 },
      { natureza: "variavel", competencia: "2026-12-01", status: "pendente", valor: 100 },
    ] as Despesa[];
    expect(resumoNaturezaMes(contas, despesas, "fixa", "2026-12-01")).toEqual({ total: 300, pago: 100, aPagar: 200, vencidas: 1 });
    expect(resumoNaturezaMes(contas, despesas, "variavel", "2026-12-01")).toEqual({ total: 100, pago: 30, aPagar: 70, vencidas: 0 });
  });

  it("protege geração contra duplicidade e exige auditoria na reclassificação", () => {
    expect(migration).toContain("contas_pagar_conta_fixa_competencia_uidx");
    expect(migration).toContain("pg_advisory_xact_lock");
    expect(migration).toContain("MOTIVO_OBRIGATORIO");
    expect(migration).toContain("'natureza_reclassificar'");
  });

  it("nega leitura dos modelos sem permissão do Financeiro", () => {
    expect(migration).toMatch(/contas_fixas[^;]*ENABLE ROW LEVEL SECURITY/i);
    expect(migration).toMatch(/Financeiro visualiza contas fixas[\s\S]*has_permission\(\(SELECT auth.uid\(\)\), 'financeiro', 'visualizar'\)/i);
    expect(migration).not.toContain("GRANT SELECT ON public.contas_fixas TO anon");
  });
});
