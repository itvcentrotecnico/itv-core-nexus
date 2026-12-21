import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CloudUpload, ExternalLink, FolderSync } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/use-auth";
import { formatDateTimeITV } from "@/lib/format";
import { formatarTamanho } from "@/lib/backup-regras";
import { copiarArquivosAgora, fazerBackupAgora } from "@/lib/backup.functions";
import type { BackupRegistro } from "@/lib/governanca";
import { Carregando, PillStatus, SecaoAdmin, rpcAdmin } from "@/components/admin/shared";
import { Button } from "@/components/ui/button";

interface StatusAutomatico {
  [k: string]: unknown;
  ok: boolean;
  alerta: boolean;
  motivo: "nunca_rodou" | "falhou" | "atrasado" | null;
  ultimo_sucesso: string | null;
  ultima_execucao: string | null;
  ultimo_status: string | null;
  ultimo_erro: string | null;
  pasta_url: string | null;
  arquivos_pendentes: number;
  arquivos_ultima_copia: string | null;
}

const CHAVE_STATUS = ["admin", "backup-automatico-status"] as const;
const CHAVE_LISTA = ["admin", "backup-automatico-lista"] as const;

function useStatusAutomatico(ativo: boolean) {
  return useQuery({
    queryKey: CHAVE_STATUS,
    enabled: ativo,
    queryFn: () => rpcAdmin<StatusAutomatico>("backup_automatico_status"),
  });
}

function textoAlerta(st: StatusAutomatico): string {
  if (st.motivo === "nunca_rodou") return "O backup automático no Google Drive ainda não rodou.";
  if (st.motivo === "falhou")
    return `O último backup automático falhou${st.ultima_execucao ? ` em ${formatDateTimeITV(st.ultima_execucao)}` : ""}.`;
  return `O backup automático não roda há mais de 26 horas${st.ultimo_sucesso ? ` (último concluído em ${formatDateTimeITV(st.ultimo_sucesso)})` : ""}.`;
}

/** Alerta vermelho para o painel inicial — aparece só para administradores e só quando há problema. */
export function AlertaBackupAutomatico() {
  const { isAdmin } = useAccess();
  const { data } = useStatusAutomatico(isAdmin);
  if (!isAdmin || !data?.alerta) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
    >
      <AlertTriangle className="size-4 shrink-0" />
      <p className="min-w-0 flex-1 font-medium">{textoAlerta(data)}</p>
      <Link to="/admin" search={{ aba: "backup" }} className="font-semibold underline">
        Abrir Admin → Backup
      </Link>
    </div>
  );
}

const ROTULO_STATUS: Record<string, { label: string; tom: "ok" | "alerta" | "erro" }> = {
  concluido: { label: "Concluído", tom: "ok" },
  parcial: { label: "Parcial", tom: "alerta" },
  falhou: { label: "Falhou", tom: "erro" },
};

export function BackupAutomatico() {
  const { isAdmin } = useAccess();
  const queryClient = useQueryClient();
  const fazerBackup = useServerFn(fazerBackupAgora);
  const copiarArquivos = useServerFn(copiarArquivosAgora);
  const [executando, setExecutando] = useState(false);
  const [copiando, setCopiando] = useState<string | null>(null);

  const statusQuery = useStatusAutomatico(true);
  const listaQuery = useQuery({
    queryKey: CHAVE_LISTA,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("backup_registros")
        .select("*")
        .eq("automatico", true)
        .order("created_at", { ascending: false })
        .limit(15);
      if (error) throw error;
      return data as unknown as BackupRegistro[];
    },
  });

  function atualizar() {
    void queryClient.invalidateQueries({ queryKey: CHAVE_STATUS });
    void queryClient.invalidateQueries({ queryKey: CHAVE_LISTA });
    void queryClient.invalidateQueries({ queryKey: ["admin", "backup-status"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "backup-registros"] });
  }

  async function backupAgora() {
    setExecutando(true);
    try {
      const r = await fazerBackup();
      if (r.ok) toast.success("Backup enviado ao Google Drive", { description: r.mensagem });
      else toast.error("O backup não foi concluído", { description: r.mensagem });
    } catch (e) {
      toast.error("O backup não foi concluído", { description: (e as Error).message });
    }
    atualizar();
    setExecutando(false);
  }

  async function copiarAgora() {
    let total = 0;
    setCopiando("Copiando arquivos…");
    try {
      // Copia em lotes pequenos até não restar arquivo novo.
      for (let i = 0; i < 200; i++) {
        const r = await copiarArquivos();
        total += r.copiados;
        if (r.limite) {
          // O Google limita as chamadas por minuto: aguarda e continua de onde parou.
          setCopiando(`${total} copiado(s), faltam ${r.pendentes} — aguardando o Google Drive…`);
          await new Promise((ok) => setTimeout(ok, 20_000));
          continue;
        }
        if (r.copiados === 0) {
          if (r.falhas > 0 || !r.ok)
            toast.error("Alguns arquivos não foram copiados", { description: r.mensagem });
          break;
        }
        setCopiando(`${total} copiado(s), faltam ${r.pendentes}…`);
        if (r.pendentes === 0) break;
      }
      toast.success(total > 0 ? `${total} arquivo(s) copiado(s) para o Google Drive` : "Nenhum arquivo novo para copiar");
    } catch (e) {
      toast.error("A cópia foi interrompida", {
        description: `${total} arquivo(s) copiado(s). ${(e as Error).message}`,
      });
    }
    atualizar();
    setCopiando(null);
  }

  const st = statusQuery.data;

  return (
    <SecaoAdmin
      titulo="Backup automático no Google Drive"
      descricao="Todos os dias às 02:00 (Manaus) o sistema envia uma cópia completa dos dados para o Google Drive da ITV. Aos domingos, copia também os arquivos novos (fotos e comprovantes)."
    >
      {statusQuery.isLoading ? (
        <Carregando />
      ) : st ? (
        <div
          role={st.alerta ? "alert" : undefined}
          className={`mb-4 rounded-md border p-3 text-sm ${
            st.alerta
              ? "border-destructive/40 bg-destructive/5 text-destructive"
              : "border-border text-muted-foreground"
          }`}
        >
          {st.alerta ? (
            <p className="flex items-start gap-2 font-medium">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                {textoAlerta(st)}
                {st.motivo === "falhou" && st.ultimo_erro ? ` Motivo: ${st.ultimo_erro}` : ""}
              </span>
            </p>
          ) : (
            <p>
              Último backup concluído em{" "}
              <span className="font-medium text-foreground">
                {st.ultimo_sucesso ? formatDateTimeITV(st.ultimo_sucesso) : "—"}
              </span>
              .
            </p>
          )}
          <p className="mt-1 text-muted-foreground">
            Arquivos (fotos e comprovantes):{" "}
            {st.arquivos_pendentes > 0
              ? `${st.arquivos_pendentes} aguardando cópia`
              : "todos copiados"}
            {st.arquivos_ultima_copia
              ? ` · última cópia em ${formatDateTimeITV(st.arquivos_ultima_copia)}`
              : ""}
            .
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {isAdmin ? (
          <>
            <Button disabled={executando || !!copiando} onClick={() => void backupAgora()}>
              <CloudUpload className="mr-2 size-4" />
              {executando ? "Fazendo backup…" : "Fazer backup agora"}
            </Button>
            <Button
              variant="outline"
              disabled={executando || !!copiando}
              onClick={() => void copiarAgora()}
            >
              <FolderSync className="mr-2 size-4" />
              {copiando ?? "Copiar arquivos agora"}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Somente administradores podem iniciar o backup manualmente.
          </p>
        )}
        {st?.pasta_url ? (
          <a
            href={st.pasta_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline"
          >
            Abrir pasta no Drive <ExternalLink className="size-3.5" />
          </a>
        ) : null}
      </div>

      <h3 className="mt-5 text-sm font-semibold text-foreground">Últimas execuções automáticas</h3>
      {listaQuery.isLoading ? (
        <Carregando />
      ) : (listaQuery.data ?? []).length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Sem dados</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2">Quando</th>
                <th className="px-3 py-2">O quê</th>
                <th className="px-3 py-2">Situação</th>
                <th className="px-3 py-2">Tamanho</th>
                <th className="px-3 py-2">Detalhes</th>
                <th className="px-3 py-2">Drive</th>
              </tr>
            </thead>
            <tbody>
              {(listaQuery.data ?? []).map((r) => {
                const s = ROTULO_STATUS[r.status] ?? { label: r.status, tom: "alerta" as const };
                return (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 text-foreground">
                      {formatDateTimeITV(r.concluido_em ?? r.created_at)}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {r.escopo === "storage" ? "Arquivos" : "Dados"}
                      {r.disparo === "manual" ? " · manual" : " · automático"}
                    </td>
                    <td className="px-3 py-2">
                      <PillStatus tom={s.tom}>{s.label}</PillStatus>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {r.tamanho_bytes ? formatarTamanho(r.tamanho_bytes) : "—"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{r.observacao ?? "—"}</td>
                    <td className="px-3 py-2">
                      {r.drive_pasta_url ? (
                        <a
                          href={r.drive_pasta_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-primary underline"
                        >
                          Pasta <ExternalLink className="size-3.5" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SecaoAdmin>
  );
}
