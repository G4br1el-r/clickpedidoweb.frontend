import { describe, expect, it } from "vitest"
import { FUNCIONARIOS_DEMO, ROLES_DEMO } from "@/lib/mock/equipe"
import { restaurarRole, reverterRole } from "./desfazer"
import type { Role } from "./tipos"

const estado = { roles: ROLES_DEMO, funcionarios: FUNCIONARIOS_DEMO }

const novo: Role = {
  id: "novo",
  nome: "Novo",
  descricao: "",
  protegido: false,
  permissoes: { pdv: ["ver"] },
}

describe("reverterRole", () => {
  it("devolve o perfil editado ao que era antes", () => {
    const anterior = ROLES_DEMO.find((role) => role.id === "caixa") as Role
    const editado = {
      ...estado,
      roles: ROLES_DEMO.map((role) => (role.id === "caixa" ? { ...role, nome: "Caixa 2" } : role)),
    }

    const depois = reverterRole(editado, "caixa", anterior)

    expect(depois.roles).toEqual(ROLES_DEMO)
  })

  it("desfazer a criação tira o perfil e solta ele de quem já o recebeu", () => {
    const criado = {
      roles: [...ROLES_DEMO, novo],
      funcionarios: FUNCIONARIOS_DEMO.map((funcionario, i) =>
        i === 0 ? { ...funcionario, rolesIds: [...funcionario.rolesIds, "novo"] } : funcionario,
      ),
    }

    const depois = reverterRole(criado, "novo", undefined)

    expect(depois.roles).toEqual(ROLES_DEMO)
    expect(depois.funcionarios).toEqual(FUNCIONARIOS_DEMO)
  })
})

describe("restaurarRole", () => {
  it("devolve o perfil excluído na posição de antes e para quem o tinha", () => {
    const indice = ROLES_DEMO.findIndex((role) => role.id === "caixa")
    const comCaixa = FUNCIONARIOS_DEMO.filter((funcionario) =>
      funcionario.rolesIds.includes("caixa"),
    )
    const excluido = {
      roles: ROLES_DEMO.filter((role) => role.id !== "caixa"),
      funcionarios: FUNCIONARIOS_DEMO.map((funcionario) => ({
        ...funcionario,
        rolesIds: funcionario.rolesIds.filter((id) => id !== "caixa"),
      })),
    }

    const depois = restaurarRole(
      excluido,
      ROLES_DEMO[indice],
      indice,
      comCaixa.map((funcionario) => funcionario.id),
    )

    expect(depois.roles).toEqual(ROLES_DEMO)
    for (const funcionario of comCaixa) {
      expect(depois.funcionarios.find((item) => item.id === funcionario.id)?.rolesIds).toContain(
        "caixa",
      )
    }
  })
})
