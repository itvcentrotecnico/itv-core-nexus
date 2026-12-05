import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Repeat2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { labelClass } from "@/lib/caixa";
import type { NaturezaDespesa } from "@/lib/financeiro";
import { rpcFin } from "./shared";
import { FinanceiroBadge } from "./ui";

export function NaturezaBadge({ natureza }: { natureza: NaturezaDespesa }) {
  return <FinanceiroBadge label={natureza === "fixa" ? "Fixa" : "Variável"} className={natureza === "fixa" ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary"} />;
}

export function ReclassificarDialog({ tipo, id, descricao, natureza, onClose }: { tipo: "despesa" | "conta"; id: string; descricao: string; natureza: NaturezaDespesa; onClose: () => void }) {
  const qc = useQueryClient();
  const [nova, setNova] = useState<NaturezaDespesa>(natureza === "fixa" ? "variavel" : "fixa");
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setNova(natureza === "fixa" ? "variavel" : "fixa"); setMotivo(""); }, [id, natureza]);

  async function salvar() {
    if (!motivo.trim()) { toast.error("Informe o motivo da reclassificação."); return; }
    setBusy(true);
    try {
      await rpcFin("fin_natureza_reclassificar", { p_tipo: tipo, p_id: id, p_natureza: nova, p_motivo: motivo.trim() });
      toast.success("Natureza alterada e justificativa registrada.");
      await qc.invalidateQueries({ queryKey: ["financeiro"] });
      onClose();
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  }

  return <Dialog open onOpenChange={(open) => !open && onClose()}><DialogContent>
    <DialogHeader><DialogTitle>Reclassificar despesa</DialogTitle><DialogDescription>{descricao} · atualmente {natureza === "fixa" ? "fixa" : "variável"}</DialogDescription></DialogHeader>
    <div><label className={labelClass} htmlFor="reclass-natureza">Nova natureza</label><select id="reclass-natureza" className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={nova} onChange={(e) => setNova(e.target.value as NaturezaDespesa)}><option value="variavel">Variável</option><option value="fixa">Fixa</option></select></div>
    <div><label className={labelClass} htmlFor="reclass-motivo">Motivo obrigatório</label><Textarea id="reclass-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por que esta despesa foi classificada de outra forma?" /></div>
    <DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button disabled={busy || !motivo.trim()} onClick={() => void salvar()}><Repeat2 className="size-4" />{busy ? "Salvando…" : "Confirmar"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
