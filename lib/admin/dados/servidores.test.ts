import "fake-indexeddb/auto"
import { clear, keys } from "idb-keyval"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { reiniciarServidores, servidorDa, servidorDo } from "./servidores"

const AGORA = new Date(2026, 10, 13, 20, 30)

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(AGORA)
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("servidorDa", () => {
  test("devolve o mesmo servidor para a mesma filial", () => {
    expect(servidorDa(filial("pizzaria-centro"))).toBe(servidorDa(filial("pizzaria-centro")))
  })

  test("filiais diferentes têm servidores diferentes", () => {
    expect(servidorDa(filial("pizzaria-centro"))).not.toBe(servidorDa(filial("pizzaria-zona-sul")))
  })

  test("a matriz guarda na chave do segmento e as outras na chave da própria filial", async () => {
    await servidorDa(filial("pizzaria-centro")).loja()
    await servidorDa(filial("pizzaria-zona-sul")).loja()
    await servidorDa(filial("pizzaria-burger-house")).loja()

    expect(await keys()).toEqual(
      expect.arrayContaining([
        "clickpedido-admin-dados:pizzaria",
        "clickpedido-admin-dados:pizzaria-zona-sul",
        "clickpedido-admin-dados:pizzaria-burger-house",
      ]),
    )
  })

  test("a filial negócio próprio abre com a loja e o cardápio dela", async () => {
    const base = await servidorDa(filial("pizzaria-burger-house")).base()

    expect(base.loja.nome).toBe("Burger House")
    expect(base.produtos.some((produto) => produto.id === "prod-bh-x-burger")).toBe(true)
    expect(base.pedidos.length).toBeGreaterThan(0)
  })

  test("a variação abre com produtos desligados e movimento menor que o da matriz", async () => {
    const matriz = await servidorDa(filial("pizzaria-centro")).base()
    const zonaSul = await servidorDa(filial("pizzaria-zona-sul")).base()

    expect(zonaSul.produtos.find((produto) => produto.id === "prod-quatro-queijos")?.ativo).toBe(
      false,
    )
    expect(matriz.produtos.find((produto) => produto.id === "prod-quatro-queijos")?.ativo).toBe(
      true,
    )
    expect(zonaSul.pedidos.length).toBeLessThan(matriz.pedidos.length)
  })
})

describe("servidorDo", () => {
  test("aponta para a matriz da loja", () => {
    expect(servidorDo("pizzaria")).toBe(servidorDa(filial("pizzaria-centro")))
  })

  test("loja sem filial cadastrada ainda tem servidor", () => {
    useRegistroDeFiliais.getState().usar([])

    expect(servidorDo("adega")).toBe(servidorDo("adega"))
  })
})

describe("reiniciarServidores", () => {
  test("esquece os servidores abertos", () => {
    const antes = servidorDa(filial("pizzaria-centro"))

    reiniciarServidores()

    expect(servidorDa(filial("pizzaria-centro"))).not.toBe(antes)
  })
})
