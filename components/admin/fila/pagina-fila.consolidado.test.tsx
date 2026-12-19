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
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { colunaDoQuadro } from "../exibicao/coluna-de-teste"
import { PaginaFila } from "./pagina-fila"

const TEMPO_DAS_BASES_EM_MS = 30_000
const LARGURA_DO_COMPUTADOR = 1200
vi.setConfig({ testTimeout: TEMPO_DAS_BASES_EM_MS })

const ZONA_SUL = "pizzaria-zona-sul"
const CENTRO = "pizzaria-centro"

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
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar() {
  return render(
    <Provedores>
      <PaginaFila />
    </Provedores>,
  )
}

const coluna = (nome: string) => colunaDoQuadro(nome)

beforeEach(async () => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: LARGURA_DO_COMPUTADOR,
  } as DOMRect)
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  usePreferenciasFila.setState({ ...usePreferenciasFila.getInitialState(), simular: false }, true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("PaginaFila consolidada", () => {
  test("cada cartão traz a etiqueta da filial do pedido", async () => {
    renderizar()
    const novos = await coluna("Novos")
    const filiais = new Set(
      novos
        .getAllByRole("article")
        .map(
          (cartao) => within(cartao).queryByText(/^(Centro|Zona Sul|Burger House)$/)?.textContent,
        ),
    )
    expect(filiais).toEqual(new Set(["Centro", "Zona Sul", "Burger House"]))
  })

  test("avançar leva o pedido para a próxima etapa na filial dele", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const novos = await coluna("Novos")
    const cartao = novos
      .getAllByRole("article")
      .find((candidato) => within(candidato).queryByText("Zona Sul")) as HTMLElement
    const numero = Number(within(cartao).getByRole("heading").textContent?.replace("#", ""))

    await usuario.click(within(cartao).getByRole("button", { name: "Iniciar preparo" }))

    await waitFor(async () =>
      expect((await servidorDa(filial(ZONA_SUL)).pedidos.buscar(numero))?.status).toBe(
        "em-preparo",
      ),
    )
  })

  test("os ajustes da loja pedem para escolher uma filial, e a loja não abre nem fecha", async () => {
    renderizar()
    await coluna("Novos")
    expect(screen.getByText("Escolha uma filial para abrir ou fechar a loja")).toBeInTheDocument()
    expect(screen.queryByRole("switch", { name: "Loja aberta" })).not.toBeInTheDocument()
    expect(screen.queryByRole("switch", { name: "Entrega" })).not.toBeInTheDocument()
    expect(
      screen.queryByRole("switch", { name: "Simular pedidos chegando" }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole("switch", { name: "Alerta sonoro" })).toBeInTheDocument()
  })

  test("com uma filial escolhida, as chaves da loja mexem só nela", async () => {
    const usuario = userEvent.setup()
    useFilialAtual.setState({ escolha: ZONA_SUL })
    const api = servidorDa(filial(ZONA_SUL))
    await api.salvarLoja({ ...(await api.loja()), controleAutomatico: false, aceitaEntrega: true })
    const centroAntes = (await servidorDa(filial(CENTRO)).loja()).aceitaEntrega
    renderizar()
    await coluna("Novos")
    expect(
      screen.queryByText("Escolha uma filial para abrir ou fechar a loja"),
    ).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("switch", { name: "Entrega" }))

    await waitFor(async () => expect((await api.loja()).aceitaEntrega).toBe(false))
    expect((await servidorDa(filial(CENTRO)).loja()).aceitaEntrega).toBe(centroAntes)
  })
})
