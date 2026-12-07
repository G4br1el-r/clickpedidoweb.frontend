import "fake-indexeddb/auto"
import { clear } from "idb-keyval"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { gravarFilial } from "./filiais"
import { reiniciarServidores, servidorDa } from "./servidores"

const DADOS = {
  nome: "Zona Norte",
  modo: "variacao" as const,
  segmento: "pizzaria" as const,
  endereco: "Rua das Palmeiras, 50",
  telefone: "12991112233",
  taxaEntregaPadrao: 7,
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("gravarFilial", () => {
  test("uma filial nova entra no registro, no fim da loja, e abre com os dados informados", async () => {
    const filial = await gravarFilial("pizzaria", DADOS)

    expect(filial).toMatchObject({ id: "pizzaria-zona-norte", ordem: 4, ativa: true })
    const guardadas = useRegistroDeFiliais.getState().filiais
    expect(guardadas.at(-1)?.id).toBe("pizzaria-zona-norte")
    const loja = await servidorDa(filial).loja()
    expect(loja).toMatchObject({
      nome: "Casa da Pizza",
      endereco: "Rua das Palmeiras, 50",
      whatsapp: "12991112233",
      taxaEntregaPadrao: 7,
    })
  }, 20_000)

  test("editar muda o registro e a loja da filial, sem trocar o modo nem o segmento", async () => {
    const [, zonaSul] = FILIAIS_DEMO.filter((filial) => filial.lojaId === "pizzaria")

    await gravarFilial(
      "pizzaria",
      { ...DADOS, nome: "Zona Sul Nova", modo: "proprio", segmento: "adega" },
      zonaSul,
    )

    const editada = useRegistroDeFiliais.getState().filiais.find((item) => item.id === zonaSul.id)
    expect(editada).toMatchObject({
      nome: "Zona Sul Nova",
      endereco: "Rua das Palmeiras, 50",
      modo: "variacao",
      segmento: "pizzaria",
    })
    expect(editada?.produtosOcultos).toEqual(zonaSul.produtosOcultos)
    const loja = await servidorDa(zonaSul).loja()
    expect(loja).toMatchObject({ endereco: "Rua das Palmeiras, 50", taxaEntregaPadrao: 7 })
  }, 20_000)

  test("negócio próprio leva o nome da filial para a loja", async () => {
    const filial = await gravarFilial("pizzaria", {
      ...DADOS,
      nome: "Pastelaria Central",
      modo: "proprio",
      segmento: "lanchonete",
    })

    expect((await servidorDa(filial).loja()).nome).toBe("Pastelaria Central")
  }, 20_000)

  test("renomear um negócio próprio renomeia a loja dele", async () => {
    const burger = FILIAIS_DEMO.find((filial) => filial.id === "pizzaria-burger-house")
    if (!burger) throw new Error("A demonstração precisa ter a Burger House")

    await gravarFilial("pizzaria", { ...DADOS, nome: "Burger House Sul" }, burger)

    expect((await servidorDa(burger).loja()).nome).toBe("Burger House Sul")
  }, 20_000)
})
