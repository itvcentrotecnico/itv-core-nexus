import type { Colaborador } from "./folha";

export const GRUPOS_COMISSAO_PAGA = [
  { id: "gerencia", label: "Gerência" },
  { id: "tecnicos", label: "Técnicos" },
  { id: "motoristas", label: "Motoristas" },
  { id: "vendedores", label: "Vendedores" },
] as const;

export type GrupoComissaoPaga = (typeof GRUPOS_COMISSAO_PAGA)[number]["id"];

function normalizar(valor: string | null | undefined): string {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Classifica pelo cadastro do colaborador; o banco repete a mesma validação. */
export function grupoComissaoPaga(
  colaborador: Pick<Colaborador, "cargo_nome" | "setor_nome">,
): GrupoComissaoPaga | null {
  const cargo = normalizar(colaborador.cargo_nome);
  const setor = normalizar(colaborador.setor_nome);
  if (cargo.includes("gerente") || setor.includes("administracao")) return "gerencia";
  if (cargo.includes("tecnico") || setor.includes("laboratorio")) return "tecnicos";
  if (cargo.includes("motorista") || cargo.includes("entregador") || setor.includes("logistica")) return "motoristas";
  if (cargo.includes("vendedor") || cargo.includes("vendas") || setor.includes("vendas")) return "vendedores";
  return null;
}

export function grupoComissaoPagaLabel(grupo: GrupoComissaoPaga): string {
  return GRUPOS_COMISSAO_PAGA.find((item) => item.id === grupo)?.label ?? grupo;
}
