import { describe, expect, it } from "vitest"
import {
  acaoDisponivel,
  alternarAcao,
  alternarGrupo,
  grupoCompleto,
  marcarGrupo,
  quantasTelasEnxerga,
  resumoDoGrupo,
} from "./matriz"

describe("alternarAcao", () => {
  it("marcar ver numa tela sem permissão libera só o ver", () => {
    expect(alternarAcao({}, "pedidos", "ver")).toEqual({ pedidos: ["ver"] })
  })

  it("marcar editar liga o ver sozinho", () => {
    expect(alternarAcao({}, "pedidos", "editar")).toEqual({ pedidos: ["ver", "editar"] })
  })

  it("desmarcar editar mantém o ver e as outras ações", () => {
    const antes = { cardapio: ["ver" as const, "criar" as const, "editar" as const] }

    expect(alternarAcao(antes, "cardapio", "editar")).toEqual({ cardapio: ["ver", "criar"] })
  })

  it("desmarcar ver tira todas as ações da tela", () => {
    const antes = { cardapio: ["ver" as const, "criar" as const, "editar" as const] }

    expect(alternarAcao(antes, "cardapio", "ver")).toEqual({})
  })

  it("não mexe nas outras telas", () => {
    const antes = { pdv: ["ver" as const, "criar" as const] }

    expect(alternarAcao(antes, "pedidos", "ver")).toEqual({
      pdv: ["ver", "criar"],
      pedidos: ["ver"],
    })
  })

  it("ação que a tela não tem não faz nada", () => {
    expect(alternarAcao({ estoque: ["ver"] }, "estoque", "excluir")).toEqual({ estoque: ["ver"] })
  })

  it("não altera o objeto original", () => {
    const antes = { pdv: ["ver" as const] }

    alternarAcao(antes, "pdv", "criar")

    expect(antes).toEqual({ pdv: ["ver"] })
  })
})

describe("marcarGrupo", () => {
  it("dá todas as ações de todas as telas do grupo, e só delas", () => {
    const depois = marcarGrupo({ cardapio: ["ver"] }, "Abas do dashboard")

    expect(depois["aba:financeiro"]).toEqual(["ver"])
    expect(depois["aba:resumo"]).toEqual(["ver"])
    expect(depois.cardapio).toEqual(["ver"])
    expect(depois.pedidos).toBeUndefined()
  })

  it("no grupo Telas, libera todas as ações de cada tela", () => {
    const depois = marcarGrupo({}, "Telas")

    expect(depois.cardapio).toEqual(["ver", "criar", "editar", "excluir"])
    expect(depois.estoque).toEqual(["ver", "editar"])
    expect(depois["config:identidade"]).toBeUndefined()
  })
})

describe("acaoDisponivel", () => {
  it("o ver está sempre disponível", () => {
    expect(acaoDisponivel({}, "cardapio", "ver")).toBe(true)
  })

  it("criar, editar e excluir só ficam disponíveis com o ver liberado", () => {
    expect(acaoDisponivel({}, "cardapio", "criar")).toBe(false)
    expect(acaoDisponivel({ cardapio: ["ver"] }, "cardapio", "criar")).toBe(true)
    expect(acaoDisponivel({ cardapio: ["ver"] }, "cardapio", "excluir")).toBe(true)
  })

  it("o ver de outra tela não libera a ação desta", () => {
    expect(acaoDisponivel({ pdv: ["ver"] }, "cardapio", "editar")).toBe(false)
  })
})

describe("resumoDoGrupo", () => {
  it("conta as telas do grupo com o ver liberado e o total do grupo", () => {
    const resumo = resumoDoGrupo({ pdv: ["ver", "criar"], cardapio: ["ver"] }, "Telas")

    expect(resumo.liberadas).toBe(2)
    expect(resumo.total).toBe(19)
  })

  it("não conta telas de outro grupo", () => {
    expect(resumoDoGrupo({ "aba:financeiro": ["ver"] }, "Telas").liberadas).toBe(0)
  })

  it("sem permissão nenhuma, zero liberadas", () => {
    expect(resumoDoGrupo({}, "Abas do dashboard").liberadas).toBe(0)
  })
})

describe("grupoCompleto e alternarGrupo", () => {
  it("o grupo só está completo com todas as ações de todas as telas", () => {
    expect(grupoCompleto({}, "Abas do dashboard")).toBe(false)
    expect(grupoCompleto(marcarGrupo({}, "Abas do dashboard"), "Abas do dashboard")).toBe(true)
    expect(grupoCompleto({ pdv: ["ver"] }, "Telas")).toBe(false)
  })

  it("alternar um grupo incompleto marca tudo nele", () => {
    const depois = alternarGrupo({ pdv: ["ver"] }, "Telas")

    expect(grupoCompleto(depois, "Telas")).toBe(true)
  })

  it("alternar um grupo completo limpa só aquele grupo", () => {
    const antes = { ...marcarGrupo({}, "Telas"), "aba:financeiro": ["ver" as const] }

    const depois = alternarGrupo(antes, "Telas")

    expect(depois).toEqual({ "aba:financeiro": ["ver"] })
  })
})

describe("quantasTelasEnxerga", () => {
  it("conta só as telas do painel que o perfil pode ver", () => {
    const permissoes = {
      pdv: ["ver" as const],
      cardapio: ["ver" as const, "editar" as const],
      "aba:financeiro": ["ver" as const],
    }

    expect(quantasTelasEnxerga(permissoes)).toBe(2)
  })

  it("sem permissões, nenhuma", () => {
    expect(quantasTelasEnxerga({})).toBe(0)
  })
})
