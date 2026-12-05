import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { inputClass, labelClass } from "@/lib/caixa";
import { formatCurrencyBRL } from "@/lib/format";
import { rpcFin } from "./shared";
import { useContasBancarias } from "./conferencia-tab";
import type { ContaBancaria } from "@/lib/financeiro-conferencia";
import { FinanceiroError, FinanceiroLoading } from "./ui";

const TIPO: Record<ContaBancaria["tipo"], string> = { banco: "Banco", carteira: "Carteira digital", especie: "Dinheiro em espécie" };

export function ContasBancariasTab({ podeEditar }: { podeEditar: boolean }) {
  const qc = useQueryClient();
  const contas = useContasBancarias();
  const formas = useQuery({
    queryKey: ["financeiro", "formas-contas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("formas_pagamento").select("id, nome, conta_bancaria_id").eq("ativo", true).order("ordem");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [nova, setNova] = useState({ nome: "", tipo: "banco" as ContaBancaria["tipo"] });

  const refresh = () => void qc.invalidateQueries({ queryKey: ["financeiro"] });
  const criar = async () => {
    try {
      await rpcFin("fin_conta_bancaria_salvar", { p_id: null, p_nome: nova.nome, p_tipo: nova.tipo, p_banco: null, p_agencia: null, p_numero: null, p_saldo_inicial: null, p_data_saldo: null, p_ativo: true });
      toast.success("Conta cadastrada."); setNova({ nome: "", tipo: "banco" }); refresh();
    } catch (e) { toast.error((e as Error).message); }
  };
  const vincular = async (forma: string, conta: string) => {
    try { await rpcFin("fin_forma_vincular_conta", { p_forma: forma, p_conta: conta || null }); toast.success("Vínculo atualizado."); refresh(); }
    catch (e) { toast.error((e as Error).message); }
  };

  if (contas.isLoading || formas.isLoading) return <FinanceiroLoading linhas={2} />;
  if (contas.error || formas.error) return <FinanceiroError mensagem={((contas.error ?? formas.error) as Error).message} onRetry={() => { void contas.refetch(); void formas.refetch(); }} />;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-border bg-card p-4">
        <p className="mb-3 font-semibold">Contas e carteiras</p>
        <ul className="divide-y divide-border text-sm">
          {(contas.data ?? []).map((c) => (
            <li key={c.id} className="flex justify-between gap-2 py-2">
              <span>{c.nome} <span className="text-xs text-muted-foreground">· {TIPO[c.tipo]}{c.ativo ? "" : " · inativa"}</span></span>
              <span className="text-xs text-muted-foreground">{c.saldo_inicial == null ? "Saldo inicial não informado" : formatCurrencyBRL(c.saldo_inicial)}</span>
            </li>
          ))}
        </ul>
        {podeEditar && (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <div className="flex-1"><label className={labelClass} htmlFor="cb-nome">Nova conta</label>
              <input id="cb-nome" className={inputClass} value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></div>
            <select aria-label="Tipo" className={inputClass + " w-auto"} value={nova.tipo} onChange={(e) => setNova({ ...nova, tipo: e.target.value as ContaBancaria["tipo"] })}>
              <option value="banco">Banco</option><option value="carteira">Carteira</option><option value="especie">Espécie</option>
            </select>
            <Button onClick={criar} disabled={!nova.nome.trim()}><Plus className="size-4" /> Adicionar</Button>
          </div>
        )}
      </section>
      <section className="rounded-xl border border-border bg-card p-4">
        <p className="mb-1 font-semibold">Onde cada forma de pagamento cai</p>
        <p className="mb-3 text-xs text-muted-foreground">PIX recebido via Mercado Pago ou Sicredi segue o adquirente informado no Caixa.</p>
        <ul className="divide-y divide-border text-sm">
          {(formas.data ?? []).map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 py-2">
              <span>{f.nome}</span>
              <select aria-label={`Conta de ${f.nome}`} disabled={!podeEditar} value={f.conta_bancaria_id ?? ""} onChange={(e) => vincular(f.id, e.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1 text-xs">
                <option value="">Sem vínculo</option>
                {(contas.data ?? []).filter((c) => c.ativo).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
