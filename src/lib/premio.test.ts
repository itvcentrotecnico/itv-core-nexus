import { describe, expect, it } from "vitest";
import { FAIXAS_PADRAO, valorDaFaixa } from "./premio";

describe("prêmio por desempenho por faixa (Ewerton)", () => {
  it.each([
    [44, 0],
    [45, 2000],
    [55, 2000],
    [56, 2500],
    [65, 2500],
    [66, 3000],
    [76, 3500],
    [120, 3500],
  ])("%i TVs validadas = R$ %i (valor fixo da faixa)", (qtd, valor) => {
    expect(valorDaFaixa(FAIXAS_PADRAO, qtd)).toBe(valor);
  });
});
