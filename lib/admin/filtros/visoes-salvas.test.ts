import { renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, test } from "vitest"
import { useVisoesSalvas, useVisoesSalvasCarregadas } from "./visoes-salvas"

const CHAVE = "clickpedido-admin-visoes-salvas"

beforeEach(() => {
  localStorage.clear()
  useVisoesSalvas.setState(useVisoesSalvas.getInitialState(), true)
})

describe("useVisoesSalvas", () => {
  test("começa sem visões", () => {
    expect(useVisoesSalvas.getState().porTela).toEqual({})
  })

  test("salva a visão da tela com o nome e só os campos preenchidos", () => {
    useVisoesSalvas.getState().salvar("pedidos", "Entregas canceladas", {
      status: ["cancelado"],
      canal: ["entrega"],
      pagamento: [],
    })

    expect(useVisoesSalvas.getState().porTela.pedidos).toEqual([
      {
        id: "entregas canceladas",
        nome: "Entregas canceladas",
        valores: { status: ["cancelado"], canal: ["entrega"] },
      },
    ])
  })

  test("salvar com um nome que já existe troca os valores daquela visão", () => {
    const { salvar } = useVisoesSalvas.getState()
    salvar("pedidos", "Minha visão", { status: ["recebido"] })
    salvar("pedidos", "  minha VISÃO ", { status: ["pronto"] })

    expect(useVisoesSalvas.getState().porTela.pedidos).toEqual([
      { id: "minha visao", nome: "minha VISÃO", valores: { status: ["pronto"] } },
    ])
  })

  test("trocar uma visão mantém as outras no lugar", () => {
    const { salvar } = useVisoesSalvas.getState()
    salvar("pedidos", "A", { status: ["recebido"] })
    salvar("pedidos", "B", { status: ["pronto"] })
    salvar("pedidos", "A", { status: ["cancelado"] })

    expect(useVisoesSalvas.getState().porTela.pedidos).toEqual([
      { id: "a", nome: "A", valores: { status: ["cancelado"] } },
      { id: "b", nome: "B", valores: { status: ["pronto"] } },
    ])
  })

  test("nome em branco não salva", () => {
    useVisoesSalvas.getState().salvar("pedidos", "   ", { status: ["recebido"] })

    expect(useVisoesSalvas.getState().porTela).toEqual({})
  })

  test("cada tela guarda as suas visões", () => {
    const { salvar } = useVisoesSalvas.getState()
    salvar("pedidos", "A", { status: ["recebido"] })
    salvar("cardapio", "B", { situacao: ["esgotado"] })

    expect(Object.keys(useVisoesSalvas.getState().porTela)).toEqual(["pedidos", "cardapio"])
  })

  test("excluir tira só a visão escolhida", () => {
    const { salvar } = useVisoesSalvas.getState()
    salvar("pedidos", "A", { status: ["recebido"] })
    salvar("pedidos", "B", { status: ["pronto"] })
    useVisoesSalvas.getState().excluir("pedidos", "a")

    expect(useVisoesSalvas.getState().porTela.pedidos.map((visao) => visao.nome)).toEqual(["B"])
  })

  test("excluir numa tela sem visões não quebra", () => {
    useVisoesSalvas.getState().excluir("pedidos", "a")

    expect(useVisoesSalvas.getState().porTela).toEqual({ pedidos: [] })
  })

  test("as visões ficam guardadas neste aparelho e voltam ao recarregar", async () => {
    useVisoesSalvas.getState().salvar("pedidos", "A", { status: ["recebido"] })
    const guardado = localStorage.getItem(CHAVE)
    useVisoesSalvas.setState(useVisoesSalvas.getInitialState(), true)
    localStorage.setItem(CHAVE, guardado ?? "")

    await useVisoesSalvas.persist.rehydrate()

    expect(useVisoesSalvas.getState().porTela.pedidos).toHaveLength(1)
  })

  test("o hook de carga traz as visões guardadas ao abrir a tela", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({
        state: { porTela: { pedidos: [{ id: "a", nome: "A", valores: { status: ["pronto"] } }] } },
        version: 1,
      }),
    )

    renderHook(() => useVisoesSalvasCarregadas())

    await waitFor(() => expect(useVisoesSalvas.getState().porTela.pedidos).toHaveLength(1))
  })
})
