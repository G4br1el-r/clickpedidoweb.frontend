import { beforeEach, describe, expect, test } from "vitest"
import { useExibicaoDePedidos } from "./exibicao-de-pedidos"

beforeEach(() => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
})

describe("useExibicaoDePedidos", () => {
  test("começa em cards, rolando na tela normal, paginando na televisão e 90 s para os prontos", () => {
    const estado = useExibicaoDePedidos.getState()

    expect(estado.visao).toBe("cards")
    expect(estado.modoDaTela).toBe("rolar")
    expect(estado.modoDaTv).toBe("paginar")
    expect(estado.segundosDosProntos).toBe(90)
    expect(estado.passarSozinho).toBe(false)
  })

  test("o modo da televisão e o da tela normal são escolhidos separados", () => {
    useExibicaoDePedidos.getState().escolherModo(true, "junto")

    expect(useExibicaoDePedidos.getState().modoDaTv).toBe("junto")
    expect(useExibicaoDePedidos.getState().modoDaTela).toBe("rolar")
  })

  test("as escolhas ficam guardadas neste aparelho e voltam ao reabrir", async () => {
    const estado = useExibicaoDePedidos.getState()
    estado.escolherVisao("tabela")
    estado.escolherSegundosDosProntos(120)
    estado.passarSozinhoLigado(true)

    const bruto = localStorage.getItem("clickpedido-admin-exibicao-de-pedidos") ?? "{}"
    expect(JSON.parse(bruto).state).toMatchObject({
      visao: "tabela",
      segundosDosProntos: 120,
      passarSozinho: true,
    })

    useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
    localStorage.setItem("clickpedido-admin-exibicao-de-pedidos", bruto)
    await useExibicaoDePedidos.persist.rehydrate()
    expect(useExibicaoDePedidos.getState().visao).toBe("tabela")
  })
})
