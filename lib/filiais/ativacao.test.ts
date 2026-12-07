import { describe, expect, it } from "vitest"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { MENSAGEM_ULTIMA_ATIVA, motivoDeNaoDesativar } from "./ativacao"

describe("motivoDeNaoDesativar", () => {
  it("recusa desativar a única filial ativa da loja", () => {
    const unica = FILIAIS_DEMO.filter((filial) => filial.lojaId === "pizzaria").map(
      (filial, i) => ({
        ...filial,
        ativa: i === 0,
      }),
    )

    expect(motivoDeNaoDesativar(unica, unica[0].id)).toBe(MENSAGEM_ULTIMA_ATIVA)
  })

  it("deixa desativar quando sobra outra ativa na mesma loja", () => {
    const pizzaria = FILIAIS_DEMO.filter((filial) => filial.lojaId === "pizzaria")

    expect(pizzaria.length).toBeGreaterThan(1)
    expect(motivoDeNaoDesativar(pizzaria, pizzaria[0].id)).toBeNull()
  })

  it("filial inativa pode ser reativada", () => {
    const inativa = FILIAIS_DEMO.map((filial, i) => ({ ...filial, ativa: i !== 0 }))

    expect(motivoDeNaoDesativar(inativa, inativa[0].id)).toBeNull()
  })

  it("filial que não existe não tem motivo para recusar", () => {
    expect(motivoDeNaoDesativar(FILIAIS_DEMO, "nao-existe")).toBeNull()
  })
})
