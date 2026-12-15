import { describe, expect, it } from "vitest";
import { alertaLinha, faturamentoServicosAcessorios, ratearPagamentos, ratearTaxa } from "./linhas-negocio";

describe("Faturamento de Serviços + Acessórios", () => {
  it("soma apenas serviços e acessórios, sem a receita de televisores", () => {
    expect(faturamentoServicosAcessorios(470, 70)).toBe(540);
  });
  it("preserva os centavos do subtotal", () => {
    expect(faturamentoServicosAcessorios(0.1, 0.2)).toBe(0.3);
  });
  it("mostra zero quando não há receitas", () => {
    expect(faturamentoServicosAcessorios(0, 0)).toBe(0);
  });
});

describe("Venda combinada — linhas e centavos", () => {
  it("separa Serviço 470 e Controle 70 com pagamento único 540", () => {
    expect(ratearPagamentos([470,70],[540])).toEqual([[470],[70]]);
  });
  it("fecha cada item e cada forma com dois pagamentos", () => {
    const matriz = ratearPagamentos([470,70],[200,340]);
    expect(matriz).toEqual([[174.07,295.93],[25.93,44.07]]);
    expect(matriz.map(l => Math.round(l.reduce((a,b) => a+b,0)*100))).toEqual([47000,7000]);
    expect([0,1].map(j => Math.round(matriz.reduce((a,l) => a+(l[j] ?? 0),0)*100))).toEqual([20000,34000]);
  });
  it("preserva centavos com itens e pagamentos muito pequenos", () => {
    expect(ratearPagamentos([0.01,0.01,0.01],[0.01,0.02])).toEqual([[0.01,0],[0,0.01],[0,0.01]]);
  });
  it("não aceita pagamento diferente do total dos itens", () => {
    expect(ratearPagamentos([470,70],[539.99])).toEqual([]);
  });
  it("preserva totais em vendas com muitos itens e centavos", () => {
    for (let n = 2; n <= 30; n++) {
      const valores = Array.from({length:n},(_,i) => (i+1)/100);
      const centavos = valores.reduce((s,v) => s+Math.round(v*100),0);
      const pagamentos = [1/100,(centavos-1)/100];
      const matriz = ratearPagamentos(valores,pagamentos);
      expect(matriz.map(l => Math.round(l.reduce((s,v) => s+v,0)*100))).toEqual(valores.map(v => Math.round(v*100)));
      expect([0,1].map(j => Math.round(matriz.reduce((s,l) => s+(l[j] ?? 0),0)*100))).toEqual([1,centavos-1]);
    }
  });
  it("mantém a taxa de 2,99% do total sem perder centavos", () => {
    expect(ratearTaxa([470,70],2.99)).toEqual([14.06,2.09]);
    expect(Math.round(ratearTaxa([470,70],2.99).reduce((a,b) => a+b,0)*100)).toBe(1615);
  });
  it("avisa Controle, Suporte, Antena e Cabo em Serviços", () => {
    for (const texto of ["reparo e controle","suporte","antena","cabo"]) expect(alertaLinha("servicos",texto)).not.toBeNull();
  });
  it("avisa Kit, Placa e Tela em Acessórios", () => {
    for (const texto of ["kit","placa","tela"]) expect(alertaLinha("acessorios",texto)).not.toBeNull();
  });
  it("aceita Controle em Acessórios e Reparo em Serviços", () => {
    expect(alertaLinha("acessorios","Controle")).toBeNull();
    expect(alertaLinha("servicos","Reparo")).toBeNull();
  });
});