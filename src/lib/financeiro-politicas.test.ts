import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { diferencaConferencia, CONFERENCIA_INICIO_PADRAO } from "./financeiro-conferencia";
import { moduloDaRota } from "./navigation";

const leak = readFileSync("drizzle/migrations/0017_fix_write_only_rpc_policies_leak.sql", "utf8");
const etapa2 = readFileSync("drizzle/migrations/0018_financeiro_contas_conferencia_despesa_rapida.sql", "utf8");
const TABELAS = ["despesas", "contas_receber", "contas_receber_recebimentos", "folha_competencias", "folha_colaboradores",
  "folha_lancamentos", "folha_pagamentos", "comissao_ajustes", "comissao_pagamentos", "comissao_pagamento_itens"];

describe("Etapa 1 — leitura financeira só com permissão", () => {
  it("remove a política FOR ALL das 10 tabelas e não cria leitura aberta", () => {
    for (const t of TABELAS) expect(leak).toContain(`'${t}'`);
    expect(leak).toContain('DROP POLICY IF EXISTS "Escrita somente via RPC"');
    expect(leak).not.toMatch(/FOR ALL|FOR SELECT|USING \(true\)/i);
  });
  it("bloqueia escrita direta em inserir, alterar e excluir", () => {
    expect(leak).toMatch(/FOR INSERT TO authenticated WITH CHECK \(false\)/);
    expect(leak).toMatch(/FOR UPDATE TO authenticated USING \(false\) WITH CHECK \(false\)/);
    expect(leak).toMatch(/FOR DELETE TO authenticated USING \(false\)/);
  });
  it("protege as rotas Financeiro e Colaboradores/Folha pelo módulo", () => {
    expect(moduloDaRota("/financeiro")).toBe("financeiro");
    expect(moduloDaRota("/colaboradores")).toBe("colaboradores");
  });
});

describe("Etapa 2 — conferência bancária", () => {
  it("novas tabelas leem só com permissão do Financeiro e não recebem escrita direta", () => {
    expect(etapa2).toMatch(/recebimentos_conferencias_select[\s\S]*has_permission\(\(select auth.uid\(\)\),'financeiro','visualizar'\)/);
    expect(etapa2).not.toMatch(/GRANT (INSERT|UPDATE|DELETE)[^;]*(contas_bancarias|recebimentos_conferencias) TO authenticated/);
  });
  it("divergência exige motivo e conferência é auditada", () => {
    expect(etapa2).toContain("Informe o motivo da divergência.");
    expect(etapa2).toContain("registrar_auditoria('financeiro','conferir_recebimento'");
  });
  it("trava só com dia fechado E pagamento conferido; só Administrador cancela com motivo", () => {
    expect(etapa2).toContain("f.status='fechado'");
    expect(etapa2).toContain("c.status='conferido'");
    expect(etapa2).toContain("has_role(auth.uid(),'administrador')");
  });
  it("contas cadastradas sem saldo inicial", () => {
    expect(etapa2).toContain("INSERT INTO public.contas_bancarias (nome, tipo, banco) VALUES");
    expect(etapa2).not.toMatch(/saldo_inicial\)\s*VALUES/);
  });
  it("abre por padrão em 01/12/2026 e calcula diferença em centavos", () => {
    expect(CONFERENCIA_INICIO_PADRAO).toBe("2026-12-01");
    expect(diferencaConferencia(96.1, 97.11)).toBe(-1.01);
    expect(diferencaConferencia(null, 10)).toBeNull();
  });
});

describe("Etapa 3 — despesa rápida", () => {
  it("comprovante em pasta privada e OS gera custo da OS", () => {
    expect(etapa2).toContain("bucket_id='financeiro-comprovantes'");
    expect(etapa2).toContain("INSERT INTO custos_os");
    expect(etapa2).toContain("Despesa a prazo precisa de vencimento.");
  });
});
