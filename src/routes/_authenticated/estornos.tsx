import { createFileRoute } from "@tanstack/react-router";

import { EstornosPage } from "@/components/estornos/estornos-page";
import { useAccess } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/estornos")({
  head: () => ({
    meta: [
      { title: "Estornos — GESTÃO ITV Centro Técnico" },
      { name: "description", content: "Devoluções a clientes vinculadas aos lançamentos do Caixa." },
      { property: "og:title", content: "Estornos — GESTÃO ITV Centro Técnico" },
      { property: "og:description", content: "Devoluções a clientes vinculadas aos lançamentos do Caixa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EstornosRoute,
});

function EstornosRoute() {
  const { can, isLoading } = useAccess();
  if (!isLoading && !can("estornos", "visualizar")) {
    return (
      <div className="mx-auto max-w-7xl">
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="font-display text-xl font-bold text-foreground">Estornos</h1>
          <p className="mt-2 text-sm text-muted-foreground">Você não tem permissão para acessar os estornos. Fale com um administrador.</p>
        </div>
      </div>
    );
  }
  if (isLoading) return <div className="mx-auto h-32 max-w-7xl animate-pulse rounded-xl bg-muted" />;
  return <EstornosPage />;
}
