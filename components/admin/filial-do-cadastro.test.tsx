import { act, render, renderHook, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import {
  EtiquetaDeFilial,
  SeletorDeFilialDoCadastro,
  useFilialDoCadastro,
} from "./filial-do-cadastro"

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

describe("EtiquetaDeFilial", () => {
  test("consolidado, mostra o nome da filial", () => {
    render(<EtiquetaDeFilial filialId="pizzaria-zona-sul" />)

    expect(screen.getByText("Zona Sul")).toBeInTheDocument()
  })

  test("com uma filial escolhida, não mostra nada", () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })

    render(<EtiquetaDeFilial filialId="pizzaria-zona-sul" />)

    expect(screen.queryByText("Zona Sul")).not.toBeInTheDocument()
  })

  test("filial desconhecida ou ausente não mostra nada", () => {
    const { container } = render(
      <>
        <EtiquetaDeFilial filialId="outra" />
        <EtiquetaDeFilial />
      </>,
    )

    expect(container).toBeEmptyDOMElement()
  })
})

describe("useFilialDoCadastro", () => {
  test("com uma filial escolhida, já usa ela e não precisa perguntar", () => {
    useFilialAtual.setState({ escolha: "pizzaria-burger-house" })

    const { result } = renderHook(() => useFilialDoCadastro())

    expect(result.current).toMatchObject({
      filialId: "pizzaria-burger-house",
      precisaEscolher: false,
      pronto: true,
    })
  })

  test("consolidado, pergunta a filial e só fica pronto depois de escolher", () => {
    const { result } = renderHook(() => useFilialDoCadastro())

    expect(result.current).toMatchObject({
      filialId: undefined,
      precisaEscolher: true,
      pronto: false,
    })

    act(() => result.current.escolher("pizzaria-zona-sul"))

    expect(result.current).toMatchObject({ filialId: "pizzaria-zona-sul", pronto: true })
  })

  test("a filial da linha editada já vem escolhida", () => {
    const { result } = renderHook(() => useFilialDoCadastro("pizzaria-centro"))

    expect(result.current).toMatchObject({ filialId: "pizzaria-centro", pronto: true })
  })

  test("com uma filial só na loja, nunca pergunta", () => {
    useSegmentoAtual.setState({ segmento: "farmacia" })

    const { result } = renderHook(() => useFilialDoCadastro())

    expect(result.current).toMatchObject({ filialId: "farmacia-matriz", precisaEscolher: false })
  })
})

describe("SeletorDeFilialDoCadastro", () => {
  test("com uma filial escolhida, não aparece", () => {
    useFilialAtual.setState({ escolha: "pizzaria-centro" })

    render(<SeletorDeFilialDoCadastro valor={undefined} aoMudar={() => {}} />)

    expect(screen.queryByText("Em qual filial?")).not.toBeInTheDocument()
  })

  test("consolidado, lista as filiais e avisa a escolhida", async () => {
    const usuario = userEvent.setup()
    const escolhidas: string[] = []
    render(<SeletorDeFilialDoCadastro valor={undefined} aoMudar={(id) => escolhidas.push(id)} />)

    await usuario.click(screen.getByRole("combobox", { name: "Em qual filial?" }))
    expect(screen.getAllByRole("option").map((opcao) => opcao.textContent)).toEqual([
      "Centro",
      "Zona Sul",
      "Burger House",
    ])
    await usuario.click(screen.getByRole("option", { name: "Zona Sul" }))

    expect(escolhidas).toEqual(["pizzaria-zona-sul"])
  })

  test("o filtro tira da lista as filiais que não servem para o cadastro", async () => {
    const usuario = userEvent.setup()
    render(
      <SeletorDeFilialDoCadastro
        valor={undefined}
        aoMudar={() => {}}
        servePara={(filial) => filial.segmento === "pizzaria"}
      />,
    )

    await usuario.click(screen.getByRole("combobox", { name: "Em qual filial?" }))

    expect(screen.queryByRole("option", { name: "Burger House" })).not.toBeInTheDocument()
  })
})
