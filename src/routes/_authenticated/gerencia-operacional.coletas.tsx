import { createFileRoute } from "@tanstack/react-router";

import { ColetasPage } from "@/routes/_authenticated/coletas";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/coletas")({
  head: () => ({ meta: [
    { title: "Coletas da Gerência | ITV" },
    { name: "description", content: "Coletas e entregas acompanhadas pela Gerência Operacional da ITV." },
    { property: "og:title", content: "Coletas da Gerência | ITV" },
    { property: "og:description", content: "Coletas e entregas acompanhadas pela Gerência Operacional da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ColetasPage,
});
