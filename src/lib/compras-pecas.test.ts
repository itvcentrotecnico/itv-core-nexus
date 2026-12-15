import { describe, expect, it } from "vitest";
import { totalCompraPeca, validarCompraPeca, type CompraPecaRascunho } from "./compras-pecas";

const HOJE = "2026-12-15";
const ok: CompraPecaRascunho = { data: HOJE, os: "4229", tipoPecaId: "led", quantidade: 1, valorUnitario: 170 };

describe("Compra de peças: OS e tipo de peça são obrigatórios", () => {
  it("aceita a compra com OS, tipo de peça, quantidade e valor", () => {
    expect(validarCompraPeca(ok, HOJE)).toBeNull();
  });
  it("recusa sem OS", () => {
    expect(validarCompraPeca({ ...ok, os: "   " }, HOJE)).toBe("Informe o número da OS.");
  });
  it("recusa sem tipo de peça", () => {
    expect(validarCompraPeca({ ...ok, tipoPecaId: "" }, HOJE)).toBe("Selecione o tipo de peça.");
  });
  it("recusa valor zerado, quantidade zerada e data futura", () => {
    expect(validarCompraPeca({ ...ok, valorUnitario: 0 }, HOJE)).toBe("Informe o valor pago pela peça.");
    expect(validarCompraPeca({ ...ok, valorUnitario: null }, HOJE)).toBe("Informe o valor pago pela peça.");
    expect(validarCompraPeca({ ...ok, quantidade: 0 }, HOJE)).toBe("A quantidade deve ser maior que zero.");
    expect(validarCompraPeca({ ...ok, data: "2026-12-16" }, HOJE)).toBe("A data da compra não pode ser futura.");
  });
});

describe("Compra de peças: custo gerado", () => {
  it("o custo é quantidade × valor de cada peça", () => {
    expect(totalCompraPeca(1, 170)).toBe(170);
    expect(totalCompraPeca(3, 33.33)).toBe(99.99);
    expect(totalCompraPeca(2, 0.15)).toBe(0.3);
  });
  it("sem quantidade ou valor não há custo", () => {
    expect(totalCompraPeca(null, 170)).toBe(0);
    expect(totalCompraPeca(2, null)).toBe(0);
  });
});
