import { describe, expect, test } from "vitest"
import { pedidoDeTeste as pedido } from "../pedidos-de-teste"
import { pedidosNovos, textoAtualizadoHa } from "./ao-vivo"

const MS = 1000
const base = new Date(2026, 10, 13, 20, 30).getTime()

describe("textoAtualizadoHa", () => {
  test("até quatro segundos, diz agora", () => {
    expect(textoAtualizadoHa(base + 3 * MS, base)).toBe("Atualizado agora")
  })

  test("até um minuto, conta em segundos", () => {
    expect(textoAtualizadoHa(base + 12 * MS, base)).toBe("Atualizado há 12 s")
    expect(textoAtualizadoHa(base + 59 * MS, base)).toBe("Atualizado há 59 s")
  })

  test("a partir de um minuto, conta em minutos inteiros", () => {
    expect(textoAtualizadoHa(base + 60 * MS, base)).toBe("Atualizado há 1 min")
    expect(textoAtualizadoHa(base + 185 * MS, base)).toBe("Atualizado há 3 min")
  })

  test("sem nenhuma atualização ainda, não há texto", () => {
    expect(textoAtualizadoHa(base, null)).toBeNull()
  })
})

describe("pedidosNovos", () => {
  const A = pedido(1, new Date(2026, 10, 13, 20, 0), 50)
  const B = pedido(2, new Date(2026, 10, 13, 20, 10), 50)
  const C = { ...pedido(3, new Date(2026, 10, 13, 20, 20), 50), filialId: "centro" }

  test("na primeira leitura não há novidade: tudo já estava lá", () => {
    expect(pedidosNovos(null, [A, B])).toEqual([])
  })

  test("devolve só os pedidos que a leitura anterior não tinha", () => {
    const vistos = new Set([":1", ":2"])

    expect(pedidosNovos(vistos, [A, B, C]).map((pedido) => pedido.id)).toEqual([3])
  })

  test("a chave inclui a filial: o mesmo número em outra filial é outro pedido", () => {
    const vistos = new Set([":1", ":2"])
    const outraFilial = { ...A, filialId: "zona-sul" }

    expect(pedidosNovos(vistos, [A, outraFilial])).toHaveLength(1)
  })
})
