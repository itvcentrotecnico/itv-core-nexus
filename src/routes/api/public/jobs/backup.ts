import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { executarBackupArquivos, executarBackupBanco } from "@/lib/backup.server";

const corpoSchema = z.object({ tipo: z.enum(["banco", "storage"]) });

/** Rotina automática de backup. Só atende a chamada agendada (credencial da rotina). */
export const Route = createFileRoute("/api/public/jobs/backup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const falha = await authenticateCronRequest(request);
        if (falha) return falha;

        const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
        if (!corpo.success) return Response.json({ ok: false, erro: "corpo inválido" }, { status: 400 });

        if (corpo.data.tipo === "banco") {
          const r = await executarBackupBanco({ disparo: "cron" });
          return Response.json(
            { ok: r.ok, status: r.status, tabelas: r.tabelas, linhas: r.linhas, bytes: r.tamanhoBytes },
            { status: r.ok ? 200 : 500 },
          );
        }
        const r = await executarBackupArquivos({ disparo: "cron" });
        return Response.json(
          { ok: r.ok, copiados: r.copiados, falhas: r.falhas, pendentes: r.pendentes },
          { status: r.ok ? 200 : 500 },
        );
      },
    },
  },
});
