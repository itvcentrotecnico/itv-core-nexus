import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inputClass, labelClass } from "@/lib/caixa";
import { mensagemErro } from "@/lib/erros";
import { formatCurrencyBRL, formatDateOnlyISO, todayManausISO } from "@/lib/format";
import { FAIXAS_PADRAO, rotuloFaixa, rpcPremio, type PremioFaixa } from "@/lib/premio";

type Resp = { ok: boolean; message?: string };
interface Premio {
  id: string;
  tecnico_id: string;
  status: string;
  premio_quantidade: number | null;
  valor_calculado: number | null;
  ajuste_total: number | null;
  valor_final: number | null;
  data_referencia: string;
  tecnico: { full_name: string } | null;
}
interface Regra {
  id: string;
  tecnico_id: string;
  inicio_vigencia: string;
  fim_vigencia: string | null;
  ativo: boolean;
  observacao: string | null;
  tecnico: { full_name: string } | null;
  faixas: PremioFaixa[];
}

export function PremioGestao({
  podeAprovar,
  podeDescontar,
  podeAdministrar,
}: {
  podeAprovar: boolean;
  podeDescontar: boolean;
  podeAdministrar: boolean;
}) {
  const qc = useQueryClient();
  const [mes, setMes] = useState(todayManausISO().slice(0, 7));
  const [desconto, setDesconto] = useState<Premio | null>(null);
  const [regraForm, setRegraForm] = useState<{ open: boolean; regra: Regra | null }>({ open: false, regra: null });
  const mesIso = `${mes}-01`;

  const premios = useQuery({
    queryKey: ["premio", "lista", mesIso],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comissoes")
        .select("id,tecnico_id,status,premio_quantidade,valor_calculado,ajuste_total,valor_final,data_referencia,tecnico:profiles!comissoes_tecnico_id_fkey(full_name)")
        .eq("premio_mes", mesIso)
        .neq("status", "cancelada");
      if (error) throw error;
      return (data ?? []) as unknown as Premio[];
    },
  });
  const regras = useQuery({
    queryKey: ["premio", "regras"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("regras_comissao")
        .select("id,tecnico_id,inicio_vigencia,fim_vigencia,ativo,observacao,tecnico:profiles!regras_comissao_tecnico_id_fkey(full_name),faixas:regras_comissao_faixas(minimo,maximo,valor)")
        .eq("modalidade", "premio_faixa")
        .order("inicio_vigencia", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Regra[];
    },
  });

  function recarregar() {
    void qc.invalidateQueries({ queryKey: ["premio"] });
    void qc.invalidateQueries({ queryKey: ["comissoes"] });
  }
  async function executar(fn: string, args: Record<string, unknown>, ok: string) {
    try {
      const r = await rpcPremio<Resp>(fn, args);
      if (r && r.ok === false) { toast.error(r.message ?? "Não foi possível concluir."); return; }
      toast.success(ok);
      recarregar();
    } catch (e) {
      toast.error(mensagemErro(e));
    }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className={labelClass} htmlFor="premio-mes">Mês de referência</label>
            <Input id="premio-mes" type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="w-44" />
          </div>
          {podeAprovar && (
            <Button variant="outline" onClick={() => executar("premio_desempenho_apurar", { p_mes: mesIso }, "Prêmios apurados.")}>
              <RefreshCw /> Apurar mês
            </Button>
          )}
        </div>
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Técnico</th>
                <th className="px-4 py-2.5 text-right font-medium">TVs</th>
                <th className="px-4 py-2.5 text-right font-medium">Faixa</th>
                <th className="px-4 py-2.5 text-right font-medium">Descontos</th>
                <th className="px-4 py-2.5 text-right font-medium">A pagar</th>
                <th className="px-4 py-2.5 font-medium">Situação</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {(premios.data ?? []).length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Sem prêmio apurado neste mês.</td></tr>
              )}
              {(premios.data ?? []).map((p) => (
                <tr key={p.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-2.5 text-foreground">{p.tecnico?.full_name ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right">{p.premio_quantidade ?? 0}</td>
                  <td className="px-4 py-2.5 text-right">{formatCurrencyBRL(Number(p.valor_calculado ?? 0))}</td>
                  <td className="px-4 py-2.5 text-right">{formatCurrencyBRL(Number(p.ajuste_total ?? 0))}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatCurrencyBRL(Number(p.valor_final ?? 0))}</td>
                  <td className="px-4 py-2.5 capitalize">{p.status.replace(/_/g, " ")}</td>
                  <td className="space-x-2 whitespace-nowrap px-4 py-2.5 text-right">
                    {podeDescontar && !["paga", "cancelada"].includes(p.status) && (
                      <Button size="sm" variant="outline" onClick={() => setDesconto(p)}>Desconto Autorizado</Button>
                    )}
                    {podeAprovar && ["gerada", "pendente_conferencia", "conferida"].includes(p.status) && (
                      <Button size="sm" onClick={() => executar("comissoes_aprovar", { p_id: p.id }, "Prêmio aprovado.")}>Aprovar</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Conta só produções validadas no mês, sem retornos em garantia. Depois de aprovado, entra na folha do mês seguinte como "Prêmio por desempenho".
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-foreground">Regras de prêmio por faixa</h3>
          {podeAdministrar && (
            <Button size="sm" onClick={() => setRegraForm({ open: true, regra: null })}><Plus /> Nova regra</Button>
          )}
        </div>
        {(regras.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhuma regra cadastrada.</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {(regras.data ?? []).map((r) => (
            <div key={r.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">{r.tecnico?.full_name ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateOnlyISO(r.inicio_vigencia)} a {r.fim_vigencia ? formatDateOnlyISO(r.fim_vigencia) : "sem fim"}
                    {!r.ativo && " · inativa"}
                  </p>
                </div>
                {podeAdministrar && (
                  <Button size="sm" variant="outline" onClick={() => setRegraForm({ open: true, regra: r })}>Editar</Button>
                )}
              </div>
              <ul className="mt-2 space-y-0.5 text-sm">
                {[...r.faixas].sort((a, b) => a.minimo - b.minimo).map((f) => (
                  <li key={f.minimo} className="flex justify-between">
                    <span className="text-muted-foreground">{rotuloFaixa(f)} TVs</span>
                    <span>{formatCurrencyBRL(Number(f.valor))}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {desconto && (
        <DescontoDialog premio={desconto} onClose={() => setDesconto(null)} onDone={recarregar} />
      )}
      {regraForm.open && (
        <RegraPremioDialog regra={regraForm.regra} onClose={() => setRegraForm({ open: false, regra: null })} onDone={recarregar} />
      )}
    </div>
  );
}

function DescontoDialog({ premio, onClose, onDone }: { premio: Premio; onClose: () => void; onDone: () => void }) {
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  async function salvar() {
    setSalvando(true);
    try {
      const r = await rpcPremio<Resp>("premio_desconto_lancar", {
        p_comissao_id: premio.id,
        p_valor: Number(valor.replace(/\./g, "").replace(",", ".")),
        p_motivo: motivo,
      });
      if (!r.ok) { toast.error(r.message ?? "Não foi possível lançar."); return; }
      toast.success("Desconto autorizado lançado.");
      onDone();
      onClose();
    } catch (e) {
      toast.error(mensagemErro(e));
    } finally {
      setSalvando(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Desconto Autorizado · {premio.tecnico?.full_name}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Limite: {formatCurrencyBRL(Number(premio.valor_final ?? 0))} (valor restante do prêmio).</p>
        <div className="space-y-3">
          <div>
            <label className={labelClass} htmlFor="desc-valor">Valor (R$)</label>
            <Input id="desc-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
          </div>
          <div>
            <label className={labelClass} htmlFor="desc-motivo">Motivo (ex.: quebra de equipamento)</label>
            <textarea id="desc-motivo" className={inputClass} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button disabled={salvando || !valor || !motivo.trim()} onClick={salvar}>Lançar desconto</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RegraPremioDialog({ regra, onClose, onDone }: { regra: Regra | null; onClose: () => void; onDone: () => void }) {
  const [tecnicoId, setTecnicoId] = useState(regra?.tecnico_id ?? "");
  const [inicio, setInicio] = useState(regra?.inicio_vigencia ?? "");
  const [fim, setFim] = useState(regra?.fim_vigencia ?? "");
  const [ativo, setAtivo] = useState(regra?.ativo ?? true);
  const [faixas, setFaixas] = useState<PremioFaixa[]>(
    regra ? [...regra.faixas].sort((a, b) => a.minimo - b.minimo) : FAIXAS_PADRAO.map((f) => ({ ...f, valor: 0 })),
  );
  const [salvando, setSalvando] = useState(false);
  const tecnicos = useQuery({
    queryKey: ["usuarios-basicos"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("usuarios_basicos");
      if (error) throw error;
      return (data ?? []) as { id: string; full_name: string; roles: string[] }[];
    },
  });
  function setF(i: number, campo: keyof PremioFaixa, v: string) {
    setFaixas((fs) => fs.map((f, j) => (j === i ? { ...f, [campo]: v === "" ? (campo === "maximo" ? null : 0) : Number(v.replace(",", ".")) } : f)));
  }
  async function salvar() {
    setSalvando(true);
    try {
      const r = await rpcPremio<Resp>("premio_regra_salvar", {
        p_regra_id: regra?.id ?? null,
        p_tecnico_id: tecnicoId,
        p_inicio: inicio,
        p_fim: fim || null,
        p_faixas: faixas,
        p_ativo: ativo,
        p_observacao: regra?.observacao ?? null,
      });
      if (!r.ok) { toast.error(r.message ?? "Não foi possível salvar."); return; }
      toast.success("Regra salva.");
      onDone();
      onClose();
    } catch (e) {
      toast.error(mensagemErro(e));
    } finally {
      setSalvando(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{regra ? "Editar" : "Nova"} regra de prêmio por faixa</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className={labelClass} htmlFor="pr-tec">Técnico</label>
            <select id="pr-tec" className={inputClass} value={tecnicoId} onChange={(e) => setTecnicoId(e.target.value)}>
              <option value="">Selecione…</option>
              {(tecnicos.data ?? []).filter((t) => t.roles?.includes("tecnico") || t.id === tecnicoId).map((t) => (
                <option key={t.id} value={t.id}>{t.full_name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="pr-ini">Início</label>
              <Input id="pr-ini" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="pr-fim">Fim</label>
              <Input id="pr-fim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <p className={labelClass}>Faixas (TVs validadas no mês → valor fixo)</p>
            {faixas.map((f, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_1.3fr_auto] items-center gap-2">
                <Input aria-label="De" inputMode="numeric" value={String(f.minimo)} onChange={(e) => setF(i, "minimo", e.target.value)} />
                <Input aria-label="Até" inputMode="numeric" placeholder="ou mais" value={f.maximo == null ? "" : String(f.maximo)} onChange={(e) => setF(i, "maximo", e.target.value)} />
                <Input aria-label="Valor" inputMode="decimal" value={String(f.valor)} onChange={(e) => setF(i, "valor", e.target.value)} />
                <Button size="icon" variant="ghost" aria-label="Remover faixa" onClick={() => setFaixas((fs) => fs.filter((_, j) => j !== i))}><Trash2 /></Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setFaixas((fs) => [...fs, { minimo: 0, maximo: null, valor: 0 }])}><Plus /> Faixa</Button>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} /> Regra ativa
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button disabled={salvando || !tecnicoId || !inicio || faixas.length === 0} onClick={salvar}>Salvar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
