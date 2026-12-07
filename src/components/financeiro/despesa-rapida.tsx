import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyInput } from "@/components/caixa/money-input";
import { inputClass, labelClass } from "@/lib/caixa";
import { todayManausISO } from "@/lib/format";
import { lerPreferenciasLancamento, salvarPreferenciasLancamento } from "@/lib/financeiro-prefs";
import { rpcFin, useFinanceiroRefs } from "./shared";
import { useContasBancarias } from "./conferencia-tab";
import { LINHAS, LINHA_LABEL } from "@/lib/linhas-negocio";

export function DespesaRapidaDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const refs = useFinanceiroRefs(open);
  const contas = useContasBancarias();
  const tipos = useQuery({
    queryKey: ["financeiro", "tipos-custo"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("tipos_custo").select("id, nome").eq("ativo", true).order("nome");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [f, setF] = useState({ descricao: "", linha: "geral", data: todayManausISO(), categoria: "", centro: "", forma: "", conta: "", paga: true, vencimento: "", os: "", tipo: "" });
  const [valor, setValor] = useState<number | null>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!open) return;
    const prefs = lerPreferenciasLancamento();
    setF((atual) => ({ ...atual, data: todayManausISO(), categoria: prefs.categoriaId, centro: prefs.centroCustoId, forma: prefs.formaId, conta: prefs.contaBancariaId }));
  }, [open]);

  const salvar = async (lancarOutra: boolean) => {
    if (!f.descricao.trim() || !valor || !f.categoria) { toast.error("Informe descrição, valor e categoria."); return; }
    if (!f.paga && !f.vencimento) { toast.error("Informe o vencimento da despesa a prazo."); return; }
    if (f.os && !f.tipo) { toast.error("Escolha o tipo de custo da OS."); return; }
    setBusy(true);
    try {
      let path: string | null = null;
      if (foto) {
        const ext = foto.name.split(".").pop()?.toLowerCase() || "jpg";
        path = `despesas/${f.data.slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from("financeiro-comprovantes").upload(path, foto, { contentType: foto.type });
        if (up.error) throw new Error("Falha ao enviar o comprovante: " + up.error.message);
      }
      await rpcFin("fin_despesa_linha", { p_despesa: {
        descricao: f.descricao, valor, data: f.data, categoria_id: f.categoria,
        subcategoria_id: null, centro_custo_id: f.centro || null, fornecedor_id: null,
        paga: f.paga, forma_pagamento_id: f.paga ? f.forma || null : null,
        vencimento: f.paga ? null : f.vencimento || null, conta_bancaria_id: f.conta || null,
        comprovante_path: path, os: f.os || null, tipo_custo_id: f.os ? f.tipo || null : null,
        observacao: null, linha_negocio: f.os ? "servicos" : f.linha,
      } });
      salvarPreferenciasLancamento({ categoriaId: f.categoria, centroCustoId: f.centro, formaId: f.forma, contaBancariaId: f.conta });
      toast.success(f.paga ? "Despesa paga registrada." : "Despesa registrada e conta a pagar criada.");
      void qc.invalidateQueries({ queryKey: ["financeiro"] });
      setValor(null);
      setFoto(null);
      setF((p) => ({ ...p, descricao: "", os: "", tipo: "", vencimento: "", data: todayManausISO() }));
      if (!lancarOutra) onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const r = refs.data;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Despesa variável</DialogTitle><DialogDescription>Lançamento livre: paga na hora não gera conta a pagar; a prazo gera.</DialogDescription></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className={labelClass} htmlFor="dr-desc">Descrição *</label><input id="dr-desc" className={inputClass} value={f.descricao} onChange={(e) => set("descricao", e.target.value)} /></div>
          <div><label className={labelClass} htmlFor="dr-valor">Valor *</label><MoneyInput id="dr-valor" value={valor} onChange={setValor} /></div>
          <div><label className={labelClass} htmlFor="dr-data">Data</label><input id="dr-data" type="date" className={inputClass} value={f.data} onChange={(e) => set("data", e.target.value)} /></div>
          <div><label className={labelClass} htmlFor="dr-cat">Categoria *</label><select id="dr-cat" className={inputClass} value={f.categoria} onChange={(e) => set("categoria", e.target.value)}><option value="">Selecione</option>{r?.categorias.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
          {f.categoria && r?.categorias.find((c) => c.id === f.categoria)?.padrao_natureza === "fixa" && <p className="rounded-md bg-secondary p-3 text-xs text-muted-foreground sm:col-span-2">Esta categoria normalmente é fixa. O lançamento manual entra como variável; se necessário, reclassifique depois com um motivo.</p>}
          <div><label className={labelClass} htmlFor="dr-cc">Centro de custo</label><select id="dr-cc" className={inputClass} value={f.centro} onChange={(e) => set("centro", e.target.value)}><option value="">—</option>{r?.centros.filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
          <div className="sm:col-span-2"><label className={labelClass} htmlFor="dr-linha">Linha de negócio (opcional)</label><select id="dr-linha" className={inputClass} value={f.os ? "servicos" : f.linha} disabled={!!f.os} onChange={e => set("linha",e.target.value)}><option value="geral">Geral — empresa</option>{LINHAS.map(g => <option key={g} value={g}>{LINHA_LABEL[g]}</option>)}</select></div>
          <div className="flex gap-4 text-sm sm:col-span-2"><label className="flex min-h-11 items-center gap-2"><input type="radio" checked={f.paga} onChange={() => set("paga", true)} /> Paga agora</label><label className="flex min-h-11 items-center gap-2"><input type="radio" checked={!f.paga} onChange={() => set("paga", false)} /> A prazo</label></div>
          {f.paga ? <div><label className={labelClass} htmlFor="dr-forma">Forma de pagamento</label><select id="dr-forma" className={inputClass} value={f.forma} onChange={(e) => set("forma", e.target.value)}><option value="">—</option>{r?.formas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div> : <div><label className={labelClass} htmlFor="dr-venc">Vencimento *</label><input id="dr-venc" type="date" className={inputClass} value={f.vencimento} onChange={(e) => set("vencimento", e.target.value)} /></div>}
          <div><label className={labelClass} htmlFor="dr-conta">Conta</label><select id="dr-conta" className={inputClass} value={f.conta} onChange={(e) => set("conta", e.target.value)}><option value="">—</option>{(contas.data ?? []).filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
          <div><label className={labelClass} htmlFor="dr-os">OS (peça/insumo de serviço)</label><input id="dr-os" inputMode="numeric" className={inputClass} value={f.os} onChange={(e) => set("os", e.target.value)} placeholder="Opcional" /></div>
          {f.os && <div><label className={labelClass} htmlFor="dr-tipo">Tipo de custo *</label><select id="dr-tipo" className={inputClass} value={f.tipo} onChange={(e) => set("tipo", e.target.value)}><option value="">Selecione</option>{(tipos.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></div>}
          <div className="sm:col-span-2"><label className={labelClass} htmlFor="dr-foto">Comprovante (foto ou PDF)</label><label htmlFor="dr-foto" className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-3 text-sm text-muted-foreground"><Camera className="size-4" /><span className="truncate">{foto ? foto.name : "Tirar foto ou escolher arquivo"}</span></label><input id="dr-foto" type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} /></div>
        </div>
        <DialogFooter className="gap-2 sm:space-x-0"><Button variant="outline" onClick={onClose}>Cancelar</Button><Button variant="outline" disabled={busy} onClick={() => void salvar(true)}>Salvar e lançar outra</Button><Button onClick={() => void salvar(false)} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
