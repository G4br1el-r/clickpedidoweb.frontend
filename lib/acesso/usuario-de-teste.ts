import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import type { Acao, Permissoes } from "@/lib/acesso/tipos"
import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"

const ID_DO_ROLE_DE_TESTE = "perfil-de-teste"
const ID_DO_USUARIO_DE_TESTE = "usuario-de-teste"

export function somenteVer(): Permissoes {
  const completas = permissoesCompletas()
  const permissoes: Permissoes = {}
  for (const tela of Object.keys(completas)) permissoes[tela] = ["ver"]
  return permissoes
}

export function semAcoes(permissoes: Permissoes, tela: string, retirar: Acao[]): Permissoes {
  return {
    ...permissoes,
    [tela]: (permissoes[tela] ?? []).filter((acao) => !retirar.includes(acao)),
  }
}

export function verComoPerfil(permissoes: Permissoes, lojaId: SegmentoPainelId = "pizzaria") {
  const equipe = useEquipe.getState()
  const dono = equipe.funcionarios.find(
    (funcionario) => funcionario.lojaId === lojaId && funcionario.rolesIds.includes("dono"),
  )
  if (!dono) throw new Error(`A demonstração precisa ter o Dono da loja ${lojaId}`)
  useEquipe.setState({
    roles: [
      ...equipe.roles.filter((role) => role.id !== ID_DO_ROLE_DE_TESTE),
      {
        id: ID_DO_ROLE_DE_TESTE,
        nome: "Perfil de teste",
        descricao: "",
        protegido: false,
        permissoes,
      },
    ],
    funcionarios: [
      ...equipe.funcionarios.filter((funcionario) => funcionario.id !== ID_DO_USUARIO_DE_TESTE),
      {
        ...dono,
        id: ID_DO_USUARIO_DE_TESTE,
        nome: "Usuário de teste",
        rolesIds: [ID_DO_ROLE_DE_TESTE],
        todasAsFiliais: true,
        filiaisIds: [],
      },
    ],
  })
  useUsuarioAtual.setState({ funcionarioId: ID_DO_USUARIO_DE_TESTE })
}
