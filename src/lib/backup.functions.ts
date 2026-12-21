import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { executarBackupArquivos, executarBackupBanco } from "@/lib/backup.server";

/**
 * Backup manual para o Google Drive. Executa só no servidor e só para Administrador:
 * a permissão é conferida com a sessão de quem pediu antes de qualquer leitura.
 */
async function exigirAdmin(context: {
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "administrador" }) => PromiseLike<{ data: unknown; error: unknown }> };
  userId: string;
}): Promise<boolean> {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "administrador",
  });
  return !error && data === true;
}

export const fazerBackupAgora = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await exigirAdmin(context)))
      return { ok: false as const, mensagem: "Somente administradores podem fazer o backup." };
    const r = await executarBackupBanco({ disparo: "manual", responsavelId: context.userId });
    return { ...r };
  });

export const copiarArquivosAgora = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await exigirAdmin(context)))
      return {
        ok: false as const,
        copiados: 0,
        falhas: 0,
        bytes: 0,
        pendentes: 0,
        limite: false,
        mensagem: "Somente administradores podem copiar os arquivos.",
      };
    const r = await executarBackupArquivos({ disparo: "manual", responsavelId: context.userId });
    return { ...r };
  });
