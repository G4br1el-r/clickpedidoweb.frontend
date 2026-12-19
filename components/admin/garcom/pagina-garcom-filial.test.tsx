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
import { useGarcom } from "@/lib/admin/garcom"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaGarcom } from "./pagina-garcom"

vi.mock("react-to-print", () => ({ useReactToPrint: () => () => {} }))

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

async function abrirNa(filialId: string) {
  useFilialAtual.setState({ escolha: filialId })
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaGarcom />
    </Provedores>,
  )
  const catalogo = await screen.findByRole("list", { name: "Produtos" }, { timeout: 8000 })
  await within(catalogo).findAllByRole("listitem")
  return { usuario, catalogo: within(catalogo) }
}

beforeEach(async () => {
  await clear()
  localStorage.clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useGarcom.setState(useGarcom.getInitialState(), true)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("PaginaGarcom com uma filial ativa", { timeout: 15_000 }, () => {
  test("o catálogo da Zona Sul não traz o produto desligado nela", async () => {
    const { catalogo } = await abrirNa("pizzaria-zona-sul")

    expect(catalogo.queryByText("Quatro Queijos Nobres")).not.toBeInTheDocument()
  })

  test("o catálogo do Centro traz o produto que a Zona Sul desligou", async () => {
    const { catalogo } = await abrirNa("pizzaria-centro")

    expect(catalogo.getByText("Quatro Queijos Nobres")).toBeInTheDocument()
  })

  test("a rodada lançada vai para a comanda da filial ativa, e não para a de outra", async () => {
    const mesaNaZona = await servidorDa(ZONA_SUL).mesas.criar({ numero: 77 })
    await servidorDa(CENTRO).mesas.criar({ numero: 77 })
    const { usuario, catalogo } = await abrirNa("pizzaria-zona-sul")

    await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
    await usuario.click(await screen.findByRole("button", { name: /^Abrir Mesa 77\b/ }))
    const simples = (await servidorDa(ZONA_SUL).produtos.listar()).find(
      (produto) => produto.grupos.length === 0 && produto.ativo && produto.disponivel,
    )
    const cartao = catalogo
      .getByText(simples?.nome ?? "", { exact: false, selector: "span" })
      .closest("button")
    if (!cartao) throw new Error("Cartão do produto não encontrado")
    await usuario.click(cartao)
    await usuario.click(
      within(screen.getByRole("region", { name: "Bandeja" })).getByRole("button", {
        name: "Lançar na mesa",
      }),
    )

    expect(await screen.findByText("Mesa 77: lançado na comanda.")).toBeInTheDocument()
    await waitFor(async () => {
      const mesas = await servidorDa(ZONA_SUL).mesas.listar()
      expect(mesas.find((mesa) => mesa.id === mesaNaZona.id)?.status).toBe("ocupada")
    })
    const mesasDoCentro = await servidorDa(CENTRO).mesas.listar()
    expect(mesasDoCentro.find((mesa) => mesa.numero === 77)?.status).toBe("livre")
  })
})
