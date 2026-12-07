import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { servidorDa } from "@/lib/admin/dados/servidores"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { filialDeTeste } from "@/lib/filiais/filial-de-teste"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaMesas } from "./pagina-mesas"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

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

function telaGrande() {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta.includes("min-width"),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const [CENTRO, ZONA_SUL] = FILIAIS_DEMO
const centro = () => servidorDa(CENTRO)
const zonaSul = () => servidorDa(ZONA_SUL)

async function mesaComComanda(
  api: ReturnType<typeof centro>,
  numero: number,
  avulso: { nome: string; preco: number },
) {
  const mesa = await api.mesas.criar({ numero })
  await api.mesas.lancar({
    mesaId: mesa.id,
    enviarParaCozinha: false,
    itens: [{ avulso, quantidade: 1 }],
  })
  return mesa
}

async function abrir() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaMesas />
    </Provedores>,
  )
  await screen.findByRole("list", { name: "Mesas de Centro" }, { timeout: 8000 })
  return usuario
}

const grupo = (filial: string) => within(screen.getByRole("list", { name: `Mesas de ${filial}` }))
const cartao = (filial: string, numero: number) =>
  grupo(filial).getByRole("button", { name: new RegExp(`^Mesa ${numero}\\b`) })
const comanda = (numero: number) => within(screen.getByRole("dialog", { name: `Mesa ${numero}` }))

beforeEach(async () => {
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("PaginaMesas consolidada", { timeout: 15_000 }, () => {
  test("as mesas aparecem agrupadas por filial, cada grupo com o seu título", async () => {
    await mesaComComanda(centro(), 90, { nome: "Água", preco: 4 })
    await zonaSul().mesas.criar({ numero: 91 })
    await abrir()

    expect(screen.getByRole("heading", { name: "Centro" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Zona Sul" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Burger House" })).toBeInTheDocument()
    expect(cartao("Centro", 90)).toBeInTheDocument()
    expect(cartao("Zona Sul", 91)).toBeInTheDocument()
    expect(
      within(screen.getByRole("list", { name: "Mesas de Zona Sul" })).queryByRole("button", {
        name: /^Mesa 90\b/,
      }),
    ).not.toBeInTheDocument()
  })

  test("filial cujo segmento não tem mesas fica de fora", async () => {
    useRegistroDeFiliais.getState().usar([
      CENTRO,
      filialDeTeste("pizzaria-salao", {
        nome: "Salão",
        modo: "proprio",
        segmento: "salao",
        ordem: 2,
      }),
    ])
    await abrir()

    expect(screen.getByRole("heading", { name: "Centro" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Salão" })).not.toBeInTheDocument()
  })

  test("a comanda aberta é a da filial da mesa, mesmo com o mesmo número em outra filial", async () => {
    await mesaComComanda(centro(), 90, { nome: "Água", preco: 4 })
    await mesaComComanda(zonaSul(), 90, { nome: "Suco", preco: 9.5 })
    const usuario = await abrir()

    expect(cartao("Centro", 90)).toHaveTextContent("R$ 4,00")
    expect(cartao("Zona Sul", 90)).toHaveTextContent("R$ 9,50")

    await usuario.click(cartao("Zona Sul", 90))
    expect(await comanda(90).findByRole("listitem", { name: "Suco" })).toBeInTheDocument()
    expect(comanda(90).queryByRole("listitem", { name: "Água" })).not.toBeInTheDocument()
  })

  test("pedido de outra filial com o mesmo número não troca a comanda da mesa", async () => {
    await mesaComComanda(centro(), 90, { nome: "Água", preco: 4 })
    await mesaComComanda(zonaSul(), 90, { nome: "Suco", preco: 9.5 })
    const [daCentro] = await centro().pedidos.listar({ status: ["pronto"] })
    const listarDaZonaSul = zonaSul().pedidos.listar.bind(zonaSul().pedidos)
    vi.spyOn(zonaSul().pedidos, "listar").mockImplementation(async (filtro) => [
      ...(await listarDaZonaSul(filtro)),
      { ...daCentro, total: 99 },
    ])
    await abrir()

    expect(cartao("Centro", 90)).toHaveTextContent("R$ 4,00")
    expect(cartao("Zona Sul", 90)).toHaveTextContent("R$ 9,50")
  })

  test("mais um na comanda mexe só na filial da mesa", async () => {
    await mesaComComanda(centro(), 90, { nome: "Água", preco: 4 })
    await mesaComComanda(zonaSul(), 90, { nome: "Suco", preco: 9.5 })
    const usuario = await abrir()

    await usuario.click(cartao("Zona Sul", 90))
    const suco = within(await comanda(90).findByRole("listitem", { name: "Suco" }))
    await usuario.click(suco.getByRole("button", { name: "Mais um" }))

    await waitFor(async () => {
      const [pedido] = await zonaSul().pedidos.listar({ status: ["pronto"] })
      expect(pedido.total).toBe(19)
    })
    const [intocado] = await centro().pedidos.listar({ status: ["pronto"] })
    expect(intocado.total).toBe(4)
  })

  test("fechar a conta libera a mesa só na filial dela", async () => {
    await mesaComComanda(centro(), 90, { nome: "Água", preco: 4 })
    await mesaComComanda(zonaSul(), 90, { nome: "Suco", preco: 9.5 })
    const usuario = await abrir()

    await usuario.click(cartao("Zona Sul", 90))
    await usuario.click(await comanda(90).findByRole("button", { name: "Fechar conta" }))
    const fechar = within(screen.getByRole("dialog", { name: "Fechar a conta da mesa 90" }))
    await usuario.click(fechar.getByRole("radio", { name: "Pix" }))
    await usuario.click(fechar.getByRole("button", { name: /^Receber R\$\s9,50$/ }))

    await waitFor(() => expect(cartao("Zona Sul", 90)).toHaveTextContent("Livre"))
    expect(cartao("Centro", 90)).toHaveTextContent("Ocupada")
  })

  test("excluir uma mesa livre tira da filial dela e não de outra com o mesmo id", async () => {
    const usuario = await abrir()

    await usuario.click(cartao("Zona Sul", 8))
    await usuario.click(await comanda(8).findByRole("button", { name: "Excluir mesa" }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir a mesa 8?" })).getByRole("button", {
        name: "Excluir",
      }),
    )

    await waitFor(async () =>
      expect((await zonaSul().mesas.listar()).some((mesa) => mesa.id === "mesa-8")).toBe(false),
    )
    expect((await centro().mesas.listar()).some((mesa) => mesa.id === "mesa-8")).toBe(true)
  })

  test("nova mesa pergunta a filial e só habilita criar depois de escolher", async () => {
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Nova mesa" }))
    const janela = within(screen.getByRole("dialog", { name: "Nova mesa" }))
    await usuario.type(janela.getByRole("spinbutton", { name: "Número" }), "93")
    expect(janela.getByRole("button", { name: "Criar mesa" })).toBeDisabled()

    await usuario.click(janela.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(screen.getByRole("option", { name: "Zona Sul" }))
    await usuario.click(janela.getByRole("button", { name: "Criar mesa" }))

    expect(await screen.findByText("Mesa 93 criada.")).toBeInTheDocument()
    expect(await screen.findByRole("button", { name: /^Mesa 93\b/ })).toBeInTheDocument()
    expect((await zonaSul().mesas.listar()).some((mesa) => mesa.numero === 93)).toBe(true)
    expect((await centro().mesas.listar()).some((mesa) => mesa.numero === 93)).toBe(false)
  })

  test("nova mesa não oferece filial cujo segmento não tem mesas", async () => {
    useRegistroDeFiliais.getState().usar([
      CENTRO,
      ZONA_SUL,
      filialDeTeste("pizzaria-salao", {
        nome: "Salão",
        modo: "proprio",
        segmento: "salao",
        ordem: 3,
      }),
    ])
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Nova mesa" }))
    const janela = within(screen.getByRole("dialog", { name: "Nova mesa" }))

    await usuario.click(janela.getByRole("combobox", { name: "Em qual filial?" }))

    expect(screen.getAllByRole("option").map((opcao) => opcao.textContent)).toEqual([
      "Centro",
      "Zona Sul",
    ])
  })
})

describe("PaginaMesas com uma filial escolhida", { timeout: 15_000 }, () => {
  test("mostra só as mesas dela, sem título de grupo e sem perguntar a filial ao criar", async () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    await zonaSul().mesas.criar({ numero: 94 })
    telaGrande()
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <PaginaMesas />
      </Provedores>,
    )
    expect(
      await screen.findByRole("button", { name: /^Mesa 94\b/ }, { timeout: 8000 }),
    ).toBeVisible()
    expect(screen.queryByRole("heading", { name: "Zona Sul" })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Nova mesa" }))
    const janela = within(screen.getByRole("dialog", { name: "Nova mesa" }))
    expect(janela.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
  })
})
