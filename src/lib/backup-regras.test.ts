import { describe, expect, it } from "vitest";

import {
  dataManaus,
  deveRemoverDoDrive,
  nomeArquivoBackup,
  pastasArquivoStorage,
  pastasBackupDiario,
} from "./backup-regras";

describe("backup externo — regras", () => {
  it("nomeia o arquivo e a pasta por ano e mês", () => {
    expect(nomeArquivoBackup("2026-12-21")).toBe("itv-control-backup-2026-12-21.zip");
    expect(pastasBackupDiario("2026-12-21")).toEqual(["Backup ITV CONTROL", "2026", "12"]);
  });

  it("usa a data de Manaus (02:00 em Manaus = 06:00 UTC)", () => {
    expect(dataManaus(new Date("2026-12-21T06:00:00Z"))).toBe("2026-12-21");
    expect(dataManaus(new Date("2026-12-21T02:00:00Z"))).toBe("2026-12-20");
  });

  it("mantém os diários dos últimos 30 dias", () => {
    expect(deveRemoverDoDrive("2026-11-21", "2026-12-21")).toBe(false);
    expect(deveRemoverDoDrive("2026-12-20", "2026-12-21")).toBe(false);
  });

  it("remove o diário com mais de 30 dias que não é de fim de mês", () => {
    expect(deveRemoverDoDrive("2026-11-20", "2026-12-21")).toBe(true);
    expect(deveRemoverDoDrive("2026-03-15", "2026-12-21")).toBe(true);
  });

  it("mantém para sempre o backup do último dia de cada mês", () => {
    expect(deveRemoverDoDrive("2026-10-31", "2026-12-21")).toBe(false);
    expect(deveRemoverDoDrive("2026-02-28", "2026-12-21")).toBe(false);
    expect(deveRemoverDoDrive("2024-02-29", "2026-12-21")).toBe(false);
    expect(deveRemoverDoDrive("2024-02-28", "2026-12-21")).toBe(true);
  });

  it("copia os arquivos para storage/<bucket>/caminho", () => {
    expect(pastasArquivoStorage("producao", "a/2026/12/foto.jpg")).toEqual({
      pastas: ["Backup ITV CONTROL", "storage", "producao", "a", "2026", "12"],
      nome: "foto.jpg",
    });
  });
});
