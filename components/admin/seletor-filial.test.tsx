import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PainelToaster } from "./painel-toaster"
import { SeletorFilial } from "./seletor-filial"

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

describe("SeletorFilial", () => {
  test("loja com uma filial só não mostra o seletor", () => {
    useSegmentoAtual.setState({ segmento: "farmacia" })

    render(<SeletorFilial />)

    expect(screen.queryByRole("button", { name: /filial/i })).not.toBeInTheDocument()
  })

  test("abre mostrando todas as filiais", () => {
    render(<SeletorFilial />)

    expect(screen.getByRole("button", { name: "Filial: Todas as filiais" })).toBeInTheDocument()
  })

  test("lista todas as filiais e cada uma da loja, com o segmento dela", async () => {
    const usuario = userEvent.setup()
    render(<SeletorFilial />)

    await usuario.click(screen.getByRole("button", { name: /filial:/i }))

    expect(screen.getAllByRole("menuitemradio").map((opcao) => opcao.textContent)).toEqual([
      "Todas as filiais3 filiais",
      "CentroPizzaria",
      "Zona SulPizzaria",
      "Burger HouseLanchonete",
    ])
    expect(screen.getByRole("menuitemradio", { name: /todas as filiais/i })).toBeChecked()
  })

  test("escolher uma filial guarda a escolha e mostra o nome dela", async () => {
    const usuario = userEvent.setup()
    render(<SeletorFilial />)

    await usuario.click(screen.getByRole("button", { name: /filial:/i }))
    await usuario.click(screen.getByRole("menuitemradio", { name: /zona sul/i }))

    expect(useFilialAtual.getState().escolha).toBe("pizzaria-zona-sul")
    expect(screen.getByRole("button", { name: "Filial: Zona Sul" })).toBeInTheDocument()
  })

  test("com uma filial escolhida, o menu continua listando todas as filiais da loja", async () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    const usuario = userEvent.setup()
    render(<SeletorFilial />)

    await usuario.click(screen.getByRole("button", { name: "Filial: Zona Sul" }))

    expect(screen.getAllByRole("menuitemradio").map((opcao) => opcao.textContent)).toEqual([
      "Todas as filiais3 filiais",
      "CentroPizzaria",
      "Zona SulPizzaria",
      "Burger HouseLanchonete",
    ])
    expect(screen.getByRole("menuitemradio", { name: /zona sul/i })).toBeChecked()
  })

  test("voltar para todas as filiais", async () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    const usuario = userEvent.setup()
    render(<SeletorFilial />)

    await usuario.click(screen.getByRole("button", { name: "Filial: Zona Sul" }))
    await usuario.click(screen.getByRole("menuitemradio", { name: /todas as filiais/i }))

    expect(useFilialAtual.getState().escolha).toBe("todas")
  })

  test("trocar de loja mostra as filiais da nova loja e volta para todas", async () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    const { rerender } = render(<SeletorFilial />)

    useSegmentoAtual.setState({ segmento: "adega" })
    rerender(<SeletorFilial />)

    expect(screen.getByRole("button", { name: "Filial: Todas as filiais" })).toBeInTheDocument()
  })

  test("filial desativada não aparece na lista", async () => {
    useRegistroDeFiliais
      .getState()
      .usar(
        FILIAIS_DEMO.map((filial) =>
          filial.id === "pizzaria-zona-sul" ? { ...filial, ativa: false } : filial,
        ),
      )
    const usuario = userEvent.setup()
    render(<SeletorFilial />)

    await usuario.click(screen.getByRole("button", { name: /filial:/i }))

    expect(screen.queryByRole("menuitemradio", { name: /zona sul/i })).not.toBeInTheDocument()
  })

  test("trocar de filial avisa onde você está e dá para desfazer", async () => {
    const usuario = userEvent.setup()
    render(
      <>
        <SeletorFilial />
        <PainelToaster />
      </>,
    )

    await usuario.click(screen.getByRole("button", { name: /filial:/i }))
    await usuario.click(screen.getByRole("menuitemradio", { name: /zona sul/i }))

    expect(await screen.findByText("Agora vendo Zona Sul · Pizzaria")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    expect(useFilialAtual.getState().escolha).toBe("todas")
  })
})
