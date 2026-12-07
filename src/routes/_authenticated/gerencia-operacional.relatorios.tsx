import { createFileRoute } from "@tanstack/react-router";

import { RelatoriosOperacionais } from "@/components/gerencia/relatorios-operacionais";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/relatorios")({
  head: () => ({ meta: [
    { title: "Relatórios Operacionais | ITV" },
    { name: "description", content: "Relatórios da operação da ITV para acompanhamento gerencial." },
    { property: "og:title", content: "Relatórios Operacionais | ITV" },
    { property: "og:description", content: "Relatórios da operação da ITV para acompanhamento gerencial." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RelatoriosOperacionais,
});
