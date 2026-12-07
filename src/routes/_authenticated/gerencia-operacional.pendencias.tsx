import { createFileRoute } from "@tanstack/react-router";

import { PendenciasOperacionais } from "@/components/gerencia/pendencias";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/pendencias")({
  head: () => ({ meta: [
    { title: "Pendências Operacionais | ITV" },
    { name: "description", content: "Controle das pendências operacionais da ITV." },
    { property: "og:title", content: "Pendências Operacionais | ITV" },
    { property: "og:description", content: "Controle das pendências operacionais da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PendenciasOperacionais,
});
