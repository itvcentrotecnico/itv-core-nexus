import { createFileRoute } from "@tanstack/react-router";

import { FilaValidacao } from "@/components/operacional/fila-validacao";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/validacao-tecnica")({
  head: () => ({ meta: [
    { title: "Validação Técnica — Gerência | ITV" },
    { name: "description", content: "Conferência e validação dos serviços técnicos da ITV." },
    { property: "og:title", content: "Validação Técnica — Gerência | ITV" },
    { property: "og:description", content: "Conferência e validação dos serviços técnicos da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FilaValidacao,
});
