import { TELAS_DE_ACESSO } from "./catalogo"
import type { Acao, Funcionario, Permissoes, Role, TelaDeAcesso } from "./tipos"

const ORDEM_DAS_ACOES: readonly Acao[] = ["ver", "criar", "editar", "excluir"]

function acoesNormalizadas(pedidas: readonly Acao[], validas: readonly Acao[]): Acao[] {
  const permitidas = ORDEM_DAS_ACOES.filter(
    (acao) => pedidas.includes(acao) && validas.includes(acao),
  )
  if (permitidas.length === 0) return []
  return permitidas.includes("ver") ? permitidas : ["ver", ...permitidas]
}

export function normalizarPermissoes(permissoes: Permissoes): Permissoes {
  const normalizadas: Permissoes = {}
  for (const tela of TELAS_DE_ACESSO) {
    const acoes = acoesNormalizadas(permissoes[tela.id] ?? [], tela.acoes)
    if (acoes.length > 0) normalizadas[tela.id] = acoes
  }
  return normalizadas
}

export function permissoesCompletas(semTelas: readonly TelaDeAcesso[] = []): Permissoes {
  const completas: Permissoes = {}
  for (const tela of TELAS_DE_ACESSO) {
    if (!semTelas.includes(tela.id)) completas[tela.id] = [...tela.acoes]
  }
  return completas
}

export function somarRoles(roles: readonly Role[]): Permissoes {
  const unidas: Permissoes = {}
  for (const role of roles) {
    for (const [tela, acoes] of Object.entries(role.permissoes)) {
      unidas[tela] = [...(unidas[tela] ?? []), ...acoes]
    }
  }
  return normalizarPermissoes(unidas)
}

export function permissoesDoFuncionario(
  funcionario: Funcionario,
  roles: readonly Role[],
): Permissoes {
  if (!funcionario.ativo) return {}
  return somarRoles(roles.filter((role) => funcionario.rolesIds.includes(role.id)))
}

export function pode(permissoes: Permissoes, tela: TelaDeAcesso, acao: Acao): boolean {
  return permissoes[tela]?.includes(acao) ?? false
}

export function telasVisiveis(permissoes: Permissoes): TelaDeAcesso[] {
  return Object.keys(permissoes).filter((tela) => pode(permissoes, tela, "ver"))
}
