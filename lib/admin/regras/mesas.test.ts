import { describe, expect, test } from "vitest"
import type { Mesa, Pedido } from "../dados/tipos"
import { agruparMesas, estadoDaMesa, tituloDoCartao } from "./mesas"

const mesa = (status: Mesa["status"]) => ({ status }) as Mesa
const comanda = (status: Pedido["status"]) => ({ status }) as Pedido

describe("estadoDaMesa", () => {
  test("mesa sem gente está livre e fica apagada", () => {
    expect(estadoDaMesa(mesa("livre"), undefined)).toEqual({ rotulo: "Livre", tom: "fim" })
  })

  test("com rodada nova ou em preparo, a mesa está esperando a cozinha", () => {
    expect(estadoDaMesa(mesa("ocupada"), comanda("recebido"))).toEqual({
      rotulo: "Na cozinha",
      tom: "preparo",
    })
    expect(estadoDaMesa(mesa("ocupada"), comanda("em-preparo")).rotulo).toBe("Na cozinha")
  })

  test("ocupada com tudo servido, ou sem comanda ainda, é só ocupada", () => {
    expect(estadoDaMesa(mesa("ocupada"), comanda("pronto"))).toEqual({
      rotulo: "Ocupada",
      tom: "caminho",
    })
    expect(estadoDaMesa(mesa("ocupada"), undefined).rotulo).toBe("Ocupada")
  })

  test("com várias comandas, basta uma esperar a cozinha para a mesa estar na cozinha", () => {
    expect(estadoDaMesa(mesa("ocupada"), [comanda("pronto"), comanda("em-preparo")]).rotulo).toBe(
      "Na cozinha",
    )
    expect(estadoDaMesa(mesa("ocupada"), [comanda("pronto"), comanda("pronto")]).rotulo).toBe(
      "Ocupada",
    )
    expect(estadoDaMesa(mesa("livre"), []).rotulo).toBe("Livre")
  })
})

describe("agruparMesas", () => {
  const m = (numero: number, extra: Partial<Mesa> = {}) =>
    ({ id: `mesa-${numero}`, numero, ...extra }) as Mesa

  test("mesa solta é um cartão com ela mesma", () => {
    expect(
      agruparMesas([m(2), m(1)]).map(({ principal, membros }) => [
        principal.numero,
        membros.length,
      ]),
    ).toEqual([
      [1, 1],
      [2, 1],
    ])
  })

  test("as mesas do mesmo grupo viram um cartão, na mesa de menor número", () => {
    const grupos = agruparMesas([
      m(6, { grupoId: "g" }),
      m(1),
      m(4, { grupoId: "g" }),
      m(5, { grupoId: "g" }),
    ])

    expect(
      grupos.map(({ principal, membros }) => [principal.numero, membros.map((x) => x.numero)]),
    ).toEqual([
      [1, [1]],
      [4, [4, 5, 6]],
    ])
  })

  test("o mesmo grupoId em filiais diferentes não se mistura", () => {
    const grupos = agruparMesas([
      m(1, { grupoId: "g", filialId: "a" }),
      m(2, { grupoId: "g", filialId: "a" }),
      m(1, { grupoId: "g", filialId: "b" }),
    ])

    expect(grupos.map(({ membros }) => membros.length)).toEqual([2, 1])
  })
})

describe("tituloDoCartao", () => {
  const m = (numero: number) => ({ id: `mesa-${numero}`, numero }) as Mesa

  test("mesa solta é 'Mesa N' e grupo é 'Mesas 4+5+6'", () => {
    expect(tituloDoCartao({ principal: m(4), membros: [m(4)] })).toBe("Mesa 4")
    expect(tituloDoCartao({ principal: m(4), membros: [m(6), m(4), m(5)] })).toBe("Mesas 4+5+6")
  })
})
