import { describe, expect, it } from "vitest";

import { acessoEstaCarregando } from "./acesso";

describe("acessoEstaCarregando", () => {
  it("não libera a verificação antes de carregar a sessão", () => {
    expect(acessoEstaCarregando(true, undefined, false)).toBe(true);
  });

  it("aguarda as permissões quando já existe um usuário na sessão", () => {
    expect(acessoEstaCarregando(false, "usuario-1", true)).toBe(true);
  });

  it("permite concluir que não há sessão", () => {
    expect(acessoEstaCarregando(false, undefined, false)).toBe(false);
  });

  it("permite avaliar os perfis depois que a consulta termina", () => {
    expect(acessoEstaCarregando(false, "usuario-1", false)).toBe(false);
  });
});
