import { createFileRoute } from "@tanstack/react-router";

import { FluxoTvs } from "@/components/gerencia/fluxo-tvs";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/fluxo")({
  head: () => ({ meta: [
    { title: "Fluxo Operacional de TVs | ITV" },
    { name: "description", content: "Acompanhamento do fluxo operacional de televisões da ITV." },
    { property: "og:title", content: "Fluxo Operacional de TVs | ITV" },
    { property: "og:description", content: "Acompanhamento do fluxo operacional de televisões da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FluxoTvs,
});
