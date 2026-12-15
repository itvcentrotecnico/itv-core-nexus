import { supabase } from "@/integrations/supabase/client";
import { ErroNegocio } from "@/lib/erros";
import { round2, type GrupoReceita } from "@/lib/caixa";

export const MOTIVOS_ESTORNO = [
  { value: "desistencia_cliente", label: "Desistência do cliente" },
  { value: "cobranca_duplicidade", label: "Cobrança em duplicidade" },
  { value: "erro_lancamento", label: "Erro de lançamento" },
  { value: "servico_nao_executado", label: "Serviço não executado" },
  { value: "garantia_retorno", label: "Garantia/retorno" },
  { value: "outro", label: "Outro" },
] as const;
export type MotivoEstorno = (typeof MOTIVOS_ESTORNO)[number]["value"];

export const FORMAS_DEVOLUCAO = [
  { value: "pix", label: "PIX" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "cartao", label: "Estorno no cartão" },
  { value: "credito_loja", label: "Crédito em loja" },
] as const;
export type FormaDevolucao = (typeof FORMAS_DEVOLUCAO)[number]["value"];

export function motivoEstornoLabel(codigo: string | null | undefined): string {
  return MOTIVOS_ESTORNO.find((m) => m.value === codigo)?.label ?? "Não informado";
}
export function formaDevolucaoLabel(codigo: string | null | undefined): string {
  return FORMAS_DEVOLUCAO.find((f) => f.value === codigo)?.label ?? "Não informada";
}

/** Quanto ainda pode ser estornado: valor final do lançamento menos estornos ativos já feitos. */
export function saldoEstornavel(valorFinal: number, jaEstornado: number): number {
  return Math.max(0, round2(valorFinal - jaEstornado));
}

export interface EstornoRascunho {
  valor: number | null;
  motivo: string;
  forma: string;
  observacao: string;
  data: string;
}

/** Confere o formulário antes de enviar. Retorna a mensagem do primeiro problema, ou null. */
export function validarEstorno(
  r: EstornoRascunho,
  ctx: { saldo: number; hoje: string; dataLancamento: string },
): string | null {
  if (r.valor == null || r.valor <= 0) return "Informe um valor de estorno maior que zero.";
  if (round2(r.valor) > round2(ctx.saldo)) return "O valor passa do saldo disponível para estorno deste lançamento.";
  if (!r.data) return "Informe a data do estorno.";
  if (r.data > ctx.hoje) return "A data do estorno não pode ser futura.";
  if (r.data < ctx.dataLancamento) return "A data do estorno não pode ser anterior à data do lançamento.";
  if (!MOTIVOS_ESTORNO.some((m) => m.value === r.motivo)) return "Selecione o motivo do estorno.";
  if (!FORMAS_DEVOLUCAO.some((f) => f.value === r.forma)) return "Selecione a forma de devolução.";
  if (r.motivo === "outro" && !r.observacao.trim()) return 'Para o motivo "Outro", descreva o motivo na observação.';
  return null;
}

/** Faturamento líquido de estornos. */
export function faturamentoLiquido(antesEstornos: number, estornos: number): number {
  return round2(antesEstornos - estornos);
}

export interface LancamentoEstornavel {
  id: string;
  data_lancamento: string;
  os: string | null;
  cliente: string | null;
  descricao: string | null;
  grupo_receita: GrupoReceita | null;
  valor_final: number;
  vendedor: string | null;
  estornado: number;
  saldo: number;
  comissao_entrega: boolean;
  conta_receber_aberta: boolean;
}

export interface Estorno {
  id: string;
  data_estorno: string;
  valor: number;
  motivo_codigo: string;
  motivo: string;
  forma_estorno: string | null;
  observacao: string | null;
  status: "ativo" | "cancelado";
  created_at: string;
  cancelado_em: string | null;
  motivo_cancelamento: string | null;
  cancelado_por: string | null;
  responsavel_id: string;
  responsavel: string | null;
  lancamento: {
    id: string;
    data_lancamento: string;
    os: string | null;
    cliente: string | null;
    descricao: string | null;
    grupo_receita: GrupoReceita | null;
    valor_final: number;
    vendedor_id: string | null;
    vendedor: string | null;
    estornado: number;
  };
  comissao_entrega: boolean;
  conta_receber_aberta: boolean;
  dia_fechado: boolean;
  pode_editar: boolean;
  pode_editar_valores: boolean;
  pode_cancelar: boolean;
}

export interface EstornosTotais {
  quantidade: number;
  valor: number;
  dinheiro: number;
  cancelados: number;
  servicos: number;
  venda_tv: number;
  acessorios: number;
}

export interface EstornosLista {
  itens: Estorno[];
  totais: EstornosTotais;
  vendedores: { id: string; nome: string }[];
  pode_criar: boolean;
}

export interface EstornoHistorico {
  acao: string;
  quando: string;
  usuario: string | null;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
}

interface Resposta {
  ok: boolean;
  message?: string;
  [k: string]: unknown;
}

function conferir<T>(data: unknown, error: unknown): T {
  if (error) throw error;
  const r = data as Resposta | null;
  if (!r?.ok) throw new ErroNegocio(r?.message ?? "Operação não concluída.");
  return r as unknown as T;
}

export async function listarEstornos(f: { from: string; to: string; vendedor?: string; motivo?: string }): Promise<EstornosLista> {
  const { data, error } = await supabase.rpc("estornos_listar", {
    p_from: f.from,
    p_to: f.to,
    ...(f.vendedor ? { p_vendedor: f.vendedor } : {}),
    ...(f.motivo ? { p_motivo: f.motivo } : {}),
  });
  return conferir<EstornosLista>(data, error);
}

export async function buscarLancamentosEstornaveis(busca: { termo?: string; id?: string }): Promise<LancamentoEstornavel[]> {
  const { data, error } = await supabase.rpc("estornos_buscar_lancamento", {
    ...(busca.termo ? { p_termo: busca.termo } : {}),
    ...(busca.id ? { p_id: busca.id } : {}),
  });
  return conferir<{ itens: LancamentoEstornavel[] }>(data, error).itens;
}

export interface EstornoDados {
  data: string;
  valor: number;
  motivo: string;
  forma: string;
  observacao: string;
}

export async function registrarEstorno(registroId: string, lancamentoId: string, d: EstornoDados): Promise<void> {
  const { data, error } = await supabase.rpc("estornos_registrar", {
    p_registro_id: registroId,
    p_lancamento_id: lancamentoId,
    p_data: d.data,
    p_valor: d.valor,
    p_motivo_codigo: d.motivo,
    p_forma: d.forma,
    ...(d.observacao.trim() ? { p_observacao: d.observacao.trim() } : {}),
  });
  conferir<Resposta>(data, error);
}

export async function atualizarEstorno(id: string, d: EstornoDados): Promise<void> {
  const { data, error } = await supabase.rpc("estornos_atualizar", {
    p_id: id,
    p_data: d.data,
    p_valor: d.valor,
    p_motivo_codigo: d.motivo,
    p_forma: d.forma,
    ...(d.observacao.trim() ? { p_observacao: d.observacao.trim() } : {}),
  });
  conferir<Resposta>(data, error);
}

export async function cancelarEstorno(id: string, motivo: string): Promise<void> {
  const { data, error } = await supabase.rpc("estornos_cancelar", { p_id: id, p_motivo: motivo });
  conferir<Resposta>(data, error);
}

export async function historicoEstorno(id: string): Promise<EstornoHistorico[]> {
  const { data, error } = await supabase.rpc("estornos_historico", { p_id: id });
  return conferir<{ itens: EstornoHistorico[] }>(data, error).itens;
}

/** Listas e indicadores que mudam quando um estorno é criado, editado ou cancelado. */
export const CHAVES_AFETADAS_POR_ESTORNO = [
  "estornos", "caixa", "dashboard-indicadores", "financeiro", "receitas-linhas", "projecao-mes", "projecao-semana",
  "projecao-metas-linhas", "dashboard-meta-principal", "metas", "modo-tv",
] as const;
