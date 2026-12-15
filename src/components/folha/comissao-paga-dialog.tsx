import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { mensagemErro } from "@/lib/erros";
import { todayManausISO } from "@/lib/format";
import type { FolhaRpcResult } from "@/lib/folha";
import {
  GRUPOS_COMISSAO_PAGA,
  grupoComissaoPaga,
  type GrupoComissaoPaga,
} from "@/lib/folha-comissao-paga";
import { rpcFin, useFinanceiroRefs } from "@/components/financeiro/shared";
import { FinanceiroError, FinanceiroLoading } from "@/components/financeiro/ui";
import { invalidateFolha } from "./colaborador-form";
import { ContaComprovanteFields, enviarComprovanteFolha } from "./gerencial";
import { useFolhaRefs } from "./shared";

export function ComissaoPagaFinanceiroDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const refs = useFolhaRefs(true);
  const financeiro = useFinanceiroRefs(true);
  const [registroId, setRegistroId] = useState("");
  const [grupo, setGrupo] = useState<GrupoComissaoPaga | "">("");
  const [colaboradorId, setColaboradorId] = useState("");
  const [data, setData] = useState(todayManausISO());
  const [competencia, setCompetencia] = useState(todayManausISO().slice(0, 7));
  const [valor, setValor] = useState<number | null>(null);
  const [descricao, setDescricao] = useState("");
  const [formaId, setFormaId] = useState("");
  const [contaId, setContaId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [observacao, setObservacao] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRegistroId(crypto.randomUUID());
  }, []);

  const colaboradores = useMemo(
    () => (refs.data?.colaboradores ?? []).filter(
      (c) => (c.status === "ativo" || c.status === "ferias") && grupoComissaoPaga(c) === grupo,
    ),
    [refs.data, grupo],
  );

  async function salvar(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const comprovante = await enviarComprovanteFolha(file, data);
      const resultado = await rpcFin<FolhaRpcResult>("folha_comissao_paga_registrar", {
        p_registro_id: registroId,
        p_colaborador_id: colaboradorId,
        p_competencia: `${competencia}-01`,
        p_data_pagamento: data,
        p_valor: valor,
        p_descricao: descricao.trim(),
        p_forma_pagamento_id: formaId,
        p_observacao: observacao.trim() || null,
        p_comprovante_path: comprovante,
        p_conta_bancaria_id: contaId,
      });
      invalidateFolha(queryClient);
      toast.success(resultado["idempotente"] === true ? "Esta comissão já estava registrada; nada foi duplicado." : "Comissão paga registrada na folha e no fluxo de caixa.");
      onClose();
    } catch (error) {
      toast.error(mensagemErro(error, "Não foi possível registrar a comissão paga."));
    } finally {
      setSaving(false);
    }
  }

  const erro = refs.error ?? financeiro.error;
  const carregando = refs.isLoading || financeiro.isLoading;
  const incompleto = !registroId || !grupo || !colaboradorId || !data || !competencia
    || !valor || valor <= 0 || !descricao.trim() || !formaId || !contaId;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Lançar comissão paga</DialogTitle>
          <DialogDescription>
            Registra a comissão e o pagamento juntos na Folha Gerencial. Não quita salário nem outras comissões.
          </DialogDescription>
        </DialogHeader>
        {carregando ? <FinanceiroLoading linhas={3} /> : erro ? (
          <FinanceiroError mensagem={(erro as Error).message} onRetry={() => { void refs.refetch(); void financeiro.refetch(); }} />
        ) : (
          <form onSubmit={salvar} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cp-equipe" className={labelClass}>Equipe *</label>
                <select id="cp-equipe" className={inputClass} value={grupo} onChange={(event) => { setGrupo(event.target.value as GrupoComissaoPaga | ""); setColaboradorId(""); }} required>
                  <option value="">Selecione…</option>
                  {GRUPOS_COMISSAO_PAGA.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="cp-colaborador" className={labelClass}>Colaborador *</label>
                <select id="cp-colaborador" className={inputClass} value={colaboradorId} onChange={(event) => setColaboradorId(event.target.value)} required disabled={!grupo}>
                  <option value="">{grupo ? "Selecione…" : "Escolha a equipe primeiro"}</option>
                  {colaboradores.map((c) => <option key={c.id} value={c.id}>{c.nome_exibicao || c.nome} · {c.cargo_nome ?? "Sem cargo"}</option>)}
                </select>
                {grupo && colaboradores.length === 0 && <p className="mt-1 text-xs text-warning-foreground">Nenhum colaborador ativo nesta equipe.</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cp-data" className={labelClass}>Data do pagamento *</label>
                <input id="cp-data" type="date" className={inputClass} value={data} onChange={(event) => { setData(event.target.value); setCompetencia(event.target.value.slice(0, 7)); }} required />
              </div>
              <div>
                <label htmlFor="cp-competencia" className={labelClass}>Competência *</label>
                <input id="cp-competencia" type="month" className={inputClass} value={competencia} onChange={(event) => setCompetencia(event.target.value)} required />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cp-valor" className={labelClass}>Valor pago *</label>
                <MoneyInput id="cp-valor" value={valor} onChange={setValor} />
              </div>
              <div>
                <label htmlFor="cp-forma" className={labelClass}>Forma de pagamento *</label>
                <select id="cp-forma" className={inputClass} value={formaId} onChange={(event) => setFormaId(event.target.value)} required>
                  <option value="">Selecione…</option>
                  {(financeiro.data?.formas ?? []).filter((f) => f.ativo).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="cp-descricao" className={labelClass}>Referência da comissão *</label>
              <input id="cp-descricao" className={inputClass} value={descricao} onChange={(event) => setDescricao(event.target.value)} placeholder="Ex.: vendas de novembro" required maxLength={160} />
            </div>

            <ContaComprovanteFields prefix="cp" conta={contaId} setConta={setContaId} file={file} setFile={setFile} />

            <div>
              <label htmlFor="cp-observacao" className={labelClass}>Observação</label>
              <Textarea id="cp-observacao" rows={2} value={observacao} onChange={(event) => setObservacao(event.target.value)} />
            </div>

            <p className="rounded-lg bg-secondary/70 p-3 text-xs text-muted-foreground">
              Se a competência ainda não existir, ela será iniciada com esta comissão. Depois, use Abrir Competência na folha para incluir salários e valores automáticos sem duplicar este pagamento.
            </p>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
              <Button type="submit" disabled={saving || incompleto}>{saving ? "Registrando…" : "Registrar comissão paga"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
