import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { GRUPO_RECEITA_LABEL, inputClass, labelClass } from "@/lib/caixa";
import { mensagemErro } from "@/lib/erros";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import {
  CHAVES_AFETADAS_POR_ESTORNO,
  FORMAS_DEVOLUCAO,
  MOTIVOS_ESTORNO,
  atualizarEstorno,
  buscarLancamentosEstornaveis,
  registrarEstorno,
  saldoEstornavel,
  validarEstorno,
  type Estorno,
  type LancamentoEstornavel,
} from "@/lib/estornos";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Abre já com este lançamento escolhido (ação "Estornar" do Caixa). */
  lancamentoId?: string | null;
  /** Estorno em edição; sem ele o formulário lança um novo. */
  editando?: Estorno | null;
}

interface Alvo {
  id: string;
  data_lancamento: string;
  os: string | null;
  cliente: string | null;
  grupo_receita: LancamentoEstornavel["grupo_receita"];
  valor_final: number;
  estornado: number;
  saldo: number;
  comissao_entrega: boolean;
  conta_receber_aberta: boolean;
}

export function EstornoFormDialog({ open, onOpenChange, lancamentoId, editando }: Props) {
  const qc = useQueryClient();
  const hoje = todayManausISO();
  const [termo, setTermo] = useState("");
  const [busca, setBusca] = useState("");
  const [escolhido, setEscolhido] = useState<LancamentoEstornavel | null>(null);
  const [data, setData] = useState(hoje);
  const [valor, setValor] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [forma, setForma] = useState("");
  const [observacao, setObservacao] = useState("");
  const [registroId, setRegistroId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTermo("");
    setBusca("");
    setEscolhido(null);
    setRegistroId(crypto.randomUUID());
    if (editando) {
      setData(editando.data_estorno);
      setValor(editando.valor);
      setMotivo(editando.motivo_codigo);
      setForma(editando.forma_estorno ?? "");
      setObservacao(editando.observacao ?? "");
    } else {
      setData(todayManausISO());
      setValor(null);
      setMotivo("");
      setForma("");
      setObservacao("");
    }
  }, [open, editando]);

  useEffect(() => {
    const t = setTimeout(() => setBusca(termo.trim()), 300);
    return () => clearTimeout(t);
  }, [termo]);

  const presetQuery = useQuery({
    queryKey: ["estornos", "lancamento", lancamentoId],
    enabled: open && !!lancamentoId && !editando,
    queryFn: () => buscarLancamentosEstornaveis({ id: lancamentoId! }),
  });
  const buscaQuery = useQuery({
    queryKey: ["estornos", "busca", busca],
    enabled: open && !lancamentoId && !editando && busca.length >= 2,
    queryFn: () => buscarLancamentosEstornaveis({ termo: busca }),
  });

  const alvo: Alvo | null = useMemo(() => {
    if (editando) {
      const l = editando.lancamento;
      const outros = Math.max(0, l.estornado - editando.valor);
      return {
        id: l.id,
        data_lancamento: l.data_lancamento,
        os: l.os,
        cliente: l.cliente,
        grupo_receita: l.grupo_receita,
        valor_final: l.valor_final,
        estornado: outros,
        saldo: saldoEstornavel(l.valor_final, outros),
        comissao_entrega: editando.comissao_entrega,
        conta_receber_aberta: editando.conta_receber_aberta,
      };
    }
    return (lancamentoId ? presetQuery.data?.[0] : escolhido) ?? null;
  }, [editando, lancamentoId, presetQuery.data, escolhido]);

  const travado = !!editando && !editando.pode_editar_valores;

  async function salvar() {
    if (!alvo) {
      toast.error("Selecione o lançamento a estornar.");
      return;
    }
    const erro = validarEstorno({ valor, motivo, forma, observacao, data }, { saldo: alvo.saldo, hoje, dataLancamento: alvo.data_lancamento });
    if (erro) {
      toast.error(erro);
      return;
    }
    setSaving(true);
    try {
      const dados = { data, valor: valor!, motivo, forma, observacao };
      if (editando) await atualizarEstorno(editando.id, dados);
      else await registrarEstorno(registroId, alvo.id, dados);
      toast.success(editando ? "Estorno atualizado." : "Estorno lançado.");
      for (const k of CHAVES_AFETADAS_POR_ESTORNO) void qc.invalidateQueries({ queryKey: [k] });
      onOpenChange(false);
    } catch (e) {
      toast.error(mensagemErro(e, "Não foi possível salvar o estorno. Tente novamente."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar estorno" : "Lançar estorno"}</DialogTitle>
          <DialogDescription>
            Devolução de valor ao cliente. O lançamento original continua ativo e o estorno desconta o faturamento na data em que foi feito.
          </DialogDescription>
        </DialogHeader>

        {!alvo && !lancamentoId && !editando && (
          <div className="space-y-2">
            <label htmlFor="est-busca" className={labelClass}>Buscar lançamento por OS ou cliente</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input id="est-busca" autoFocus value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Ex.: 4192 ou nome do cliente" className={cn(inputClass, "pl-9")} />
            </div>
            {buscaQuery.isFetching && <p className="text-sm text-muted-foreground">Buscando…</p>}
            {buscaQuery.isError && <p role="alert" className="text-sm text-destructive">Não foi possível buscar os lançamentos.</p>}
            {buscaQuery.data && buscaQuery.data.length === 0 && <p className="text-sm text-muted-foreground">Nenhum lançamento ativo encontrado.</p>}
            <ul aria-label="Lançamentos encontrados" className="max-h-64 space-y-1 overflow-y-auto">
              {(buscaQuery.data ?? []).map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    disabled={l.saldo <= 0}
                    onClick={() => setEscolhido(l)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md border border-border bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground">{l.os ? `OS ${l.os}` : "Sem OS"} · {l.cliente ?? "Cliente não informado"}</span>
                      <span className="block text-xs text-muted-foreground">{formatDateOnlyISO(l.data_lancamento)} · {l.grupo_receita ? GRUPO_RECEITA_LABEL[l.grupo_receita] : "Sem categoria"}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-semibold tabular-nums text-foreground">{formatCurrencyBRL(l.valor_final)}</span>
                      <span className="block text-xs text-muted-foreground">{l.saldo <= 0 ? "Totalmente estornado" : `Disponível ${formatCurrencyBRL(l.saldo)}`}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {lancamentoId && !editando && presetQuery.isLoading && <p className="text-sm text-muted-foreground">Carregando lançamento…</p>}
        {lancamentoId && !editando && (presetQuery.isError || (presetQuery.data && presetQuery.data.length === 0)) && (
          <p role="alert" className="text-sm text-destructive">Este lançamento não pode receber estorno.</p>
        )}

        {alvo && (
          <div className="space-y-4">
            <div className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                <div><dt className="text-xs text-muted-foreground">Data da venda</dt><dd>{formatDateOnlyISO(alvo.data_lancamento)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">OS</dt><dd>{alvo.os ?? "—"}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-muted-foreground">Cliente</dt><dd className="truncate">{alvo.cliente ?? "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Linha de negócio</dt><dd>{alvo.grupo_receita ? GRUPO_RECEITA_LABEL[alvo.grupo_receita] : "Sem categoria"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Valor do lançamento</dt><dd className="tabular-nums">{formatCurrencyBRL(alvo.valor_final)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{editando ? "Outros estornos" : "Já estornado"}</dt><dd className="tabular-nums">{formatCurrencyBRL(alvo.estornado)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Disponível para estorno</dt><dd className="font-semibold tabular-nums">{formatCurrencyBRL(alvo.saldo)}</dd></div>
              </dl>
              {!editando && !lancamentoId && (
                <button type="button" onClick={() => setEscolhido(null)} className="mt-2 text-xs font-semibold text-primary underline">Escolher outro lançamento</button>
              )}
            </div>
            {alvo.comissao_entrega && <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground">Este lançamento tem comissão de entrega vinculada. O estorno não altera a comissão.</p>}
            {alvo.conta_receber_aberta && <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground">Este lançamento tem conta a receber em aberto. O estorno não altera a conta; avise o Financeiro.</p>}
            {travado && <p className="rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">O caixa deste dia está fechado: só motivo e observação podem ser corrigidos. Para alterar valor, data ou forma de devolução, o caixa precisa ser reaberto.</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="est-data" className={labelClass}>Data do estorno</label>
                <input id="est-data" type="date" value={data} min={alvo.data_lancamento} max={hoje} disabled={travado} onChange={(e) => setData(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="est-valor" className={labelClass}>Valor do estorno</label>
                <MoneyInput id="est-valor" value={valor} onChange={setValor} disabled={travado} />
                {!travado && (
                  <button type="button" onClick={() => setValor(alvo.saldo)} className="mt-1 text-xs font-semibold text-primary underline">Estornar tudo ({formatCurrencyBRL(alvo.saldo)})</button>
                )}
              </div>
              <div>
                <label htmlFor="est-motivo" className={labelClass}>Motivo</label>
                <select id="est-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} className={inputClass}>
                  <option value="">Selecione…</option>
                  {MOTIVOS_ESTORNO.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="est-forma" className={labelClass}>Forma de devolução</label>
                <select id="est-forma" value={forma} disabled={travado} onChange={(e) => setForma(e.target.value)} className={inputClass}>
                  <option value="">Selecione…</option>
                  {FORMAS_DEVOLUCAO.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="est-obs" className={labelClass}>Observação {motivo === "outro" ? <span className="font-normal text-muted-foreground">(obrigatória)</span> : <span className="font-normal text-muted-foreground">(opcional)</span>}</label>
              <textarea id="est-obs" rows={3} value={observacao} onChange={(e) => setObservacao(e.target.value)} className={cn(inputClass, "resize-none")} />
            </div>
          </div>
        )}

        <DialogFooter>
          <button type="button" onClick={() => onOpenChange(false)} className="rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary">Fechar</button>
          <button type="button" onClick={salvar} disabled={saving || !alvo} className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {editando ? "Salvar alterações" : "Confirmar estorno"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
