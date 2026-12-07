import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { labelClass } from "@/lib/caixa";
import { mensagemErro } from "@/lib/erros";
import { formatCurrencyBRL } from "@/lib/format";
import { rpcFin } from "./shared";

export type ExcluirAlvo =
  | { tipo: "despesa"; id: string; descricao: string; valor: number; temCustoOs?: boolean; temComprovante?: boolean }
  | { tipo: "conta"; id: string; descricao: string; valor: number; vinculadaDespesa?: boolean }
  | { tipo: "modelo"; id: string; descricao: string; valor: number };

const RPC = { despesa: "fin_excluir_despesa", conta: "fin_excluir_conta_pagar", modelo: "fin_excluir_conta_fixa" } as const;

export function ExcluirButton({ onClick }: { onClick: () => void }) {
  return <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={onClick}><Trash2 className="size-3.5" />Excluir</Button>;
}

export function ExcluirFinanceiroDialog({ alvo, onClose }: { alvo: ExcluirAlvo; onClose: () => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState("");
  const [pendentes, setPendentes] = useState(false);
  const [saving, setSaving] = useState(false);
  const previa = useQuery({
    queryKey: ["financeiro", "fixa-exclusao", alvo.id],
    enabled: alvo.tipo === "modelo",
    queryFn: () => rpcFin<{ ok: boolean; geradas: number; pendentes: number; pendentes_valor: number; preservadas: number }>("fin_conta_fixa_exclusao_previa", { p_id: alvo.id }),
  });

  const apagado: string[] = [];
  if (alvo.tipo === "despesa") {
    apagado.push("A despesa e a conta a pagar ligada a ela (se houver).");
    if (alvo.temCustoOs) apagado.push("O custo de OS gerado por esta despesa.");
    if (alvo.temComprovante) apagado.push("O comprovante anexado.");
  } else if (alvo.tipo === "conta") {
    apagado.push(alvo.vinculadaDespesa ? "A conta a pagar e a despesa ligada a ela." : "A conta a pagar.");
  } else {
    apagado.push("O modelo de despesa fixa (não gera mais contas).");
  }

  async function confirmar() {
    setSaving(true);
    try {
      const args: Record<string, unknown> = { p_id: alvo.id, p_motivo: motivo };
      if (alvo.tipo === "modelo") args["p_excluir_pendentes"] = pendentes;
      const r = await rpcFin<{ ok: boolean; comprovantes?: string[] }>(RPC[alvo.tipo], args);
      const arquivos = (r.comprovantes ?? []).filter(Boolean);
      if (arquivos.length) {
        const { error } = await supabase.storage.from("financeiro-comprovantes").remove(arquivos);
        if (error) toast.warning("Registro excluído, mas o comprovante não pôde ser removido do armazenamento.");
      }
      toast.success("Exclusão registrada.");
      await qc.invalidateQueries({ queryKey: ["financeiro"] });
      onClose();
    } catch (e) {
      toast.error(mensagemErro(e, "Falha ao excluir."));
    } finally { setSaving(false); }
  }

  const p = previa.data;
  return <Dialog open onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-destructive">Excluir definitivamente?</DialogTitle>
        <DialogDescription>{alvo.descricao} — {formatCurrencyBRL(alvo.valor)}</DialogDescription>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <p className="font-semibold">Será apagado:</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">{apagado.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="mt-2 text-xs text-muted-foreground">Não dá para desfazer. O registro antigo fica guardado na auditoria. Se houver pagamento, a exclusão é bloqueada.</p>
        </div>
        {alvo.tipo === "modelo" && (previa.isLoading ? <p className="text-xs text-muted-foreground">Verificando contas geradas…</p> : p && (p.geradas === 0
          ? <p className="text-xs text-muted-foreground">Este modelo nunca gerou contas.</p>
          : <div className="space-y-2">
              {p.pendentes > 0 && <label className="flex min-h-11 items-start gap-2"><input type="checkbox" className="mt-1 size-4" checked={pendentes} onChange={(e) => setPendentes(e.target.checked)} /><span>Excluir também as {p.pendentes} conta(s) ainda não paga(s) ({formatCurrencyBRL(Number(p.pendentes_valor))})</span></label>}
              <p className="text-xs text-muted-foreground">{pendentes ? p.preservadas : p.geradas} conta(s) {pendentes ? "pagas ou com histórico" : "já geradas"} ficam preservadas como despesa fixa.</p>
            </div>))}
        <div>
          <label htmlFor="excl-motivo" className={labelClass}>Motivo *</label>
          <Textarea id="excl-motivo" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>Voltar</Button>
        <Button variant="destructive" disabled={saving || !motivo.trim()} onClick={() => void confirmar()}><Trash2 className="size-4" />{saving ? "Excluindo…" : "Excluir"}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
