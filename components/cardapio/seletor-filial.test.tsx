import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Toaster } from "sonner"
import { beforeEach, describe, expect, test } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { useSacola } from "@/lib/sacola"
import { SeletorFilial } from "./seletor-filial"

const pizza = {
  produtoId: "calabresa",
  nome: "Calabresa",
  imagem: { src: "/calabresa.jpg", width: 1, height: 1 },
  precoUnitario: 46,
  quantidade: 1,
  resumo: [],
}

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useLojaAtual.setState({ ...useLojaAtual.getInitialState(), hidratada: true }, true)
  useFilialDaVitrine.setState({ ...useFilialDaVitrine.getInitialState(), hidratada: true }, true)
  useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-centro")
  useSacola.setState({ ...useSacola.getInitialState(), hidratada: true }, true)
})

async function abrirMenu() {
  const usuario = userEvent.setup()
  render(
    <>
      <SeletorFilial />
      <Toaster />
    </>,
  )
  await usuario.click(screen.getByRole("button", { name: "Filial: Centro" }))
  return usuario
}

describe("SeletorFilial", () => {
  test("a loja com uma filial só não mostra o seletor", () => {
    useLojaAtual.setState({ id: "drogaria-bem-estar" })
    render(<SeletorFilial />)
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  test("lista as filiais ativas, com o segmento de cada uma, e marca a atual", async () => {
    await abrirMenu()
    expect(screen.getAllByRole("menuitemradio").map((opcao) => opcao.textContent)).toEqual([
      "CentroPizzaria",
      "Zona SulPizzaria",
      "Burger HouseLanchonete",
    ])
    expect(screen.getByRole("menuitemradio", { name: /Centro/ })).toBeChecked()
  })

  test("filial desativada no painel sai da lista", async () => {
    useRegistroDeFiliais.getState().alternar("pizzaria-zona-sul")
    await abrirMenu()
    expect(screen.queryByRole("menuitemradio", { name: /Zona Sul/ })).not.toBeInTheDocument()
  })

  test("com a sacola vazia, troca a filial na hora", async () => {
    const usuario = await abrirMenu()
    await usuario.click(screen.getByRole("menuitemradio", { name: /Burger House/ }))
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ pizzaria: "pizzaria-burger-house" })
    expect(screen.getByRole("button", { name: "Filial: Burger House" })).toBeInTheDocument()
  })

  test("com itens na sacola, avisa que a sacola é de uma filial só; cancelar mantém tudo", async () => {
    useSacola.getState().adicionar(pizza)
    const usuario = await abrirMenu()
    await usuario.click(screen.getByRole("menuitemradio", { name: /Zona Sul/ }))
    const aviso = await screen.findByRole("alertdialog", { name: "Trocar para Zona Sul?" })
    expect(
      within(aviso).getByText(
        "A sacola é de uma filial só: 1 item da filial Centro sai da sacola.",
      ),
    ).toBeInTheDocument()

    await usuario.click(within(aviso).getByRole("button", { name: "Continuar na filial Centro" }))
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ pizzaria: "pizzaria-centro" })
    expect(useSacola.getState().itens).toHaveLength(1)
  })

  test("confirmar esvazia a sacola e troca a filial", async () => {
    useSacola.getState().adicionar(pizza)
    const usuario = await abrirMenu()
    await usuario.click(screen.getByRole("menuitemradio", { name: /Zona Sul/ }))
    const aviso = await screen.findByRole("alertdialog")
    await usuario.click(within(aviso).getByRole("button", { name: "Esvaziar e trocar" }))
    expect(useFilialDaVitrine.getState().escolhas).toEqual({ pizzaria: "pizzaria-zona-sul" })
    expect(useSacola.getState().itens).toEqual([])
  })

  test("o botão diz qual é a filial e que dá para trocar", () => {
    render(<SeletorFilial />)
    expect(screen.getByRole("button", { name: "Filial: Centro" })).toHaveTextContent(
      "Filial Centro · trocar",
    )
  })

  test("ao trocar a filial, avisa com um toast", async () => {
    const usuario = await abrirMenu()
    await usuario.click(screen.getByRole("menuitemradio", { name: /Zona Sul/ }))
    expect(await screen.findByText("Filial trocada para Zona Sul")).toBeInTheDocument()
  })

  test("sem filial escolhida, o botão convida a escolher", () => {
    useFilialDaVitrine.setState({ escolhas: {} })
    render(<SeletorFilial />)
    expect(screen.getByRole("button", { name: "Escolher filial" })).toBeInTheDocument()
  })
})
