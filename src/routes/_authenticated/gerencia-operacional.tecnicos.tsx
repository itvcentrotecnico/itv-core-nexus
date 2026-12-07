import { createFileRoute } from "@tanstack/react-router";

import { TecnicosPage } from "@/routes/_authenticated/tecnicos";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/tecnicos")({
  head: () => ({ meta: [
    { title: "Técnicos — Acompanhamento Gerencial | ITV" },
    { name: "description", content: "Acompanhamento gerencial da equipe técnica da ITV." },
    { property: "og:title", content: "Técnicos — Acompanhamento Gerencial | ITV" },
    { property: "og:description", content: "Acompanhamento gerencial da equipe técnica da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TecnicosGerencial,
});

/** Controle operacional por técnico (não é ranking punitivo: metas seguem no módulo Metas). */
function TecnicosGerencial() {
  return <TecnicosPage abaInicial="ranking" semTitulo />;
}
