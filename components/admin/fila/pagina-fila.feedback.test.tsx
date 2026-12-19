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
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaFila } from "./pagina-fila"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

const ESPERA_DA_FILA_EM_MS = 8000
const SIMULACAO_SEM_EFEITO_EM_MS = 60_000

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

function renderizar() {
  return render(
    <Provedores>
      <PaginaFila intervaloSimulacao={SIMULACAO_SEM_EFEITO_EM_MS} />
    </Provedores>,
  )
}

async function filaCarregada() {
  await screen.findByRole("region", { name: /^Novos/ }, { timeout: ESPERA_DA_FILA_EM_MS })
}

function telaGrande() {
  const LARGURA_DE_COMPUTADOR = 1200
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: LARGURA_DE_COMPUTADOR,
  } as DOMRect)
}

beforeEach(async () => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  usePreferenciasFila.setState({ ...usePreferenciasFila.getInitialState(), simular: false }, true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("PaginaFila: feedback e estados", () => {
  test("as chaves dos ajustes são o interruptor do painel", async () => {
    telaGrande()
    renderizar()

    for (const nome of ["Loja aberta", "Entrega", "Alerta sonoro", "Simular pedidos chegando"]) {
      const chave = await screen.findByRole(
        "switch",
        { name: nome },
        { timeout: ESPERA_DA_FILA_EM_MS },
      )
      expect(chave).toHaveAttribute("data-slot", "interruptor")
    }
  })

  test("desligar a entrega avisa com Desfazer, e Desfazer liga de novo", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await filaCarregada()

    await usuario.click(screen.getByRole("switch", { name: "Entrega" }))
    await screen.findByText(/Entrega desligada/)
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    await waitFor(() => expect(screen.getByRole("switch", { name: "Entrega" })).toBeChecked())
    expect((await servidorDo("pizzaria").loja()).aceitaEntrega).toBe(true)
  })

  test("fechar a loja no controle manual avisa com Desfazer", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    const api = servidorDo("pizzaria")
    await api.salvarLoja({ ...(await api.loja()), controleAutomatico: false, aberta: true })
    renderizar()
    await filaCarregada()

    await usuario.click(screen.getByRole("switch", { name: "Loja aberta" }))
    await screen.findByText(/Loja fechada/)
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    await waitFor(() => expect(screen.getByRole("switch", { name: "Loja aberta" })).toBeChecked())
    expect((await api.loja()).aberta).toBe(true)
  })

  test("se a entrega não muda, o aviso de erro aparece", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    vi.spyOn(servidorDo("pizzaria"), "definirEntrega").mockRejectedValue(new Error("Sem conexão"))
    renderizar()
    await filaCarregada()

    await usuario.click(screen.getByRole("switch", { name: "Entrega" }))

    expect(await screen.findByText("Sem conexão")).toBeInTheDocument()
  })

  test("se a fila não carrega, mostra a falha com Tentar de novo", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    const listar = vi
      .spyOn(servidorDo("pizzaria").pedidos, "listar")
      .mockRejectedValueOnce(new Error("Sem conexão"))
    renderizar()

    expect(
      await screen.findByRole("alert", {}, { timeout: ESPERA_DA_FILA_EM_MS }),
    ).toHaveTextContent("Não deu para carregar a fila")
    listar.mockRestore()
    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))

    expect(
      await screen.findByRole("region", { name: /^Novos/ }, { timeout: ESPERA_DA_FILA_EM_MS }),
    ).toBeInTheDocument()
  })

  test("o botão de detalhes do cartão diz de qual pedido é", async () => {
    telaGrande()
    renderizar()

    const [cartao] = await screen.findAllByRole("article", {}, { timeout: ESPERA_DA_FILA_EM_MS })
    const numero = within(cartao).getByRole("heading").textContent ?? ""

    expect(
      within(cartao).getByRole("button", { name: `Detalhes de ${numero}` }),
    ).toBeInTheDocument()
  })
})
