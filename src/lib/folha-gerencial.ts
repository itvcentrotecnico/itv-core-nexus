import type { Colaborador, FolhaCompetencia, FolhaResumo } from "./folha";

export interface FolhaPainel {
  ok: boolean;
  salarios: Colaborador[];
  clt_sem_salario: number;
  outros_sem_salario: number;
  entregas_pendentes: number;
  entregas_valor: number;
  competencia: FolhaCompetencia | null;
  resumo: FolhaResumo | null;
  pessoal: { colaborador_id: string; nome: string; total: number; pago: number }[];
  terceiros: { id: string; descricao: string; valor: number; pago: number }[];
}

export function proximaCompetencia(data: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return "";
  const d = new Date(`${data}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return "";
  d.setUTCMonth(d.getUTCMonth() + 1, 1);
  return d.toISOString().slice(0, 7) + "-01";
}

export function podeAbrirFolha(cltSemSalario: number, outrosSemSalario: number, confirmado: boolean): boolean {
  return cltSemSalario === 0 && (outrosSemSalario === 0 || confirmado);
}