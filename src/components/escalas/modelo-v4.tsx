import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { gerarSemanasV4, lerPainelV4, participantesPorGrupo } from "@/lib/escalas-v4";
import { inputClass } from "@/lib/caixa";
import { mensagemErro } from "@/lib/erros";

export function ModeloV4({ selecionar }: { selecionar: (inicio: string) => void }) {
  const [ate, setAte] = useState("2027-03-28");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["escalas-modelo-v4"], queryFn: lerPainelV4 });
  async function gerar() {
    setBusy(true);
    try {
      const resultado = await gerarSemanasV4(ate);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["escalas"] }),
        qc.invalidateQueries({ queryKey: ["escalas-modelo-v4"] }),
        qc.invalidateQueries({ queryKey: ["minha-escala"] }),
      ]);
      const bloqueadas = resultado.semanas.filter((s) => s.bloqueio);
      if (bloqueadas.length) toast.warning(`${bloqueadas.length} semanas aguardam liberação para publicar. Confira os avisos.`);
      else toast.success("Semanas publicadas; edições manuais preservadas.");
      selecionar("2026-12-14");
    } catch (error) {
      toast.error(mensagemErro(error, "Não foi possível gerar as semanas."));
    } finally {
      setBusy(false);
    }
  }
  const bloqueadas = query.data?.semanas.filter((s) => s.bloqueio) ?? [];
  const grupos = participantesPorGrupo(query.data?.modelo.participantes ?? []);
  return (
    <section className="space-y-3 border-y border-border py-4 print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold">Escala 5x2 · 42h · versão 4</h2>
          <p className="text-sm text-muted-foreground">Vigência 14/12/2026 · Alternância A/B · Domingo de folga</p>
          <p className="text-xs text-muted-foreground">Sábado: atendimento até 13h; fechamento interno até 14h30.</p>
          <p className="text-xs text-muted-foreground">{query.data?.modelo.ativo ? "Manutenção automática: segunda, 06h (Manaus) · horizonte de 8 semanas." : "Modelo pronto para ativação."}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-xs text-muted-foreground">Gerar até
            <input aria-label="Gerar até" type="date" min="2026-12-14" max="2028-12-13" className={inputClass} value={ate} onChange={(e) => setAte(e.target.value)} />
          </label>
          <Button onClick={gerar} disabled={busy || !ate}><CalendarDays />{busy ? "Gerando…" : "Gerar e publicar semanas"}</Button>
        </div>
      </div>
      {query.isSuccess && (
        <div aria-label="Grupos de folga" role="group">
          <h3 className="text-sm font-semibold">Grupos de folga</h3>
          <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {grupos.map((g) => (
              <div key={g.grupo} className="min-w-0">
                <dt className="font-medium">Grupo {g.grupo} · {g.label}</dt>
                <dd className="text-muted-foreground">
                  {g.participantes.length
                    ? g.participantes.map((p) => (p.ate ? `${p.nome} (até ${p.ate.split("-").reverse().join("/")})` : p.nome)).join(", ")
                    : "Ninguém neste grupo"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {query.isError && <p role="alert" className="text-sm text-destructive">Não foi possível consultar o modelo.</p>}
      {bloqueadas.length > 0 && <p role="alert" className="text-sm text-destructive">{bloqueadas.length} semanas geradas, ainda não publicadas. {bloqueadas[0]?.bloqueio}</p>}
      {!!query.data?.semanas.length && <details>
        <summary className="cursor-pointer text-sm font-semibold">Semanas do modelo ({query.data.semanas.length})</summary>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {query.data.semanas.map((s) => <li key={s.inicio}>
            <Button variant="outline" className="h-auto w-full justify-between whitespace-normal py-2 text-left" onClick={() => selecionar(s.inicio)}>
              <span>{s.inicio.split("-").reverse().join("/")} · {s.tipo}</span>
              <span className={s.estado === "publicada" ? "text-primary" : "text-muted-foreground"}>{s.manual ? "Edição manual" : s.estado === "validada" ? "Aguardando publicação" : s.estado === "publicada" ? "Publicada" : "Rascunho"}</span>
            </Button>
          </li>)}
        </ul>
      </details>}
    </section>
  );
}