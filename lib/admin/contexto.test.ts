import { describe, expect, test } from "vitest"
import {
  avisoDeAbasSoComFilial,
  mensagemAgoraVendo,
  mensagemAgoraVendoComo,
  subtituloDaLoja,
  titulosDasAbasSoComFilial,
} from "./contexto"

describe("mensagens de troca de contexto", () => {
  test("segmento ou filial: nome e detalhe", () => {
    expect(mensagemAgoraVendo("Drogaria Bem Estar", "Farmácia")).toBe(
      "Agora vendo Drogaria Bem Estar · Farmácia",
    )
  })

  test("ver como: nome e perfil", () => {
    expect(mensagemAgoraVendoComo("Rafael Ribeiro", "Caixa")).toBe(
      "Agora vendo como Rafael Ribeiro · Caixa",
    )
  })
})

describe("subtituloDaLoja", () => {
  test("consolidado mostra todas as filiais e quantas são", () => {
    expect(
      subtituloDaLoja({ consolidado: true, totalDeFiliais: 3, filial: null, segmento: "Pizzaria" }),
    ).toBe("Todas as filiais (3)")
  })

  test("com uma filial escolhida mostra o nome da filial", () => {
    expect(
      subtituloDaLoja({
        consolidado: false,
        totalDeFiliais: 3,
        filial: "Zona Sul",
        segmento: "Pizzaria",
      }),
    ).toBe("Zona Sul · Pizzaria")
  })

  test("sem filiais cadastradas mostra só o segmento", () => {
    expect(
      subtituloDaLoja({
        consolidado: false,
        totalDeFiliais: 1,
        filial: null,
        segmento: "Farmácia",
      }),
    ).toBe("Farmácia")
  })
})

describe("avisoDeAbasSoComFilial", () => {
  test("sem abas escondidas não há aviso", () => {
    expect(avisoDeAbasSoComFilial([])).toBeNull()
  })

  test("uma aba", () => {
    expect(avisoDeAbasSoComFilial(["Agenda"])).toBe("Agenda só aparece ao escolher uma filial")
  })

  test("duas abas", () => {
    expect(avisoDeAbasSoComFilial(["Agenda", "Pesagem"])).toBe(
      "Agenda e Pesagem só aparecem ao escolher uma filial",
    )
  })

  test("três abas", () => {
    expect(avisoDeAbasSoComFilial(["Agenda", "Farmácia", "Pesagem"])).toBe(
      "Agenda, Farmácia e Pesagem só aparecem ao escolher uma filial",
    )
  })
})

describe("titulosDasAbasSoComFilial", () => {
  test("abas do segmento que somem no consolidado", () => {
    expect(titulosDasAbasSoComFilial(["salao", "acougue"])).toEqual(["Agenda", "Pesagem"])
  })

  test("uma loja só de pizzaria não perde aba nenhuma", () => {
    expect(titulosDasAbasSoComFilial(["pizzaria"])).toEqual([])
  })
})
