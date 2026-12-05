import { useEffect, useState } from "react";
import type { ViewModeConferencia } from "@/components/caixa/lancamentos-conferencia";

const VIEW_KEY = "itv:financeiro:despesas:view-mode";

export function useDespesasViewMode() {
  const [view, setView] = useState<ViewModeConferencia>("lista");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === "lista" || saved === "blocos") setView(saved);
      else if (window.matchMedia("(max-width: 767px)").matches) setView("blocos");
    } catch {
      // A preferência é opcional.
    }
  }, []);
  const mudarView = (nova: ViewModeConferencia) => {
    setView(nova);
    try { window.localStorage.setItem(VIEW_KEY, nova); } catch { /* armazenamento opcional */ }
  };
  return { view, mudarView };
}
