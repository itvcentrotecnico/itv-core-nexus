import type { GrupoReceita } from "@/lib/caixa";

export const LINHAS = ["servicos", "venda_tv", "acessorios"] as const;
export const LINHA_LABEL = { total: "Total", servicos: "Serviços", venda_tv: "Venda de TVs", acessorios: "Acessórios" };
/** Presentation subtotal only: TVs must never enter Services + Accessories. */
export function faturamentoServicosAcessorios(servicos: number, acessorios: number): number {
  return (Math.round(servicos * 100) + Math.round(acessorios * 100)) / 100;
}
export interface ReceitaLinha {
  faturamento_bruto: number;
  descontos: number;
  /** Valor final antes dos estornos; valor_final já vem líquido. */
  valor_antes_estornos?: number;
  estornos?: number;
  valor_final: number;
  taxas_recebimento: number;
  receita_liquida: number;
}
export interface DreLinha extends ReceitaLinha {
  custos_diretos: number;
  comissoes: number;
  comissoes_tecnicas: number;
  comissoes_entrega: number;
  despesas_variaveis_linha: number;
  margem_contribuicao: number;
  margem_contribuicao_percentual: number | null;
  sem_custo?: number;
}
export interface MetaLinha {
  linha: GrupoReceita | "total";
  meta: number | null;
  realizado: number;
  percentual: number | null;
  gap: number | null;
  ritmo_dia_util: number | null;
}
export interface MetasLinhas {
  ok: boolean;
  linhas: MetaLinha[];
  piso: number | null;
  desafio: number | null;
  dias_restantes: number;
}
export interface ItemVenda {
  chave: number;
  grupo_receita: GrupoReceita;
  tipo_receita_id: string;
  descricao: string;
  valor_bruto: number | null;
  desconto: number | null;
  custo_mercadoria: number | null;
  estoque_item_id: string;
}

export function alertaLinha(grupo: GrupoReceita | null, descricao: string): string | null {
  if (grupo === "servicos" && /\b(controles?|suportes?|antenas?|cabos?)\b/i.test(descricao)) return "A descrição sugere um acessório. Separe o acessório do serviço em outro item.";
  if (grupo === "acessorios" && /\b(kits?|placas?|telas?)\b/i.test(descricao)) return "A descrição sugere peça ou insumo de Serviço, não Acessório.";
  return null;
}

/** Preview only; the database validates and persists the same cent-conserving allocation. */
export function ratearPagamentos(valores: number[], pagamentos: number[]): number[][] {
  const pesos = valores.map(v => Math.round(v * 100));
  const saldos = [...pesos];
  const total = pesos.reduce((a, b) => a + b, 0);
  const pagos = pagamentos.map(v => Math.round(v * 100));
  if (total <= 0 || pesos.some(v => v <= 0) || pagos.some(v => v <= 0) || pagos.reduce((a,b) => a+b,0) !== total) return [];
  const maior = pesos.reduce((m, v, i) => v > (pesos[m] ?? 0) ? i : m, 0);
  const matriz = pesos.map(() => pagos.map(() => 0));
  pagos.forEach((valor, j) => {
    let restante = valor;
    const atribuir = (i: number, quota: number) => {
      const linha = matriz[i];
      if (!linha) return;
      const q = Math.min(quota, restante, saldos[i] ?? 0);
      linha[j] = (linha[j] ?? 0) + q;
      saldos[i] = (saldos[i] ?? 0) - q;
      restante -= q;
    };
    pesos.forEach((peso,i) => {
      if (i !== maior) atribuir(i, j === pagos.length - 1 ? (saldos[i] ?? 0) : Math.round(valor*peso/total));
    });
    atribuir(maior,restante);
    if (restante > 0) pesos.forEach((_,i) => atribuir(i,restante));
  });
  return matriz.map(l => l.map(v => v/100));
}

export function ratearTaxa(valores: number[], percentual: number): number[] {
  const centavos = valores.map(v => Math.round(v * percentual));
  const total = Math.round(valores.reduce((a,b) => a+b,0)*percentual);
  const maior = valores.reduce((m,v,i) => v > (valores[m] ?? 0) ? i : m,0);
  centavos[maior] = (centavos[maior] ?? 0) + total - centavos.reduce((a,b) => a+b,0);
  return centavos.map(v => v/100);
}