export type StatusConferencia = "pendente" | "conferido" | "divergente";

/** Conferência abre por padrão a partir de 01/12/2026 (decisão da direção). */
export const CONFERENCIA_INICIO_PADRAO = "2026-12-01";

export interface ContaBancaria {
  id: string; nome: string; tipo: "banco" | "carteira" | "especie"; banco: string | null;
  agencia: string | null; numero_conta: string | null; saldo_inicial: number | null;
  data_saldo_inicial: string | null; ativo: boolean;
}

export interface ConferenciaItem {
  pagamento_id: string; lancamento_id: string; data: string; os: string | null; cliente: string | null;
  forma: string | null; adquirente: string | null; parcelas: number; bruto: number; taxa_prevista: number;
  taxa_percentual: number; liquido_previsto: number; data_prevista_credito: string; conta_id: string | null;
  conta: string | null; status: StatusConferencia; valor_liquido_real: number | null; data_credito: string | null;
  motivo: string | null; diferenca: number | null; conferido_em: string | null; conferido_por: string | null;
  itens_conferidos: ("os" | "valor" | "metodo")[] | null;
  itens_divergentes: ("os" | "valor" | "metodo")[] | null;
  eh_dinheiro: boolean | null; dia_fechado: boolean;
}

export interface ConferenciaIndicadores {
  total: number; conferidos: number; valor_total: number; valor_conferido: number; valor_pendente: number;
  divergencias: number; valor_divergente: number;
  por_adquirente: { adquirente: string; bruto: number; taxa_prevista_pct: number | null; taxa_real_pct: number | null }[];
}

export interface EspecieDia {
  data: string; status: string; saldo_inicial: number; entradas_dinheiro: number; suprimentos: number;
  sangrias: number; esperado: number; informado: number; diferenca: number; motivo_diferenca: string | null;
}

/** Diferença líquido real − previsto, em centavos exatos; null quando ainda não conferido. */
export function diferencaConferencia(real: number | null | undefined, previsto: number | null | undefined): number | null {
  if (real == null || previsto == null) return null;
  return Math.round(Number(real) * 100 - Number(previsto) * 100) / 100;
}
