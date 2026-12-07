import { describe, expect, test } from "vitest"
import { validarMudanca } from "@/lib/acesso/trava"
import { SEGMENTOS_PAINEL } from "@/lib/admin/segmentos-painel"
import { filiaisDaLoja } from "@/lib/filiais/segmentos"
import { FUNCIONARIOS_DEMO, ROLES_DEMO } from "./equipe"
import { FILIAIS_DEMO } from "./filiais"

describe("equipe de demonstração", () => {
  test("tem os seis roles de exemplo, com o Dono protegido", () => {
    expect(ROLES_DEMO.map((role) => role.nome)).toEqual([
      "Dono",
      "Gerente",
      "Caixa",
      "Cozinha",
      "Garçom",
      "Entregador",
    ])
    expect(ROLES_DEMO.filter((role) => role.protegido).map((role) => role.id)).toEqual(["dono"])
  })

  test("cada loja tem seis funcionários e um Dono com todas as filiais", () => {
    for (const segmento of SEGMENTOS_PAINEL) {
      const daLoja = FUNCIONARIOS_DEMO.filter((funcionario) => funcionario.lojaId === segmento.id)
      expect(daLoja).toHaveLength(6)
      const dono = daLoja.find((funcionario) => funcionario.rolesIds.includes("dono"))
      expect(dono?.todasAsFiliais).toBe(true)
    }
  })

  test("todo role e toda filial citados existem", () => {
    const roles = new Set(ROLES_DEMO.map((role) => role.id))
    for (const funcionario of FUNCIONARIOS_DEMO) {
      for (const id of funcionario.rolesIds) expect(roles).toContain(id)
      const filiais = new Set(
        filiaisDaLoja(FILIAIS_DEMO, funcionario.lojaId).map((filial) => filial.id),
      )
      for (const id of funcionario.filiaisIds) expect(filiais).toContain(id)
    }
  })

  test("quem não é Dono nem Gerente enxerga uma filial só", () => {
    const restritos = FUNCIONARIOS_DEMO.filter((funcionario) => !funcionario.todasAsFiliais)

    expect(restritos.length).toBeGreaterThan(0)
    for (const funcionario of restritos) expect(funcionario.filiaisIds).toHaveLength(1)
  })

  test("os ids dos funcionários não se repetem", () => {
    const ids = FUNCIONARIOS_DEMO.map((funcionario) => funcionario.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  test("o estado de demonstração respeita as travas", () => {
    const estado = { roles: ROLES_DEMO, funcionarios: FUNCIONARIOS_DEMO }

    expect(validarMudanca(estado, estado, "pizzaria-dono")).toBeNull()
  })
})

describe("nomes da equipe de demonstração", () => {
  test("nenhum nome se repete entre as lojas", () => {
    const nomes = FUNCIONARIOS_DEMO.map((funcionario) => funcionario.nome)

    expect(new Set(nomes).size).toBe(nomes.length)
  })
})
