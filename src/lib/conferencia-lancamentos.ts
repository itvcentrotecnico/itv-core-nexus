import type { CaixaLancamento } from "@/lib/caixa";
import type { ConferenciaItem, StatusConferencia } from "@/lib/financeiro-conferencia";
import { round2 } from "@/lib/caixa";

export const ITENS_CONFERENCIA = ["os", "valor", "metodo"] as const;
export type ItemConferencia = (typeof ITENS_CONFERENCIA)[number];
export const ITEM_LABEL: Record<ItemConferencia, string> = {
  os: "OS",
  valor: "Valor",
  metodo: "Método",
};

export interface CaixaConferenciaStatus {
  lancamento_id: string;
  status: StatusConferencia;
  itens_divergentes: ItemConferencia[] | null;
  motivo: string | null;
  conferido_em: string | null;
}

export interface PagamentoConferencia {
  id: string;
  descricao: string;
  valor: number;
}

export interface LancamentoConferencia {
  id: string;
  data: string;
  os: string | null;
  cliente: string | null;
  valorPago: number;
  metodo: string;
  pagamentos: PagamentoConferencia[];
  pagamentoIds: string[];
  status: StatusConferencia;
  itensConferidos: ItemConferencia[];
  itensDivergentes: ItemConferencia[];
  motivo: string | null;
  conferidoEm: string | null;
  ativo: boolean;
  itensFinanceiros?: ConferenciaItem[];
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function descricaoMetodo(pagamento: {
  forma?: { nome: string } | null;
  parcelas: number;
  adquirente?: string | null;
  canal?: string | null;
}): string {
  const forma = pagamento.forma?.nome ?? "Forma não informada";
  const credito = normalizar(forma).includes("credito");
  const parcelas = Math.max(1, Number(pagamento.parcelas || 1));
  const base = `${forma}${parcelas > 1 || credito ? ` ${parcelas}x` : ""}`;
  const origem = [pagamento.adquirente, pagamento.canal].filter(Boolean).join(" ").trim();
  if (!origem || normalizar(base).includes(normalizar(origem))) return base;
  return `${base} · ${origem}`;
}

export function erroValidacaoConferencia(
  status: StatusConferencia,
  itensConferidos: ItemConferencia[],
  itensDivergentes: ItemConferencia[],
  motivo: string,
): string | null {
  if (status === "conferido" && ![...ITENS_CONFERENCIA].every((item) => itensConferidos.includes(item))) {
    return "Confirme OS, valor e método de pagamento.";
  }
  if (status === "divergente" && itensDivergentes.length === 0) {
    return "Selecione qual item divergiu: OS, valor ou método.";
  }
  if (status === "divergente" && !motivo.trim()) return "Informe o motivo da divergência.";
  return null;
}

export function statusDosPagamentos(statuses: StatusConferencia[]): StatusConferencia {
  if (statuses.some((status) => status === "divergente")) return "divergente";
  if (statuses.length > 0 && statuses.every((status) => status === "conferido")) return "conferido";
  return "pendente";
}

export function modeloDoCaixa(
  lancamento: CaixaLancamento,
  conferencia?: CaixaConferenciaStatus,
): LancamentoConferencia {
  const pagamentos = (lancamento.pagamentos ?? []).map((pagamento) => ({
    id: pagamento.id,
    descricao: descricaoMetodo(pagamento),
    valor: Number(pagamento.valor),
  }));
  return {
    id: lancamento.id,
    data: lancamento.data_lancamento,
    os: lancamento.os,
    cliente: lancamento.cliente,
    valorPago: Number(lancamento.valor_final),
    metodo: pagamentos.map((pagamento) => pagamento.descricao).join(" + ") || "Sem pagamento",
    pagamentos,
    pagamentoIds: pagamentos.map((pagamento) => pagamento.id),
    status: conferencia?.status ?? "pendente",
    itensConferidos: conferencia?.status === "conferido" ? [...ITENS_CONFERENCIA] : [],
    itensDivergentes: conferencia?.itens_divergentes ?? [],
    motivo: conferencia?.motivo ?? null,
    conferidoEm: conferencia?.conferido_em ?? null,
    ativo: lancamento.status === "ativo",
  };
}

/** Agrupa todos os pagamentos do lançamento: confirmar um confirma o lançamento inteiro. */
export function modelosDoFinanceiro(itens: ConferenciaItem[]): LancamentoConferencia[] {
  const grupos = new Map<string, ConferenciaItem[]>();
  for (const item of itens) grupos.set(item.lancamento_id, [...(grupos.get(item.lancamento_id) ?? []), item]);
  return [...grupos.entries()].map(([id, linhas]) => {
    const pagamentos = linhas.map((item) => ({
      id: item.pagamento_id,
      descricao: descricaoMetodo({
        forma: item.forma ? { nome: item.forma } : null,
        parcelas: item.parcelas,
        adquirente: item.adquirente,
      }),
      valor: Number(item.bruto),
    }));
    const itensDivergentes = [...new Set(linhas.flatMap((item) => item.itens_divergentes ?? []))]
      .filter((item): item is ItemConferencia => ITENS_CONFERENCIA.includes(item as ItemConferencia));
    const divergente = linhas.find((item) => item.status === "divergente" && item.motivo);
    return {
      id,
      data: linhas[0]?.data ?? "",
      os: linhas[0]?.os ?? null,
      cliente: linhas[0]?.cliente ?? null,
      valorPago: round2(linhas.reduce((total, item) => total + Number(item.bruto), 0)),
      metodo: pagamentos.map((pagamento) => pagamento.descricao).join(" + ") || "Sem pagamento",
      pagamentos,
      pagamentoIds: pagamentos.map((pagamento) => pagamento.id),
      status: statusDosPagamentos(linhas.map((item) => item.status)),
      itensConferidos: linhas.every((item) => item.status === "conferido") ? [...ITENS_CONFERENCIA] : [],
      itensDivergentes,
      motivo: divergente?.motivo ?? null,
      conferidoEm: linhas.map((item) => item.conferido_em).filter(Boolean).sort().at(-1) ?? null,
      ativo: true,
      itensFinanceiros: linhas,
    } satisfies LancamentoConferencia;
  });
}
