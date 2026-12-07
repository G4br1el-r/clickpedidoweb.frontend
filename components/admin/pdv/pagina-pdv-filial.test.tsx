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
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaPdv } from "./pagina-pdv"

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
      <PaginaPdv />
    </Provedores>,
  )
  const catalogo = await screen.findByRole("list", { name: "Produtos" }, { timeout: 8000 })
  await within(catalogo).findAllByRole("listitem")
  return { usuario, catalogo: within(catalogo) }
}

const caixa = () => within(screen.getByRole("region", { name: "Venda" }))

const MOMENTO_FIXO = "2026-11-13T20:30:00-03:00"

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(MOMENTO_FIXO))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("PaginaPdv com uma filial ativa", { timeout: 15_000 }, () => {
  test("o catálogo da Zona Sul não traz o produto desligado nela", async () => {
    const { catalogo } = await abrirNa("pizzaria-zona-sul")

    expect(catalogo.queryByText("Quatro Queijos Nobres")).not.toBeInTheDocument()
  })

  test("o catálogo do Centro traz o produto que a Zona Sul desligou", async () => {
    const { catalogo } = await abrirNa("pizzaria-centro")

    expect(catalogo.getByText("Quatro Queijos Nobres")).toBeInTheDocument()
  })

  test("a venda finalizada fica só na filial ativa", async () => {
    const { usuario } = await abrirNa("pizzaria-zona-sul")
    await usuario.click(screen.getByRole("button", { name: "Lançar item avulso" }))
    await usuario.type(screen.getByRole("textbox", { name: "Item avulso" }), "Taxa de serviço")
    await usuario.type(screen.getByRole("textbox", { name: "Valor" }), "5")
    await usuario.click(screen.getByRole("button", { name: "Incluir item avulso" }))
    await usuario.click(caixa().getByRole("radio", { name: "Pix" }))
    await usuario.click(caixa().getByRole("button", { name: /Finalizar venda/ }))

    await screen.findByRole("dialog", { name: /^Venda #\d+/ })
    await waitFor(async () =>
      expect(await servidorDa(ZONA_SUL).pdv.ultimasVendas()).toHaveLength(1),
    )
    expect(await servidorDa(CENTRO).pdv.ultimasVendas()).toHaveLength(0)
  })
})
