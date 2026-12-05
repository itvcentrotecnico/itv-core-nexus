import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LancamentosConferencia } from "@/components/caixa/lancamentos-conferencia";
import type { CaixaLancamento } from "@/lib/caixa";
import type { ConferenciaItem } from "@/lib/financeiro-conferencia";
import {
  descricaoMetodo,
  erroValidacaoConferencia,
  modeloDoCaixa,
  modelosDoFinanceiro,
  type CaixaConferenciaStatus,
} from "./conferencia-lancamentos";

function lancamentoFake(): CaixaLancamento {
  return {
    id: "lanc-1", data_lancamento: "2026-12-05", os: "3170", cliente: "TV CAIO",
    tipo_receita_id: "tipo-1", descricao: "CONCERTO", tecnico_id: null, responsavel_id: "resp-1",
    valor_bruto: 150, desconto: 0, valor_final: 150, taxas_total: 0, receita_liquida: 150,
    status: "ativo", observacao: null, alerta_duplicidade: false, cancelado_em: null,
    motivo_cancelamento: null, created_at: "2026-12-05T12:00:00Z",
    pagamentos: [{ id: "pag-1", lancamento_id: "lanc-1", forma_pagamento_id: "forma-1", valor: 150, parcelas: 1, taxa_percentual: 0, taxa_valor: 0, forma: { nome: "Dinheiro", eh_dinheiro: true } }],
  };
}

function itemFinanceiroFake(pagamentoId: string, status: ConferenciaItem["status"], bruto = 100): ConferenciaItem {
  return {
    pagamento_id: pagamentoId, lancamento_id: "lanc-1", data: "2026-12-05", os: "3170", cliente: "TV CAIO",
    forma: "Dinheiro", adquirente: null, parcelas: 1, bruto, taxa_prevista: 0, taxa_percentual: 0,
    liquido_previsto: bruto, data_prevista_credito: "2026-12-05", conta_id: "conta-especie", conta: "Dinheiro em espécie",
    status, valor_liquido_real: status === "conferido" ? bruto : null, data_credito: status === "conferido" ? "2026-12-05" : null,
    motivo: status === "divergente" ? "Valor diferente" : null, diferenca: null, conferido_em: status === "pendente" ? null : "2026-12-05T13:00:00Z",
    conferido_por: null, itens_conferidos: status === "conferido" ? ["os", "valor", "metodo"] : null,
    itens_divergentes: status === "divergente" ? ["valor"] : null, eh_dinheiro: true, dia_fechado: false,
  };
}

describe("conferência unificada Caixa + Financeiro", () => {
  it("mostra no Financeiro o mesmo lançamento confirmado pelo Caixa", () => {
    const statusCaixa: CaixaConferenciaStatus = {
      lancamento_id: "lanc-1", status: "conferido", itens_divergentes: null,
      motivo: null, conferido_em: "2026-12-05T13:00:00Z",
    };
    const caixa = modeloDoCaixa(lancamentoFake(), statusCaixa);
    const financeiro = modelosDoFinanceiro([itemFinanceiroFake("pag-1", "conferido", 150)])[0];
    expect(caixa.status).toBe("conferido");
    expect(financeiro?.status).toBe("conferido");
    expect(financeiro?.itensConferidos).toEqual(["os", "valor", "metodo"]);
    expect(caixa.pagamentoIds).toEqual(financeiro?.pagamentoIds);
  });

  it("confirma o lançamento inteiro quando há pagamento misto", () => {
    const pendente = modelosDoFinanceiro([
      itemFinanceiroFake("pag-1", "conferido", 100),
      itemFinanceiroFake("pag-2", "pendente", 50),
    ])[0];
    expect(pendente?.status).toBe("pendente");
    expect(pendente?.pagamentoIds).toEqual(["pag-1", "pag-2"]);
    expect(pendente?.valorPago).toBe(150);
    const conferido = modelosDoFinanceiro([
      itemFinanceiroFake("pag-1", "conferido", 100),
      itemFinanceiroFake("pag-2", "conferido", 50),
    ])[0];
    expect(conferido?.status).toBe("conferido");
  });

  it("exige os três itens para confirmar", () => {
    expect(erroValidacaoConferencia("conferido", ["os", "valor"], [], "")).toBe("Confirme OS, valor e método de pagamento.");
    expect(erroValidacaoConferencia("conferido", ["os", "valor", "metodo"], [], "")).toBeNull();
  });

  it("exige item e motivo para divergência", () => {
    expect(erroValidacaoConferencia("divergente", [], [], "motivo")).toBe("Selecione qual item divergiu: OS, valor ou método.");
    expect(erroValidacaoConferencia("divergente", [], ["valor"], " ")).toBe("Informe o motivo da divergência.");
    expect(erroValidacaoConferencia("divergente", [], ["valor"], "Valor diferente")).toBeNull();
  });

  it("vendedor vê o selo e o motivo, mas não recebe ações de conferência", () => {
    const modelo = modeloDoCaixa(lancamentoFake(), {
      lancamento_id: "lanc-1", status: "divergente", itens_divergentes: ["valor"],
      motivo: "Valor diferente do comprovante", conferido_em: "2026-12-05T13:00:00Z",
    });
    const html = renderToStaticMarkup(<LancamentosConferencia view="blocos" modelos={[modelo]} podeConferir={false} onConfirmar={async () => true} onDivergente={async () => true} />);
    expect(html).toContain("Divergente: Valor");
    expect(html).toContain("Valor diferente do comprovante");
    expect(html).not.toContain("Tudo certo");
    expect(html).not.toContain("Não bateu");
  });

  it("formata método sem repetir a conta", () => {
    expect(descricaoMetodo({ forma: { nome: "Crédito" }, parcelas: 3, adquirente: "Mercado Pago", canal: "Point" })).toBe("Crédito 3x · Mercado Pago Point");
    expect(descricaoMetodo({ forma: { nome: "Sicredi · Chave PIX" }, parcelas: 1, adquirente: "Sicredi" })).toBe("Sicredi · Chave PIX");
  });
});

describe("barreiras da conferência no banco", () => {
  const sqlStatus = readFileSync(new URL("../../drizzle/migrations/0020_add_reconciliation_items_and_safe_cash_status.sql", import.meta.url), "utf8");
  const sqlEscrita = readFileSync(new URL("../../drizzle/migrations/0021_validate_three_reconciliation_items.sql", import.meta.url), "utf8");

  it("leitura de status exige Caixa e não expõe valor real, conta ou crédito bancário", () => {
    const corpo = sqlStatus.slice(sqlStatus.indexOf("CREATE OR REPLACE FUNCTION public.caixa_conferencia_status"));
    expect(corpo).toContain("has_permission(auth.uid(),'caixa','visualizar')");
    for (const campo of ["lancamento_id", "status", "itens_divergentes", "motivo", "conferido_em"]) expect(corpo).toContain(`'${campo}'`);
    for (const campo of ["valor_liquido_real", "conta_bancaria_id", "data_credito", "liquido_previsto"]) expect(corpo).not.toContain(campo);
  });

  it("escrita exige permissão do Financeiro e valida itens e motivo", () => {
    expect(sqlEscrita).toContain("has_permission(v_uid,'financeiro','editar')");
    expect(sqlEscrita).toContain("Confirme OS, valor e método de pagamento.");
    expect(sqlEscrita).toContain("Selecione qual item divergiu: OS, valor ou método.");
    expect(sqlEscrita).toContain("Informe o motivo da divergência.");
    expect(sqlEscrita).toContain("registrar_auditoria");
  });
});
