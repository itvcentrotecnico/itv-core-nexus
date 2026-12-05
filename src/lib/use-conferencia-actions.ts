import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { rpcFin } from "@/components/financeiro/shared";
import { erroValidacaoConferencia, ITENS_CONFERENCIA, type ItemConferencia, type LancamentoConferencia } from "@/lib/conferencia-lancamentos";

export function useConferenciaActions() {
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["financeiro"] }),
      queryClient.invalidateQueries({ queryKey: ["caixa"] }),
    ]);
  }, [queryClient]);

  const desfazer = useCallback(async (ids: string[]) => {
    try {
      await rpcFin("fin_conferir", { p_ids: ids, p_status: "pendente" });
      await refresh();
      toast.success("Conferência desfeita.");
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, [refresh]);

  const confirmar = useCallback(async (modelos: LancamentoConferencia[]) => {
    const ids = modelos.flatMap((modelo) => modelo.pagamentoIds);
    if (ids.length === 0) {
      toast.error("Não há pagamentos para conferir.");
      return false;
    }
    try {
      await rpcFin("fin_conferir", {
        p_ids: ids,
        p_status: "conferido",
        p_itens_conferidos: [...ITENS_CONFERENCIA],
      });
      toast.success(
        `${modelos.length} ${modelos.length === 1 ? "lançamento conferido" : "lançamentos conferidos"}.`,
        { duration: 5000, action: { label: "Desfazer", onClick: () => void desfazer(ids) } },
      );
      await refresh();
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  }, [desfazer, refresh]);

  const divergir = useCallback(async (
    modelos: LancamentoConferencia[],
    itens: ItemConferencia[],
    motivo: string,
  ) => {
    const ids = modelos.flatMap((modelo) => modelo.pagamentoIds);
    const erro = erroValidacaoConferencia("divergente", [], itens, motivo);
    if (ids.length === 0 || erro) {
      toast.error(erro ?? "Não há pagamentos para marcar.");
      return false;
    }
    try {
      await rpcFin("fin_conferir", {
        p_ids: ids,
        p_status: "divergente",
        p_itens_divergentes: itens,
        p_motivo: motivo.trim(),
      });
      toast.success("Divergência registrada.", {
        duration: 5000,
        action: { label: "Desfazer", onClick: () => void desfazer(ids) },
      });
      await refresh();
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    }
  }, [desfazer, refresh]);

  return { confirmar, divergir, desfazer, refresh };
}
