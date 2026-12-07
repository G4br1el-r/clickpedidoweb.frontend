import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaPedidos } from "./pagina-pedidos"

const TEMPO_DAS_BASES_EM_MS = 30_000
vi.setConfig({ testTimeout: TEMPO_DAS_BASES_EM_MS })

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams="?status=em-preparo&periodo=30d">
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaPedidos consolidada", () => {
  test("avançar o lote leva cada pedido para a etapa seguinte na filial dele", async () => {
    const usuario = userEvent.setup({ advanceTimers: () => {} })
    render(
      <Provedores>
        <PaginaPedidos />
      </Provedores>,
    )
    await screen.findByRole("table", {}, { timeout: TEMPO_DAS_BASES_EM_MS })

    const marcados = screen
      .getAllByRole("row")
      .slice(1)
      .map((linha) => ({
        filial: FILIAIS_DEMO.find((candidata) => within(linha).queryByText(candidata.nome)),
        numero: Number(
          within(linha)
            .getByRole("button", { name: /^Abrir o pedido #/ })
            .textContent?.replace("#", ""),
        ),
      }))
    expect(new Set(marcados.map((marcado) => marcado.filial?.id)).size).toBeGreaterThan(1)

    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    await usuario.click(screen.getByRole("button", { name: /^Avançar \d+ pedidos?$/ }))

    await waitFor(
      async () => {
        for (const { filial, numero } of marcados) {
          const pedidos = await servidorDa(filial as NonNullable<typeof filial>).pedidos.listar()
          expect(pedidos.find((pedido) => pedido.numero === numero)?.status).toBe("pronto")
        }
      },
      { timeout: TEMPO_DAS_BASES_EM_MS },
    )
  })
})
