import { describe, expect, it } from "vitest";
import { FORMAS_DEVOLUCAO, MOTIVOS_ESTORNO, faturamentoLiquido, saldoEstornavel, validarEstorno } from "./estornos";

const ctx = { saldo: 560, hoje: "2026-12-15", dataLancamento: "2026-12-14" };
const base = { valor: 100, motivo: "desistencia_cliente", forma: "pix", observacao: "", data: "2026-12-15" };

describe("Estornos — limite de valor", () => {
  it("saldo é o valor final menos o que já foi estornado", () => {
    expect(saldoEstornavel(600, 40)).toBe(560);
    expect(saldoEstornavel(600, 600)).toBe(0);
  });
  it("aceita estorno parcial e estorno total do saldo", () => {
    expect(validarEstorno(base, ctx)).toBeNull();
    expect(validarEstorno({ ...base, valor: 560 }, ctx)).toBeNull();
  });
  it("recusa valor acima do saldo, zerado ou vazio", () => {
    expect(validarEstorno({ ...base, valor: 560.01 }, ctx)).toMatch(/saldo disponível/);
    expect(validarEstorno({ ...base, valor: 0 }, ctx)).toMatch(/maior que zero/);
    expect(validarEstorno({ ...base, valor: null }, ctx)).toMatch(/maior que zero/);
  });
});

describe("Estornos — campos obrigatórios", () => {
  it("tem os seis motivos e as quatro formas de devolução definidos", () => {
    expect(MOTIVOS_ESTORNO.map((m) => m.label)).toEqual(["Desistência do cliente", "Cobrança em duplicidade", "Erro de lançamento", "Serviço não executado", "Garantia/retorno", "Outro"]);
    expect(FORMAS_DEVOLUCAO.map((f) => f.label)).toEqual(["PIX", "Dinheiro", "Estorno no cartão", "Crédito em loja"]);
  });
  it("exige motivo e forma de devolução", () => {
    expect(validarEstorno({ ...base, motivo: "" }, ctx)).toMatch(/motivo/);
    expect(validarEstorno({ ...base, forma: "" }, ctx)).toMatch(/forma de devolução/);
  });
  it('exige observação apenas no motivo "Outro"', () => {
    expect(validarEstorno({ ...base, motivo: "outro", observacao: " " }, ctx)).toMatch(/observação/);
    expect(validarEstorno({ ...base, motivo: "outro", observacao: "Acordo com o cliente" }, ctx)).toBeNull();
  });
  it("não aceita data futura nem anterior à venda", () => {
    expect(validarEstorno({ ...base, data: "2026-12-16" }, ctx)).toMatch(/futura/);
    expect(validarEstorno({ ...base, data: "2026-12-13" }, ctx)).toMatch(/anterior/);
    expect(validarEstorno({ ...base, data: "2026-12-14" }, ctx)).toBeNull();
  });
});

describe("Faturamento líquido de estornos", () => {
  it("desconta os estornos do faturamento", () => {
    expect(faturamentoLiquido(116768.3, 60)).toBe(116708.3);
    expect(faturamentoLiquido(100, 0)).toBe(100);
  });
});
