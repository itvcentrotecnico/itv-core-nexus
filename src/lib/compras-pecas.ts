import { supabase } from "@/integrations/supabase/client";
import { ErroNegocio } from "@/lib/erros";
import { round2 } from "@/lib/caixa";

/** Compra de peças do dia: cada lançamento vira custo de peça da OS (custos_os). */

export interface CompraPecaRascunho {
  data: string;
  os: string;
  tipoPecaId: string;
  quantidade: number | null;
  valorUnitario: number | null;
}

/** Total pago: quantidade × valor de cada peça, em centavos exatos. */
export function totalCompraPeca(quantidade: number | null, valorUnitario: number | null): number {
  if (!quantidade || !valorUnitario || quantidade <= 0 || valorUnitario <= 0) return 0;
  return round2(round2(quantidade) * round2(valorUnitario));
}

/** Devolve a primeira pendência do formulário, ou null quando pode salvar. */
export function validarCompraPeca(r: CompraPecaRascunho, hoje: string): string | null {
  if (!r.data) return "Informe a data da compra.";
  if (r.data > hoje) return "A data da compra não pode ser futura.";
  if (!r.os.trim()) return "Informe o número da OS.";
  if (!r.tipoPecaId) return "Selecione o tipo de peça.";
  if (r.quantidade === null || !(r.quantidade > 0)) return "A quantidade deve ser maior que zero.";
  if (r.valorUnitario === null || !(r.valorUnitario > 0)) return "Informe o valor pago pela peça.";
  return null;
}

export type CompraPecaStatus = "registrado" | "confirmado" | "cancelado" | "estornado";

export interface CompraPeca {
  id: string;
  data: string;
  os: string;
  cliente: string | null;
  tipo_peca: string;
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  devolvido: number;
  status: CompraPecaStatus;
  responsavel: string | null;
  observacao: string | null;
  motivo_cancelamento: string | null;
  cancelado_por: string | null;
  pode_cancelar: boolean;
}

export interface ComprasPecasLista {
  pode_criar: boolean;
  ve_todas: boolean;
  hoje: string;
  tipos_peca: { id: string; nome: string }[];
  itens: CompraPeca[];
  totais: {
    valor: number;
    quantidade: number;
    os: number;
    cancelados: number;
    hoje: number;
    por_tipo: { tipo: string; valor: number }[];
  };
}

interface Resposta {
  ok: boolean;
  message?: string;
}

function conferir<T>(data: unknown, error: unknown): T {
  if (error) throw error;
  const r = data as Resposta | null;
  if (!r?.ok) throw new ErroNegocio(r?.message ?? "Operação não concluída.");
  return r as unknown as T;
}

export async function listarComprasPecas(from: string, to: string): Promise<ComprasPecasLista> {
  const { data, error } = await supabase.rpc("pecas_compras_listar", { p_from: from, p_to: to });
  return conferir<ComprasPecasLista>(data, error);
}

export interface CompraPecaDados {
  data: string;
  os: string;
  tipoPecaId: string;
  quantidade: number;
  valorUnitario: number;
  descricao: string;
  observacao: string;
}

export async function registrarCompraPeca(registroId: string, d: CompraPecaDados): Promise<void> {
  const { data, error } = await supabase.rpc("pecas_compra_registrar", {
    p_registro_id: registroId,
    p_data: d.data,
    p_os: d.os.trim(),
    p_categoria_id: d.tipoPecaId,
    p_valor_unitario: d.valorUnitario,
    p_quantidade: d.quantidade,
    ...(d.descricao.trim() ? { p_descricao: d.descricao.trim() } : {}),
    ...(d.observacao.trim() ? { p_observacao: d.observacao.trim() } : {}),
  });
  conferir<Resposta>(data, error);
}

export async function cancelarCompraPeca(id: string, motivo: string): Promise<void> {
  const { data, error } = await supabase.rpc("pecas_compra_cancelar", { p_id: id, p_motivo: motivo });
  conferir<Resposta>(data, error);
}

/** Listas e indicadores de custo que mudam quando uma compra é lançada ou cancelada. */
export const CHAVES_AFETADAS_POR_COMPRA_PECA = [
  "compras-pecas", "custos-list", "custos-indicadores", "custos-por-os", "dashboard-indicadores", "financeiro",
] as const;
