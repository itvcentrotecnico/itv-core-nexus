import { createFileRoute } from "@tanstack/react-router";

import { CaixaEntradaOperacional } from "@/components/gerencia/caixa-entrada";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/caixa-entrada")({
  head: () => ({ meta: [
    { title: "Caixa de Entrada Operacional | ITV" },
    { name: "description", content: "Pendências e ações da Gerência Operacional da ITV." },
    { property: "og:title", content: "Caixa de Entrada Operacional | ITV" },
    { property: "og:description", content: "Pendências e ações da Gerência Operacional da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CaixaEntradaOperacional,
});
