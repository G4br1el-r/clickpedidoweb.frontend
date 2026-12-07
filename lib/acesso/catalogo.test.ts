import { describe, expect, it } from "vitest"
import { ABAS_DO_DASHBOARD } from "@/lib/admin/regras/dashboard/abas"
import { SECOES } from "@/lib/admin/secoes"
import { MODULOS_PAINEL } from "@/lib/admin/segmentos-painel"
import { buscarTela, idDaAba, idDaSecao, TELAS_DE_ACESSO } from "./catalogo"

describe("TELAS_DE_ACESSO", () => {
  it("toda tela do menu tem uma linha, com o título do menu", () => {
    for (const modulo of MODULOS_PAINEL) {
      expect(buscarTela(modulo.id)).toMatchObject({ id: modulo.id, grupo: "Telas" })
    }
  })

  it("toda seção de Configurações tem uma linha com ver e editar", () => {
    for (const secao of SECOES) {
      expect(buscarTela(idDaSecao(secao.id))).toMatchObject({
        titulo: secao.titulo,
        grupo: "Configurações",
        acoes: ["ver", "editar"],
      })
    }
  })

  it("toda aba do dashboard tem uma linha só com ver", () => {
    for (const aba of ABAS_DO_DASHBOARD) {
      expect(buscarTela(idDaAba(aba.id))).toMatchObject({
        titulo: aba.titulo,
        grupo: "Abas do dashboard",
        acoes: ["ver"],
      })
    }
  })

  it("os ids não se repetem e toda linha tem ver", () => {
    const ids = TELAS_DE_ACESSO.map((tela) => tela.id)

    expect(new Set(ids).size).toBe(ids.length)
    for (const tela of TELAS_DE_ACESSO) expect(tela.acoes).toContain("ver")
  })

  it("as ações vêm na ordem ver, criar, editar, excluir", () => {
    const ordem = ["ver", "criar", "editar", "excluir"]
    for (const tela of TELAS_DE_ACESSO) {
      const posicoes = tela.acoes.map((acao) => ordem.indexOf(acao))
      expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b))
    }
  })

  it("cada tela só oferece o que faz sentido nela", () => {
    expect(buscarTela("estoque")?.acoes).toEqual(["ver", "editar"])
    expect(buscarTela("pdv")?.acoes).toEqual(["ver", "criar"])
    expect(buscarTela("cardapio")?.acoes).toEqual(["ver", "criar", "editar", "excluir"])
    expect(buscarTela("pedidos")?.acoes).toEqual(["ver", "editar", "excluir"])
    expect(buscarTela("filiais")?.acoes).toEqual(["ver", "criar", "editar"])
    expect(buscarTela("controlados")?.acoes).toEqual(["ver"])
  })

  it("agrupa na ordem Telas, Configurações e Abas do dashboard", () => {
    const grupos = TELAS_DE_ACESSO.map((tela) => tela.grupo)

    expect([...new Set(grupos)]).toEqual(["Telas", "Configurações", "Abas do dashboard"])
  })

  it("tela desconhecida não existe no catálogo", () => {
    expect(buscarTela("clientes")).toBeUndefined()
  })
})
