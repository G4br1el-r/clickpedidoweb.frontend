import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { useImpressaoDePedidos } from "./impressao-de-pedidos"

const imprimir = vi.fn()
vi.mock("react-to-print", () => ({ useReactToPrint: () => imprimir }))

const TEMPO_DAS_BASES_EM_MS = 30_000
vi.setConfig({ testTimeout: TEMPO_DAS_BASES_EM_MS })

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
    <QueryClientProvider client={cliente}>
      {children}
      <Toaster />
    </QueryClientProvider>
  )
}

function Botao({ pedido }: { pedido: Pedido }) {
  const impressao = useImpressaoDePedidos()
  return (
    <>
      <button type="button" onClick={() => impressao.imprimir(pedido)}>
        Imprimir
      </button>
      {impressao.elemento}
    </>
  )
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  imprimir.mockClear()
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("useImpressaoDePedidos consolidada", () => {
  test("marca como impresso só o pedido da filial dele", async () => {
    const usuario = userEvent.setup()
    const [daZonaSul] = await servidorDa(filial("pizzaria-zona-sul")).pedidos.listar({
      status: ["recebido"],
    })
    const noCentroAntes = await servidorDa(filial("pizzaria-centro")).pedidos.buscar(daZonaSul.id)
    render(
      <Provedores>
        <Botao pedido={{ ...daZonaSul, filialId: "pizzaria-zona-sul" }} />
      </Provedores>,
    )

    await usuario.click(screen.getByRole("button", { name: "Imprimir" }))

    await waitFor(async () =>
      expect(
        (await servidorDa(filial("pizzaria-zona-sul")).pedidos.buscar(daZonaSul.id))?.impressoEm,
      ).toBeDefined(),
    )
    expect(imprimir).toHaveBeenCalledTimes(1)
    expect(
      await screen.findByText(`Cupom do pedido #${daZonaSul.numero} enviado para impressão`),
    ).toBeInTheDocument()
    expect(
      (await servidorDa(filial("pizzaria-centro")).pedidos.buscar(daZonaSul.id))?.impressoEm,
    ).toBe(noCentroAntes?.impressoEm)
  })
})
