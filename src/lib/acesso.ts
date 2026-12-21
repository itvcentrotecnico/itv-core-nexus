/**
 * O acesso ainda está sendo determinado enquanto a sessão ou a consulta de
 * permissões não terminou. Uma consulta desabilitada não pode ser interpretada
 * como "usuário sem perfil".
 */
export function acessoEstaCarregando(
  sessaoCarregando: boolean,
  userId: string | undefined,
  consultaCarregando: boolean,
): boolean {
  return sessaoCarregando || (userId !== undefined && consultaCarregando);
}
