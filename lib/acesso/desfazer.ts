import type { Role } from "./tipos"
import type { EstadoDeAcesso } from "./trava"

export function reverterRole(
  estado: EstadoDeAcesso,
  id: string,
  anterior: Role | undefined,
): EstadoDeAcesso {
  if (anterior) {
    return {
      roles: estado.roles.map((role) => (role.id === id ? anterior : role)),
      funcionarios: estado.funcionarios,
    }
  }
  return {
    roles: estado.roles.filter((role) => role.id !== id),
    funcionarios: estado.funcionarios.map((funcionario) => ({
      ...funcionario,
      rolesIds: funcionario.rolesIds.filter((roleId) => roleId !== id),
    })),
  }
}

export function restaurarRole(
  estado: EstadoDeAcesso,
  role: Role,
  indice: number,
  funcionariosIds: readonly string[],
): EstadoDeAcesso {
  const roles = estado.roles.filter((existente) => existente.id !== role.id)
  roles.splice(indice, 0, role)
  return {
    roles,
    funcionarios: estado.funcionarios.map((funcionario) =>
      funcionariosIds.includes(funcionario.id) && !funcionario.rolesIds.includes(role.id)
        ? { ...funcionario, rolesIds: [...funcionario.rolesIds, role.id] }
        : funcionario,
    ),
  }
}
