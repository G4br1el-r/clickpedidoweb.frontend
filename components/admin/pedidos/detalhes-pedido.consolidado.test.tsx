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

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const BURGER = "pizzaria-burger-house"

const filial = (id: string) => {
  const encontrada = FILIAIS_DEMO.find((candidata) => candidata.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

function Provedores({ children, busca }: { children: ReactNode; busca: Record<string, string> }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams={busca}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(busca: Record<string, string>) {
  return render(
    <Provedores busca={busca}>
      <DetalhesPedido />
    </Provedores>,
  )
}

async function pedidoDaFilialComIdNoCentro(
  filialId: string,
  condicao: (pedido: Pedido) => boolean,
) {
  const daFilial = await servidorDa(filial(filialId)).pedidos.listar()
  const doCentro = await servidorDa(filial(CENTRO)).pedidos.listar()
  const pedido = daFilial.find(
    (candidato) => condicao(candidato) && doCentro.some((outro) => outro.id === candidato.id),
  )
  if (!pedido) throw new Error("Nenhum pedido da filial com o mesmo id de um pedido do Centro")
  const noCentro = doCentro.find((outro) => outro.id === pedido.id) as Pedido
  return { pedido, noCentro }
}

const painel = async (pedido: Pedido) =>
  within(
    await screen.findByRole(
      "dialog",
      { name: `Pedido #${pedido.numero}` },
      { timeout: TEMPO_DAS_BASES_EM_MS },
    ),
  )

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

describe("DetalhesPedido consolidado", () => {
  test("abre o pedido da filial indicada no endereço, com a etiqueta dela", async () => {
    const { pedido } = await pedidoDaFilialComIdNoCentro(
      ZONA_SUL,
      (candidato) => candidato.status === "recebido",
    )
    renderizar({ pedido: String(pedido.id), filial: ZONA_SUL })
    const detalhes = await painel(pedido)
    expect(detalhes.getByText("Zona Sul")).toBeInTheDocument()
  })

  test("avançar muda só o pedido da filial indicada, e não o de mesmo id da outra", async () => {
    const usuario = userEvent.setup()
    const { pedido, noCentro } = await pedidoDaFilialComIdNoCentro(
      ZONA_SUL,
      (candidato) => candidato.status === "recebido",
    )
    renderizar({ pedido: String(pedido.id), filial: ZONA_SUL })
    const detalhes = await painel(pedido)

    await usuario.click(detalhes.getByRole("button", { name: "Iniciar preparo" }))

    await waitFor(async () =>
      expect((await servidorDa(filial(ZONA_SUL)).pedidos.buscar(pedido.id))?.status).toBe(
        "em-preparo",
      ),
    )
    expect((await servidorDa(filial(CENTRO)).pedidos.buscar(pedido.id))?.status).toBe(
      noCentro.status,
    )
  })

  test("só oferece os motoboys da filial do pedido", async () => {
    const usuario = userEvent.setup()
    const { pedido, noCentro } = await pedidoDaFilialComIdNoCentro(
      BURGER,
      (candidato) => candidato.tipo === "entrega" && candidato.status === "pronto",
    )
    const motoboysDaFilial = (await servidorDa(filial(BURGER)).motoboys.listar()).filter(
      (motoboy) => motoboy.ativo,
    )
    renderizar({ pedido: String(pedido.id), filial: BURGER })
    const detalhes = await painel(pedido)

    await usuario.click(detalhes.getByRole("combobox", { name: "Motoboy" }))
    const opcoes = await screen.findAllByRole("option")
    expect(opcoes.map((opcao) => opcao.textContent)).toEqual(["Rafael Cardoso", "Thiago Mendes"])

    await usuario.click(opcoes[0])
    await waitFor(async () =>
      expect((await servidorDa(filial(BURGER)).pedidos.buscar(pedido.id))?.motoboyId).toBe(
        motoboysDaFilial[0].id,
      ),
    )
    expect((await servidorDa(filial(CENTRO)).pedidos.buscar(pedido.id))?.motoboyId).toBe(
      noCentro.motoboyId,
    )
  })

  test("marcar como pago vale só para a filial do pedido", async () => {
    const usuario = userEvent.setup()
    const { pedido, noCentro } = await pedidoDaFilialComIdNoCentro(
      ZONA_SUL,
      (candidato) =>
        candidato.situacaoPagamento === "na-entrega" && candidato.status !== "cancelado",
    )
    renderizar({ pedido: String(pedido.id), filial: ZONA_SUL })
    const detalhes = await painel(pedido)

    await usuario.click(detalhes.getByRole("button", { name: "Marcar como pago" }))

    await waitFor(async () =>
      expect(
        (await servidorDa(filial(ZONA_SUL)).pedidos.buscar(pedido.id))?.situacaoPagamento,
      ).toBe("pago"),
    )
    expect((await servidorDa(filial(CENTRO)).pedidos.buscar(pedido.id))?.situacaoPagamento).toBe(
      noCentro.situacaoPagamento,
    )
  })

  test("sem filial no endereço, o link antigo abre o pedido da primeira filial", async () => {
    const { noCentro } = await pedidoDaFilialComIdNoCentro(
      ZONA_SUL,
      (candidato) => candidato.status === "recebido",
    )
    renderizar({ pedido: String(noCentro.id) })
    const detalhes = await painel(noCentro)
    expect(detalhes.getByText("Centro")).toBeInTheDocument()
  })
})
