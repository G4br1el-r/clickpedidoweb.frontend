import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { colunaDoQuadro } from "../exibicao/coluna-de-teste"
import { PaginaCozinha } from "./pagina-cozinha"

const TEMPO_DAS_BASES_EM_MS = 30_000
vi.setConfig({ testTimeout: TEMPO_DAS_BASES_EM_MS })

const ZONA_SUL = "pizzaria-zona-sul"

const filial = (id: string) => {
  const encontrada = FILIAIS_DEMO.find((candidata) => candidata.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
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

const coluna = (nome: string) => colunaDoQuadro(nome)

beforeEach(async () => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  telaGrande()
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  usePreferenciasFila.setState({ ...usePreferenciasFila.getInitialState(), simular: false }, true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("PaginaCozinha consolidada", () => {
  test("os tickets de todas as filiais aparecem, cada um com a etiqueta da filial", async () => {
    render(
      <Provedores>
        <PaginaCozinha intervalo={60_000} />
      </Provedores>,
    )
    const aFazer = await coluna("A fazer")
    const etiquetas = new Set(
      aFazer
        .getAllByRole("article")
        .map(
          (ticket) => within(ticket).queryByText(/^(Centro|Zona Sul|Burger House)$/)?.textContent,
        ),
    )
    expect(etiquetas).toEqual(new Set(["Centro", "Zona Sul", "Burger House"]))
  })

  test("iniciar o preparo avança o pedido na filial dele", async () => {
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <PaginaCozinha intervalo={60_000} />
      </Provedores>,
    )
    const aFazer = await coluna("A fazer")
    const ticket = aFazer
      .getAllByRole("article")
      .find((candidato) => within(candidato).queryByText("Zona Sul")) as HTMLElement
    const numero = Number(/#(\d+)/.exec(ticket.getAttribute("aria-label") ?? "")?.[1])

    await usuario.click(within(ticket).getByRole("button", { name: "Iniciar preparo" }))

    await waitFor(async () =>
      expect((await servidorDa(filial(ZONA_SUL)).pedidos.buscar(numero))?.status).toBe(
        "em-preparo",
      ),
    )
  })
})
