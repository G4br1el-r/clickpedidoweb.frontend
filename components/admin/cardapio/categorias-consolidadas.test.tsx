import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaCategorias } from "./pagina-categorias"

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const PRAZO_DA_TELA = 15_000

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

const servidor = (id: string) => servidorDa(filial(id))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        {children}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  )
}

async function abrir() {
  render(
    <Provedores>
      <PaginaCategorias />
    </Provedores>,
  )
  await screen.findByRole("region", { name: "Filial Zona Sul" }, { timeout: 8000 })
}

const secao = (nome: string) => within(screen.getByRole("region", { name: `Filial ${nome}` }))
const nomesDe = async (id: string) =>
  (await servidor(id).categorias.listar()).map((categoria) => categoria.nome)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "pizzaria" }, true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaCategorias consolidada", { timeout: PRAZO_DA_TELA }, () => {
  test("agrupa as categorias por filial, com o título de cada uma", async () => {
    await abrir()
    const titulos = screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent)
    expect(titulos).toEqual(["Centro", "Zona Sul", "Burger House"])
    expect(secao("Centro").getByRole("listitem", { name: "Monte a sua" })).toBeInTheDocument()
    expect(secao("Zona Sul").getByRole("listitem", { name: "Monte a sua" })).toBeInTheDocument()
    expect(
      secao("Burger House").getByRole("listitem", { name: "Hambúrgueres" }),
    ).toBeInTheDocument()
  })

  test("com uma filial escolhida, a lista não é agrupada", async () => {
    useFilialAtual.setState({ escolha: ZONA_SUL })
    render(
      <Provedores>
        <PaginaCategorias />
      </Provedores>,
    )
    await screen.findByRole("listitem", { name: "Monte a sua" }, { timeout: 8000 })
    expect(screen.queryByRole("region", { name: /^Filial / })).not.toBeInTheDocument()
    expect(screen.getAllByRole("listitem", { name: "Monte a sua" })).toHaveLength(1)
  })

  test("renomear grava só na filial da linha", async () => {
    const usuario = userEvent.setup()
    await abrir()
    const linha = within(secao("Zona Sul").getByRole("listitem", { name: "Monte a sua" }))
    const nome = linha.getByRole("textbox", { name: "Nome da categoria" })

    await usuario.clear(nome)
    await usuario.type(nome, "Monte a da Zona Sul{Enter}")
    expect(await screen.findByText("Categoria salva.")).toBeInTheDocument()

    expect(await nomesDe(ZONA_SUL)).toContain("Monte a da Zona Sul")
    expect(await nomesDe(CENTRO)).toContain("Monte a sua")
    expect(await nomesDe(CENTRO)).not.toContain("Monte a da Zona Sul")
  })

  test("a posição e o contador de produtos contam só a filial da categoria", async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.type(screen.getByLabelText("Nova categoria"), "Promoções")
    await usuario.click(screen.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(await screen.findByRole("option", { name: "Zona Sul" }))
    await usuario.click(screen.getByRole("button", { name: "Adicionar" }))

    const nova = within(await secao("Zona Sul").findByRole("listitem", { name: "Promoções" }))
    expect(nova.getByText("0 produtos")).toBeInTheDocument()
    const ultimaDoCentro = secao("Centro").getAllByRole("listitem").at(-1)
    expect(within(ultimaDoCentro as HTMLElement).queryByText("Promoções")).not.toBeInTheDocument()
  })

  test("reordenar só dentro da mesma filial", async () => {
    await abrir()
    const primeiraDaZonaSul = within(secao("Zona Sul").getAllByRole("listitem")[0])
    expect(primeiraDaZonaSul.getByRole("button", { name: "Subir" })).toBeDisabled()

    const ultimaDoCentro = within(secao("Centro").getAllByRole("listitem").at(-1) as HTMLElement)
    expect(ultimaDoCentro.getByRole("button", { name: "Descer" })).toBeDisabled()
  })

  test("subir uma categoria troca a ordem só na filial dela", async () => {
    const usuario = userEvent.setup()
    await abrir()
    const antesNoCentro = await nomesDe(CENTRO)
    const segundaDaZonaSul = within(secao("Zona Sul").getAllByRole("listitem")[1])

    await usuario.click(segundaDaZonaSul.getByRole("button", { name: "Subir" }))
    await vi.waitFor(async () => expect((await nomesDe(ZONA_SUL))[0]).not.toBe(antesNoCentro[0]))
    expect(await nomesDe(CENTRO)).toEqual(antesNoCentro)
  })

  test("criar categoria pede a filial e só habilita Adicionar depois de escolher", async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.type(screen.getByLabelText("Nova categoria"), "Promoções")
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled()

    await usuario.click(screen.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(await screen.findByRole("option", { name: "Zona Sul" }))
    await usuario.click(screen.getByRole("button", { name: "Adicionar" }))

    expect(
      await secao("Zona Sul").findByRole("listitem", { name: "Promoções" }),
    ).toBeInTheDocument()
    expect(await nomesDe(ZONA_SUL)).toContain("Promoções")
    expect(await nomesDe(CENTRO)).not.toContain("Promoções")
  })

  test("excluir uma categoria vazia tira só a da filial dela", async () => {
    const usuario = userEvent.setup()
    await servidor(ZONA_SUL).categorias.criar("Vazia")
    await servidor(CENTRO).categorias.criar("Vazia")
    await abrir()

    const linha = within(await secao("Zona Sul").findByRole("listitem", { name: "Vazia" }))
    await usuario.click(linha.getByRole("button", { name: "Excluir" }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir a categoria Vazia?" })).getByRole(
        "button",
        { name: "Sim, excluir" },
      ),
    )
    expect(await screen.findByText("Categoria excluída.")).toBeInTheDocument()

    expect(await nomesDe(ZONA_SUL)).not.toContain("Vazia")
    expect(await nomesDe(CENTRO)).toContain("Vazia")
  })

  test("com uma filial escolhida, criar não pergunta a filial", async () => {
    useFilialAtual.setState({ escolha: CENTRO })
    render(
      <Provedores>
        <PaginaCategorias />
      </Provedores>,
    )
    await screen.findByRole("listitem", { name: "Monte a sua" }, { timeout: 8000 })
    expect(screen.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled()
  })
})
