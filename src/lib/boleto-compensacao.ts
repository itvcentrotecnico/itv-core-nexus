export type BoletoCompensacaoSituacao =
  | "aguardando_compensacao"
  | "verificacao_solicitada"
  | "compensado"
  | "nao_compensado";

export interface BoletoCompensacaoItem {
  id: string;
  cliente: string;
  os: string | null;
  descricao: string;
  documento: string | null;
  valor_original: number;
  saldo: number;
  responsavel_id: string;
  responsavel: string | null;
  data_compensacao_prevista: string;
  boleto_situacao: BoletoCompensacaoSituacao;
  verificacao_solicitada_em: string | null;
  resposta_financeiro_em: string | null;
  data_compensacao: string | null;
  valor_creditado: number | null;
  motivo_nao_compensado: string | null;
  status_conta: "pendente" | "parcialmente_recebido" | "recebido" | "cancelado";
}

export interface BoletoCompensacaoPainel {
  ok: boolean;
  hoje: string;
  financeiro: boolean;
  itens: BoletoCompensacaoItem[];
  totais: {
    para_pedir: number;
    valor_para_pedir: number;
    para_verificar: number;
    valor_para_verificar: number;
  };
}

export const BOLETO_SITUACAO: Record<BoletoCompensacaoSituacao, { label: string; className: string }> = {
  aguardando_compensacao: { label: "Aguardando compensação", className: "bg-secondary text-secondary-foreground" },
  verificacao_solicitada: { label: "Verificação solicitada", className: "bg-accent text-accent-foreground" },
  compensado: { label: "Compensado ✓", className: "bg-primary/10 text-primary" },
  nao_compensado: { label: "Não compensado", className: "bg-destructive/10 text-destructive" },
};

export function validarDataCompensacao(data: string, dataLancamento: string): string | null {
  if (!data) return "Informe a data de compensação prevista do boleto.";
  if (data < dataLancamento) return "A compensação prevista não pode ser anterior à data do lançamento.";
  return null;
}

export function boletoEmAberto(item: Pick<BoletoCompensacaoItem, "status_conta" | "boleto_situacao">): boolean {
  return item.status_conta !== "recebido" && item.status_conta !== "cancelado" && item.boleto_situacao !== "compensado";
}

export function boletosParaLembrar(itens: BoletoCompensacaoItem[], hoje: string): BoletoCompensacaoItem[] {
  return itens.filter((item) => boletoEmAberto(item) && item.data_compensacao_prevista <= hoje);
}

export function boletosParaPedir(itens: BoletoCompensacaoItem[], hoje: string): BoletoCompensacaoItem[] {
  return boletosParaLembrar(itens, hoje).filter((item) =>
    item.boleto_situacao === "aguardando_compensacao" || item.boleto_situacao === "nao_compensado",
  );
}

export function boletoAtrasado(item: BoletoCompensacaoItem, hoje: string): boolean {
  return boletoEmAberto(item) && item.data_compensacao_prevista < hoje;
}
