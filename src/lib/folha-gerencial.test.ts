import { describe, expect, it } from "vitest";
import { podeAbrirFolha, proximaCompetencia } from "./folha-gerencial";

describe("abertura da folha com salários ausentes", () => {
  it("não permite CLT sem salário mesmo com confirmação", () => {
    expect(podeAbrirFolha(1, 0, true)).toBe(false);
  });
  it("exige confirmação explícita de não CLT sem salário", () => {
    expect(podeAbrirFolha(0, 2, false)).toBe(false);
    expect(podeAbrirFolha(0, 2, true)).toBe(true);
  });
  it("permite abrir quando todos têm salário", () => {
    expect(podeAbrirFolha(0, 0, false)).toBe(true);
  });
});

describe("adiantamento na próxima competência", () => {
  it("não calcula competência enquanto a data está vazia", () => {
    expect(proximaCompetencia("")).toBe("");
  });
  it("adiantamento de dezembro/2026 desconta em janeiro/2027", () => {
    expect(proximaCompetencia("2026-12-07")).toBe("2027-01-01");
  });
  it("mês com 31 dias não pula a competência seguinte", () => {
    expect(proximaCompetencia("2026-01-31")).toBe("2026-02-01");
  });
});