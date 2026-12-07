import { describe, expect, it } from "vitest"
import { destinoDoRedirecionamento, primeiraTelaPermitida } from "./navegacao"

describe("primeiraTelaPermitida", () => {
  it("é a primeira tela do menu que o usuário pode ver", () => {
    const tela = primeiraTelaPermitida({ pedidos: ["ver"], pdv: ["ver", "criar"] }, ["pizzaria"])

    expect(tela?.id).toBe("pdv")
    expect(tela?.href).toBe("/admin/pdv")
  })

  it("segue a ordem do menu, e não a ordem das permissões", () => {
    const tela = primeiraTelaPermitida({ loja: ["ver"], "visao-geral": ["ver"] }, ["pizzaria"])

    expect(tela?.id).toBe("visao-geral")
  })

  it("ignora a tela que o segmento não tem", () => {
    const tela = primeiraTelaPermitida({ agendamentos: ["ver"], pedidos: ["ver"] }, ["pizzaria"])

    expect(tela?.id).toBe("pedidos")
  })

  it("vale a tela de qualquer segmento em escopo", () => {
    const tela = primeiraTelaPermitida({ agendamentos: ["ver"] }, ["pizzaria", "salao"])

    expect(tela?.id).toBe("agendamentos")
  })

  it("sem nenhuma tela permitida, devolve nada", () => {
    expect(primeiraTelaPermitida({}, ["pizzaria"])).toBeNull()
    expect(primeiraTelaPermitida({ "aba:financeiro": ["ver"] }, ["pizzaria"])).toBeNull()
  })
})

describe("destinoDoRedirecionamento", () => {
  it("quem não vê a visão geral vai para a primeira tela permitida", () => {
    const destino = destinoDoRedirecionamento("visao-geral", { pdv: ["ver"] }, ["pizzaria"])

    expect(destino?.href).toBe("/admin/pdv")
  })

  it("quem vê a visão geral fica nela", () => {
    expect(
      destinoDoRedirecionamento("visao-geral", { "visao-geral": ["ver"] }, ["pizzaria"]),
    ).toBeNull()
  })

  it("outros módulos sem acesso não redirecionam: mostram o aviso", () => {
    expect(destinoDoRedirecionamento("pedidos", { pdv: ["ver"] }, ["pizzaria"])).toBeNull()
  })
})
