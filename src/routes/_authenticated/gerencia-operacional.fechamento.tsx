import { createFileRoute } from "@tanstack/react-router";

import { FechamentoSemanal } from "@/components/operacional/fechamento-semanal";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/fechamento")({
  head: () => ({ meta: [
    { title: "Fechamento Operacional Semanal | ITV" },
    { name: "description", content: "Conferência e fechamento semanal da operação da ITV." },
    { property: "og:title", content: "Fechamento Operacional Semanal | ITV" },
    { property: "og:description", content: "Conferência e fechamento semanal da operação da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FechamentoPage,
});

function FechamentoPage() {
  return <FechamentoSemanal />;
}
