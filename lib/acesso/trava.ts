import { permissoesDoFuncionario, pode } from "./permissoes"
import type { Funcionario, Role } from "./tipos"

export const ID_DO_ROLE_DONO = "dono"

export const MENSAGENS_DA_TRAVA = {
  donoIntocavel: "O perfil Dono não pode ser alterado nem apagado.",
  semEquipe: "A loja precisa ter ao menos um funcionário ativo com acesso à Equipe.",
  proprioAcesso: "Você não pode tirar o seu próprio acesso à Equipe.",
}

export type EstadoDeAcesso = { roles: Role[]; funcionarios: Funcionario[] }

const serializar = (role: Role) =>
  JSON.stringify([
    role.nome,
    role.descricao,
    role.protegido,
    Object.entries(role.permissoes).sort(),
  ])

const editaEquipe = (funcionario: Funcionario, roles: Role[]) =>
  pode(permissoesDoFuncionario(funcionario, roles), "equipe", "editar")

function donoMudou(antes: EstadoDeAcesso, depois: EstadoDeAcesso) {
  const original = antes.roles.find((role) => role.id === ID_DO_ROLE_DONO)
  if (!original) return false
  const atual = depois.roles.find((role) => role.id === ID_DO_ROLE_DONO)
  return !atual || serializar(atual) !== serializar(original)
}

function lojaSemEquipe(depois: EstadoDeAcesso) {
  const lojas = new Set(depois.funcionarios.map((funcionario) => funcionario.lojaId))
  return [...lojas].some(
    (lojaId) =>
      !depois.funcionarios.some(
        (funcionario) => funcionario.lojaId === lojaId && editaEquipe(funcionario, depois.roles),
      ),
  )
}

function perdeuOProprioAcesso(antes: EstadoDeAcesso, depois: EstadoDeAcesso, usuarioId: string) {
  const eraDele = antes.funcionarios.find((funcionario) => funcionario.id === usuarioId)
  if (!eraDele || !editaEquipe(eraDele, antes.roles)) return false
  const ficou = depois.funcionarios.find((funcionario) => funcionario.id === usuarioId)
  return !ficou || !editaEquipe(ficou, depois.roles)
}

export function validarMudanca(
  antes: EstadoDeAcesso,
  depois: EstadoDeAcesso,
  usuarioId: string,
): string | null {
  if (donoMudou(antes, depois)) return MENSAGENS_DA_TRAVA.donoIntocavel
  if (lojaSemEquipe(depois)) return MENSAGENS_DA_TRAVA.semEquipe
  if (perdeuOProprioAcesso(antes, depois, usuarioId)) return MENSAGENS_DA_TRAVA.proprioAcesso
  return null
}
