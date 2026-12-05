import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  boletoAtrasado,
  boletosParaLembrar,
  boletosParaPedir,
  validarDataCompensacao,
  type BoletoCompensacaoItem,
} from "./boleto-compensacao";

const migration = readFileSync("drizzle/migrations/0026_add_boleto_compensation_workflow.sql", "utf8");
const item = (situacao: BoletoCompensacaoItem["boleto_situacao"], data = "2026-12-05"): BoletoCompensacaoItem => ({
  id: situacao,
  cliente: "Cliente",
  os: "123",
  descricao: "Boleto",
  documento: null,
  valor_original: 100,
  saldo: 100,
  responsavel_id: "vendedor",
  responsavel: "Vendedor",
  data_compensacao_prevista: data,
  boleto_situacao: situacao,
  verificacao_solicitada_em: null,
  resposta_financeiro_em: null,
  data_compensacao: null,
  valor_creditado: null,
  motivo_nao_compensado: null,
  status_conta: "pendente",
});

describe("compensação de boletos", () => {
  it("exige data prevista e impede data anterior ao lançamento", () => {
    expect(validarDataCompensacao("", "2026-12-05")).not.toBeNull();
    expect(validarDataCompensacao("2026-12-04", "2026-12-05")).not.toBeNull();
    expect(validarDataCompensacao("2026-12-05", "2026-12-05")).toBeNull();
  });

  it("lembra no dia e mantém o aviso atrasado até a resposta", () => {
    const itens = [item("aguardando_compensacao"), item("verificacao_solicitada", "2026-12-04"), item("aguardando_compensacao", "2026-12-06")];
    expect(boletosParaLembrar(itens, "2026-12-05")).toHaveLength(2);
    expect(boletoAtrasado(itens[1]!, "2026-12-05")).toBe(true);
    expect(boletosParaPedir(itens, "2026-12-05").map((b) => b.id)).toEqual(["aguardando_compensacao"]);
  });

  it("remove o lembrete depois de compensado ou cancelado", () => {
    expect(boletosParaLembrar([item("compensado", "2026-12-01")], "2026-12-05")).toHaveLength(0);
    expect(boletosParaLembrar([{ ...item("aguardando_compensacao", "2026-12-01"), status_conta: "cancelado" }], "2026-12-05")).toHaveLength(0);
  });

  it("impede o vendedor de marcar compensado e exige permissão do Financeiro", () => {
    expect(migration).toContain("has_permission(v_uid,'financeiro','receber')");
    expect(migration).toContain("Somente o Financeiro pode responder a compensação");
    expect(migration).toContain("has_permission(v_uid,'caixa','criar')");
  });

  it("usa o recebimento existente com trava e retorno idempotente para não baixar duas vezes", () => {
    expect(migration).toContain("FOR UPDATE");
    expect(migration).toContain("public.contas_receber_receber(p_conta_id,p_data,p_valor,v_forma");
    expect(migration).toContain("'ja_compensado',true");
    expect(migration).toContain("ON CONFLICT(caixa_pagamento_id)");
  });
});
