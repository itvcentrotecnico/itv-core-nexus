import { describe, expect, it } from "vitest";
import { grupoComissaoPaga } from "./folha-comissao-paga";

describe("equipes autorizadas para comissão paga", () => {
  it("reconhece Gerência pelo cargo", () => {
    expect(grupoComissaoPaga({ cargo_nome: "Gerente", setor_nome: "Administração" })).toBe("gerencia");
  });

  it("reconhece Técnicos pelo laboratório", () => {
    expect(grupoComissaoPaga({ cargo_nome: "Técnico", setor_nome: "Laboratório" })).toBe("tecnicos");
  });

  it("reconhece Motoristas e entregadores", () => {
    expect(grupoComissaoPaga({ cargo_nome: "Motorista / Entregador", setor_nome: "Logística" })).toBe("motoristas");
  });

  it("reconhece Vendedores pelo cargo ou setor", () => {
    expect(grupoComissaoPaga({ cargo_nome: "Especialista de Vendas", setor_nome: "Atendimento / Vendas" })).toBe("vendedores");
  });

  it("não libera o cadastro do próprio Financeiro como beneficiário", () => {
    expect(grupoComissaoPaga({ cargo_nome: "Financeiro", setor_nome: "Financeiro" })).toBeNull();
  });
});
