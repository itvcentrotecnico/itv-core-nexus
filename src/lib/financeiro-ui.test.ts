import { describe, expect, it } from "vitest";
import type { ContaPagarSaldo } from "@/lib/financeiro";
import {
  addDiasISO,
  contaPagarAberta,
  filtrarContasPagar,
  inicioSemanaISO,
  periodoConferencia,
  somarValores,
} from "@/lib/financeiro-ui";

function conta(vencimento: string, status: ContaPagarSaldo["status"] = "pendente", saldo = 100): ContaPagarSaldo {
  return { id: vencimento + status, vencimento, status, saldo } as ContaPagarSaldo;
}

describe("atalhos do Financeiro", () => {
  it("ontem preserva a data ISO sem deslocar o fuso", () => {
    expect(addDiasISO("2026-12-01", -1)).toBe("2026-11-30");
    expect(periodoConferencia("ontem", "2026-12-05", "2026-12-01")).toEqual({ inicio: "2026-12-04", fim: "2026-12-04" });
  });

  it("a semana começa na segunda e termina hoje", () => {
    expect(inicioSemanaISO("2026-12-06")).toBe("2026-11-30");
    expect(periodoConferencia("semana", "2026-12-05", "2026-12-01")).toEqual({ inicio: "2026-11-30", fim: "2026-12-05" });
  });

  it("o filtro padrão reúne vencidas, hoje e próximos sete dias", () => {
    const contas = [conta("2026-12-01"), conta("2026-12-05"), conta("2026-12-12"), conta("2026-12-13")];
    expect(filtrarContasPagar(contas, "prioridade", "2026-12-05").map((c) => c.vencimento)).toEqual(["2026-12-01", "2026-12-05", "2026-12-12"]);
  });

  it("não inclui contas pagas ou canceladas nos filtros de pagamento", () => {
    expect(contaPagarAberta(conta("2026-12-05", "pago"))).toBe(false);
    expect(filtrarContasPagar([conta("2026-12-05", "cancelado")], "hoje", "2026-12-05")).toHaveLength(0);
    expect(filtrarContasPagar([conta("2026-12-05", "pago")], "todas", "2026-12-05")).toHaveLength(1);
  });

  it("soma valores em centavos sem erro de ponto flutuante", () => {
    expect(somarValores([0.1, 0.2], (n) => n)).toBe(0.3);
  });
});
