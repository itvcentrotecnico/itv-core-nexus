import { createFileRoute } from "@tanstack/react-router";

import { ServicosTerceirizados } from "@/components/operacional/terceirizados";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/terceirizados")({
  head: () => ({ meta: [
    { title: "Serviços Terceirizados — Gerência | ITV" },
    { name: "description", content: "Conferência dos serviços terceirizados da ITV." },
    { property: "og:title", content: "Serviços Terceirizados — Gerência | ITV" },
    { property: "og:description", content: "Conferência dos serviços terceirizados da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ServicosTerceirizados,
});
