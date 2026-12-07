import { createFileRoute } from "@tanstack/react-router";

import { TecnicosPage } from "@/routes/_authenticated/tecnicos";

export const Route = createFileRoute("/_authenticated/gerencia-operacional/producao")({
  head: () => ({ meta: [
    { title: "Produção — Consulta Gerencial | ITV" },
    { name: "description", content: "Consulta da produção técnica validada da ITV." },
    { property: "og:title", content: "Produção — Consulta Gerencial | ITV" },
    { property: "og:description", content: "Consulta da produção técnica validada da ITV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ProducaoGerencial,
});

/** Consulta gerencial da produção validada — mesma base do módulo de Produção. */
function ProducaoGerencial() {
  return <TecnicosPage abaInicial="equipe" semTitulo />;
}
