import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../drizzle/migrations/0023_fix_dre_delivery_commission_status_type.sql", import.meta.url),
  "utf8",
);

describe("DRE — tipo das comissões de entrega", () => {
  it("usa arrays explicitamente tipados como comissao_entrega_status", () => {
    expect(sql).toContain("array['paga']::public.comissao_entrega_status[]");
    expect(sql).toContain("array['validada','paga']::public.comissao_entrega_status[]");
    expect(sql).toContain("ce.status = any (");
  });

  it("preserva o reconhecimento por validada ou paga e a opção somente paga", () => {
    expect(sql).toContain("case when v_reconhecimento = 'paga'");
    expect(sql).toContain("else array['validada','paga']::public.comissao_entrega_status[]");
    expect(sql).toContain("'comissao_entrega_reconhecimento'");
    expect(sql).toContain("'validada');");
  });
});
