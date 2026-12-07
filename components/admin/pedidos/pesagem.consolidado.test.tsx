import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { DetalhesPedido } from "./detalhes-pedido"

vi.mock("react-to-print", () => ({ useReactToPrint: () => () => {} }))

const TEMPO_DAS_BASES_EM_MS = 30_000
vi.setConfig({ testTimeout: TEMPO_DAS_BASES_EM_MS })

const JARDIM = "acougue-jardim"

const filial = (id: string) => {
  const encontrada = FILIAIS_DEMO.find((candidata) => candidata.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

function Provedores({ children, pedido }: { children: ReactNode; pedido: Pedido }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter searchParams={{ pedido: String(pedido.id), filial: JARDIM }} hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "acougue" }, true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("Pesagem consolidada", () => {
  test("registrar a pesagem grava na filial do pedido", async () => {
    const usuario = userEvent.setup()
    const api = servidorDa(filial(JARDIM))
    const abertos = await api.pedidos.listar({ status: ["recebido", "em-preparo", "pronto"] })
    const pedido = abertos.find(
      (item) =>
        item.situacaoPagamento !== "pago" &&
        !item.pesagem &&
        item.itens.some((candidato) => candidato.pesoGramas),
    ) as Pedido
    render(
      <Provedores pedido={pedido}>
        <DetalhesPedido />
      </Provedores>,
    )
    const detalhes = within(
      await screen.findByRole(
        "dialog",
        { name: `Pedido #${pedido.numero}` },
        { timeout: TEMPO_DAS_BASES_EM_MS },
      ),
    )
    const pesagem = within(detalhes.getByRole("region", { name: /^Pesagem/ }))
    for (const item of pedido.itens.filter((candidato) => candidato.pesoGramas)) {
      await usuario.type(
        pesagem.getByRole("textbox", { name: `Peso de ${item.nome}` }),
        String((item.pesoGramas as number) * item.quantidade),
      )
    }

    await usuario.click(pesagem.getByRole("button", { name: "Registrar pesagem" }))

    await waitFor(async () => expect((await api.pedidos.buscar(pedido.id))?.pesagem).toBeDefined())
  })
})
