import { describe, expect, it } from "vitest";
import type { ContaPagarSaldo } from "@/lib/financeiro";
import {
  addDiasISO,
  alvoCancelamentoConta,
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
  it("cancela pela despesa vinculada sem enviar o id da conta à ação de despesa", () => {
    expect(alvoCancelamentoConta({ id: "fac50622-48dc-42e3-a506-fb520ce2b986", despesa_id: "e37a1f94-e3b4-4485-bae0-ccf03e3b908e" })).toEqual({ tipo: "despesa", id: "e37a1f94-e3b4-4485-bae0-ccf03e3b908e" });
  });

  it("mantém cancelamento pela conta quando não há despesa vinculada", () => {
    expect(alvoCancelamentoConta({ id: "conta-avulsa", despesa_id: null })).toEqual({ tipo: "pagar", id: "conta-avulsa" });
  });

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
