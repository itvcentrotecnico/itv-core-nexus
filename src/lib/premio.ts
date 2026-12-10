import { supabase } from "@/integrations/supabase/client";
import { mensagemErro } from "@/lib/erros";

export interface PremioFaixa {
  minimo: number;
  maximo: number | null;
  valor: number;
}

export interface PremioPainel {
  ok: boolean;
  message?: string;
  mes: string;
  contagem: { validados: number; pendentes: number; garantia: number };
  regra: { id: string; inicio: string; fim: string | null; faixas: PremioFaixa[] } | null;
  faixa?: PremioFaixa | null;
  proxima?: (PremioFaixa & { faltam: number }) | null;
  apuracao?: string;
  comissao?: { id: string; status: string; valor_final: number; ajuste_total: number } | null;
}

export async function rpcPremio<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new Error(mensagemErro(error));
  return data as T;
}

/** Valor fixo da faixa atingida pela quantidade de TVs validadas. */
export function valorDaFaixa(faixas: PremioFaixa[], quantidade: number): number {
  const f = [...faixas]
    .sort((a, b) => b.minimo - a.minimo)
    .find((x) => quantidade >= x.minimo && (x.maximo == null || quantidade <= x.maximo));
  return f ? Number(f.valor) : 0;
}

export function rotuloFaixa(f: PremioFaixa): string {
  return f.maximo == null ? `${f.minimo} ou mais` : `${f.minimo} a ${f.maximo}`;
}

export const FAIXAS_PADRAO: PremioFaixa[] = [
  { minimo: 0, maximo: 44, valor: 0 },
  { minimo: 45, maximo: 55, valor: 2000 },
  { minimo: 56, maximo: 65, valor: 2500 },
  { minimo: 66, maximo: 75, valor: 3000 },
  { minimo: 76, maximo: null, valor: 3500 },
];
