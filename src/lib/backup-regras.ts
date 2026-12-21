/**
 * Regras do backup automático externo (Google Drive) — funções puras.
 * Datas sempre no fuso oficial America/Manaus (UTC-4, sem horário de verão).
 */

export const PASTA_RAIZ_BACKUP = "Backup ITV CONTROL";
export const DIAS_RETENCAO_DIARIA = 30;
export const BUCKETS_BACKUP = [
  "producao",
  "financeiro-comprovantes",
  "comissao-entrega-comprovantes",
  "coletas",
] as const;

/** Data (AAAA-MM-DD) em Manaus para um instante. */
export function dataManaus(instante: Date = new Date()): string {
  return new Date(instante.getTime() - 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function nomeArquivoBackup(data: string): string {
  return `itv-control-backup-${data}.zip`;
}

/** Pastas do backup diário: "Backup ITV CONTROL / AAAA / MM". */
export function pastasBackupDiario(data: string): string[] {
  return [PASTA_RAIZ_BACKUP, data.slice(0, 4), data.slice(5, 7)];
}

/** Pastas de um arquivo do storage: "Backup ITV CONTROL / storage / <bucket> / ...". */
export function pastasArquivoStorage(bucket: string, caminho: string): { pastas: string[]; nome: string } {
  const partes = caminho.split("/").filter((p) => p.length > 0);
  const nome = partes.pop() ?? caminho;
  return { pastas: [PASTA_RAIZ_BACKUP, "storage", bucket, ...partes], nome };
}

export function ehUltimoDiaDoMes(data: string): boolean {
  const d = new Date(`${data}T00:00:00Z`);
  const seguinte = new Date(d.getTime() + 24 * 60 * 60 * 1000);
  return seguinte.getUTCMonth() !== d.getUTCMonth();
}

function diasEntre(de: string, ate: string): number {
  return Math.round(
    (new Date(`${ate}T00:00:00Z`).getTime() - new Date(`${de}T00:00:00Z`).getTime()) / 86_400_000,
  );
}

/**
 * Retenção: mantém os diários dos últimos 30 dias e o do último dia de cada mês para sempre.
 * Só é removido o diário com mais de 30 dias que não é de fim de mês.
 */
export function deveRemoverDoDrive(dataBackup: string, hoje: string): boolean {
  if (ehUltimoDiaDoMes(dataBackup)) return false;
  return diasEntre(dataBackup, hoje) > DIAS_RETENCAO_DIARIA;
}

export function formatarTamanho(bytes: number | null | undefined): string {
  const b = Number(bytes ?? 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1).replace(".", ",")} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2).replace(".", ",")} GB`;
}
