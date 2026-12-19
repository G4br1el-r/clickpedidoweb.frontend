import type { Funcionario, Role } from "@/lib/acesso/tipos"
import { somenteDigitos } from "@/lib/checkout"
import type { Filial } from "@/lib/filiais/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { normalizar } from "./filtro-pedidos"

export type SituacaoFuncionario = "ativos" | "inativos"
export type FiltrosEquipe = {
  busca?: string
  situacoes?: readonly SituacaoFuncionario[]
  perfis?: readonly string[]
  filiais?: readonly string[]
}

const FILIAIS_PARA_FILTRAR_POR_FILIAL = 2

export const SITUACOES_DO_FUNCIONARIO: readonly SituacaoFuncionario[] = ["ativos", "inativos"]

const ROTULO_DA_SITUACAO: Record<SituacaoFuncionario, string> = {
  ativos: "Ativos",
  inativos: "Inativos",
}

const situacaoDe = (funcionario: Funcionario): SituacaoFuncionario =>
  funcionario.ativo ? "ativos" : "inativos"

const trabalhaNa = (funcionario: Funcionario, filialId: string) =>
  funcionario.todasAsFiliais || funcionario.filiaisIds.includes(filialId)

export function filtrarFuncionarios(
  funcionarios: readonly Funcionario[],
  { busca = "", situacoes, perfis, filiais }: FiltrosEquipe,
): Funcionario[] {
  const termo = normalizar(busca).trim()
  const digitos = somenteDigitos(busca)
  return funcionarios.filter(
    (funcionario) =>
      (!situacoes?.length || situacoes.includes(situacaoDe(funcionario))) &&
      (!perfis?.length || funcionario.rolesIds.some((id) => perfis.includes(id))) &&
      (!filiais?.length || filiais.some((id) => trabalhaNa(funcionario, id))) &&
      (!termo ||
        normalizar(`${funcionario.nome} ${funcionario.email}`).includes(termo) ||
        (digitos !== "" && funcionario.telefone.includes(digitos))),
  )
}

export function camposDosFiltrosDaEquipe(
  funcionarios: readonly Funcionario[],
  roles: readonly Role[],
  filiais: readonly Filial[],
  filtros: FiltrosEquipe,
): CampoDeFiltro[] {
  const semSituacao = filtrarFuncionarios(funcionarios, { ...filtros, situacoes: undefined })
  const semPerfil = filtrarFuncionarios(funcionarios, { ...filtros, perfis: undefined })
  const semFilial = filtrarFuncionarios(funcionarios, { ...filtros, filiais: undefined })
  const campos: CampoDeFiltro[] = [
    {
      id: "situacao",
      titulo: "Situação",
      opcoes: SITUACOES_DO_FUNCIONARIO.map((situacao) => ({
        valor: situacao,
        rotulo: ROTULO_DA_SITUACAO[situacao],
        quantidade: semSituacao.filter((funcionario) => situacaoDe(funcionario) === situacao)
          .length,
      })),
    },
    {
      id: "perfil",
      titulo: "Perfil",
      opcoes: roles.map((role) => ({
        valor: role.id,
        rotulo: role.nome,
        quantidade: semPerfil.filter((funcionario) => funcionario.rolesIds.includes(role.id))
          .length,
      })),
    },
  ]
  if (filiais.length < FILIAIS_PARA_FILTRAR_POR_FILIAL) return campos
  return [
    ...campos,
    {
      id: "filial",
      titulo: "Filial",
      opcoes: filiais.map((filial) => ({
        valor: filial.id,
        rotulo: filial.nome,
        quantidade: semFilial.filter((funcionario) => trabalhaNa(funcionario, filial.id)).length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DA_EQUIPE: readonly VisaoDeFiltros[] = [
  { id: "inativos", nome: "Inativos", valores: { situacao: ["inativos"] } },
]
