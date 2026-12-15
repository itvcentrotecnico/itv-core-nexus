import { supabase } from "@/integrations/supabase/client";
import { adicionarDias } from "./escalas-calculo";

export function tipoSemanaV4(inicio: string): "A" | "B" {
  const dias = Math.round((Date.parse(`${inicio}T12:00:00Z`) - Date.parse("2026-12-14T12:00:00Z")) / 86400000);
  return Math.floor(dias / 7) % 2 === 0 ? "A" : "B";
}
export function semanasV4(ate: string) {
  const semanas: { inicio: string; tipo: "A" | "B" }[] = [];
  for (let inicio = "2026-12-14"; inicio <= ate; inicio = adicionarDias(inicio, 7)) {
    semanas.push({ inicio, tipo: tipoSemanaV4(inicio) });
  }
  return semanas;
}
export interface SemanaModeloV4 {
  inicio: string;
  tipo: "A" | "B";
  estado: "rascunho" | "validada" | "publicada";
  manual?: boolean;
  bloqueio?: string | null;
}
export const GRUPOS_V4 = {
  0: "Folga fixa no sábado",
  1: "Alternância · folga no sábado na semana A e na segunda na semana B",
  2: "Alternância · folga na segunda na semana A e no sábado na semana B",
  3: "Folga fixa na segunda",
} as const;
export type GrupoV4 = keyof typeof GRUPOS_V4;
export function grupoV4Label(grupo: number): string {
  return grupo in GRUPOS_V4 ? GRUPOS_V4[grupo as GrupoV4] : "Grupo não definido";
}
export interface ParticipanteV4 {
  colaborador_id: string;
  nome: string;
  grupo: number;
  ate?: string;
}
export function participantesPorGrupo(participantes: ParticipanteV4[]) {
  return (Object.keys(GRUPOS_V4) as unknown as string[]).map((chave) => {
    const grupo = Number(chave);
    return { grupo, label: grupoV4Label(grupo), participantes: participantes.filter((p) => p.grupo === grupo) };
  });
}
export interface PainelV4 {
  modelo: { ativo: boolean; vigencia: string; justificativa: string; participantes?: ParticipanteV4[] };
  semanas: SemanaModeloV4[];
}
export async function lerPainelV4(): Promise<PainelV4> {
  const { data, error } = await supabase.rpc("escalas_v4_painel");
  if (error) throw error;
  return data as unknown as PainelV4;
}
export async function gerarSemanasV4(ate: string): Promise<{ semanas: SemanaModeloV4[] }> {
  const { data, error } = await supabase.rpc("escalas_v4_gerar", { p_ate: ate });
  if (error) throw error;
  return data as unknown as { semanas: SemanaModeloV4[] };
}