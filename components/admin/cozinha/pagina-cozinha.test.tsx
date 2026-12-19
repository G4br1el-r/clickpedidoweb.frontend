import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Produto } from "@/lib/admin/dados/tipos"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { colunaDoQuadro } from "../exibicao/coluna-de-teste"
import { PaginaCozinha } from "./pagina-cozinha"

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

/** Computador ou TV: as três colunas lado a lado. */
function telaGrande() {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta.includes("min-width"),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const api = () => servidorDo("pizzaria")

async function produtoSimples() {
  const lista = await api().produtos.listar()
  return lista.find((produto) => produto.grupos.length === 0 && produto.disponivel) as Produto
}

/** Comanda nova na mesa, com um item para a cozinha. */
async function comandaNaMesa(numero: number, quantidade = 2) {
  const produto = await produtoSimples()
  const mesa = await api().mesas.criar({ numero })
  const comanda = await api().mesas.lancar({
    mesaId: mesa.id,
    garcom: "Rafa",
    enviarParaCozinha: true,
    itens: [{ produtoId: produto.id, escolhas: {}, quantidade }],
  })
  return { produto, mesa, comanda }
}

function renderizar(intervalo = 60_000) {
  return render(
    <Provedores>
      <PaginaCozinha intervalo={intervalo} />
    </Provedores>,
  )
}

const coluna = (nome: string) => colunaDoQuadro(nome)

const ticket = (nome: string) => screen.findByRole("article", { name: new RegExp(`^${nome} ·`) })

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
  vi.unstubAllGlobals()
})

describe("PaginaCozinha", () => {
  test("a fazer, preparando e prontos; iniciar e marcar pronto movem o ticket", async () => {
    telaGrande()
    const { produto } = await comandaNaMesa(50)
    const usuario = userEvent.setup()
    renderizar()

    const aFazer = await coluna("A fazer")
    const doTicket = within(await ticket("Mesa 50"))
    expect(aFazer.getByRole("article", { name: /^Mesa 50 ·/ })).toBeInTheDocument()
    expect(doTicket.getByRole("list", { name: "Para preparar" })).toHaveTextContent(
      `2× ${produto.nome}`,
    )
    expect(doTicket.getByText(/^Garçom:/)).toBeInTheDocument()

    await usuario.click(doTicket.getByRole("button", { name: "Iniciar preparo" }))
    const preparando = await coluna("Preparando")
    expect(await preparando.findByRole("article", { name: /^Mesa 50 ·/ })).toBeInTheDocument()

    // Dentro da coluna: o ticket que andou ainda sai da coluna anterior enquanto anima.
    await usuario.click(
      within(await preparando.findByRole("article", { name: /^Mesa 50 ·/ })).getByRole("button", {
        name: "Marcar pronto",
      }),
    )
    await usuario.click(await screen.findByRole("button", { name: /^Ver prontos/ }))
    const prontos = within(await screen.findByRole("dialog", { name: "Prontos" }))
    const pronto = within(await prontos.findByRole("article", { name: /^Mesa 50 ·/ }))
    // Da cozinha não se conclui nem se recebe a mesa: a conta fecha em Mesas.
    expect(pronto.queryByRole("button", { name: /^(?!Detalhes)/ })).not.toBeInTheDocument()
    expect(pronto.getByText("Servir na mesa")).toBeInTheDocument()
  })

  test("rodada nova mostra só os itens novos; o que já foi servido fica à parte", async () => {
    telaGrande()
    const { produto, mesa, comanda } = await comandaNaMesa(51, 1)
    await api().pedidos.avancar(comanda.id, "recebido")
    await api().pedidos.avancar(comanda.id, "em-preparo")
    const [outro] = (await api().produtos.listar()).filter(
      (item) => item.grupos.length === 0 && item.disponivel && item.id !== produto.id,
    )
    await api().mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: true,
      itens: [{ produtoId: outro.id, escolhas: {}, quantidade: 3 }],
    })
    renderizar()

    const doTicket = within(await ticket("Mesa 51"))
    expect(doTicket.getByRole("list", { name: "Para preparar" })).toHaveTextContent(
      `3× ${outro.nome}`,
    )
    expect(doTicket.getByRole("list", { name: "Para preparar" })).not.toHaveTextContent(
      produto.nome,
    )
    expect(doTicket.getByRole("list", { name: "Já servido" })).toHaveTextContent(
      `1× ${produto.nome}`,
    )
  })

  test("filtro Entrega deixa só entrega, sem retirada nem mesa", async () => {
    telaGrande()
    await comandaNaMesa(52)
    const usuario = userEvent.setup()
    renderizar()
    await ticket("Mesa 52")

    await usuario.click(screen.getByRole("radio", { name: "Entrega" }))
    expect(screen.queryByRole("article", { name: /^Mesa/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("article", { name: /^Retirada/ })).not.toBeInTheDocument()
    expect(screen.getAllByRole("article", { name: /^Entrega ·/ }).length).toBeGreaterThan(0)
  })

  test("rodada nova chega sozinha e toca o alerta", async () => {
    telaGrande()
    const tocar = vi.fn()
    vi.stubGlobal(
      "AudioContext",
      class {
        currentTime = 0
        destination = {}
        state = "running"
        createOscillator() {
          tocar()
          return {
            type: "sine",
            frequency: { setValueAtTime: () => {} },
            connect: (no: unknown) => no,
            start: () => {},
            stop: () => {},
          }
        }
        createGain() {
          return {
            gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
            connect: (no: unknown) => no,
          }
        }
        resume() {}
      },
    )
    usePreferenciasFila.setState({ somLigado: true })
    renderizar(200)
    await coluna("A fazer")

    await comandaNaMesa(53)
    expect(await ticket("Mesa 53")).toBeInTheDocument()
    expect(tocar).toHaveBeenCalled()
  })

  test("cada coluna marca a etapa com o traço do tom; os prontos ficam num botão", async () => {
    telaGrande()
    await comandaNaMesa(54)
    renderizar()
    await ticket("Mesa 54")

    for (const [nome, tom] of [
      ["A fazer", "novo"],
      ["Preparando", "preparo"],
    ]) {
      const titulo = (await coluna(nome)).getByRole("heading", { name: new RegExp(`^${nome}`) })
      expect(titulo.querySelector("[data-traco]")).toHaveAttribute("data-tom", tom)
    }
    expect(screen.queryByRole("region", { name: /^Prontos/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Ver prontos/ })).toBeInTheDocument()
  })

  test("sem prontos, o botão diz que não há nenhum", async () => {
    telaGrande()
    await comandaNaMesa(55)
    const usuario = userEvent.setup()
    renderizar()
    await ticket("Mesa 55")

    await usuario.click(screen.getByRole("button", { name: /^Ver prontos/ }))

    expect(await screen.findByText("Nenhum pedido pronto agora.")).toBeInTheDocument()
  })

  test("ticket atrasado mostra o atraso no tempo, sem borda grossa", async () => {
    telaGrande()
    await comandaNaMesa(56)
    vi.setSystemTime(new Date(2026, 10, 13, 21, 0))
    renderizar()

    const atrasado = await ticket("Mesa 56")
    expect(atrasado).toHaveAttribute("data-urgencia", "atrasado")
    expect(within(atrasado).getByText(/30 min/)).toHaveTextContent("30 min, atrasado")
    expect(atrasado.innerHTML).not.toMatch(/border-l-4/)
  })

  test("o modo televisão pede tela cheia ao navegador", async () => {
    telaGrande()
    const cheia = vi.fn(async () => {})
    HTMLElement.prototype.requestFullscreen = cheia
    const usuario = userEvent.setup()
    renderizar()
    await coluna("A fazer")

    await usuario.click(screen.getByRole("button", { name: "Modo televisão" }))
    expect(cheia).toHaveBeenCalled()
  })
  test("o alerta sonoro usa o interruptor do painel", async () => {
    telaGrande()
    renderizar()
    await coluna("A fazer")

    expect(screen.getByRole("switch", { name: "Alerta sonoro" })).toHaveAttribute(
      "data-slot",
      "interruptor",
    )
  })

  test("falha ao carregar mostra o erro com Tentar de novo, em vez de carregar para sempre", async () => {
    telaGrande()
    const original = api().pedidos.listar.bind(api().pedidos)
    let semRede = true
    const listar = vi.spyOn(api().pedidos, "listar").mockImplementation((filtro) => {
      if (semRede && filtro?.status) return Promise.reject(new Error("sem rede"))
      return original(filtro)
    })
    const usuario = userEvent.setup()
    renderizar()

    expect(await screen.findByText("Não deu para carregar a cozinha")).toBeInTheDocument()
    expect(screen.queryByRole("status", { name: "Carregando a cozinha" })).not.toBeInTheDocument()

    semRede = false
    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))
    expect(await coluna("A fazer")).toBeDefined()
    expect(listar).toHaveBeenCalled()
  })

  test("no topo, um número para cada coluna e os concluídos de hoje", async () => {
    telaGrande()
    await comandaNaMesa(81)
    renderizar()
    await coluna("A fazer")

    const faixa = within(await screen.findByRole("region", { name: "Resumo por status" }))
    expect(faixa.getByRole("img", { name: /^A fazer [1-9]/ })).toBeInTheDocument()
    expect(faixa.getByRole("img", { name: /^Preparando \d+$/ })).toBeInTheDocument()
    expect(faixa.getByRole("img", { name: /^Prontos \d+$/ })).toBeInTheDocument()
    expect(faixa.getByRole("img", { name: /^Concluídos hoje \d+$/ })).toBeInTheDocument()
  })

  test("clicar no ticket abre os detalhes do pedido", async () => {
    telaGrande()
    await comandaNaMesa(82)
    const usuario = userEvent.setup()
    renderizar()
    const [ticket] = (await coluna("A fazer")).getAllByRole("article")

    await usuario.click(within(ticket).getByText(/^Garçom:/))

    expect(await screen.findByRole("dialog", {}, { timeout: 8000 })).toBeInTheDocument()
  })

  test("'Todos de hoje' lista o que passou pela cozinha, até o já concluído", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("A fazer")

    await usuario.click(screen.getByRole("radio", { name: "Todos de hoje" }))

    const lista = await screen.findByRole("list", { name: "Pedidos de hoje" }, { timeout: 8000 })
    expect(within(lista).getAllByRole("listitem").length).toBeGreaterThan(0)
  })

  test("modo televisão: sem os números, só os tickets paginados, com saída pelo botão", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("A fazer")

    await usuario.click(screen.getByRole("button", { name: "Modo televisão" }))

    const tela = within(screen.getByRole("region", { name: "Modo televisão" }))
    expect(tela.queryByRole("region", { name: "Resumo por status" })).not.toBeInTheDocument()
    expect(tela.queryByRole("region", { name: /^A fazer, \d+$/ })).not.toBeInTheDocument()
    expect(tela.getAllByRole("article").length).toBeGreaterThan(0)
    expect(tela.getByRole("radio", { name: "Paginar" })).toBeChecked()
    expect(tela.queryByRole("switch", { name: "Alerta sonoro" })).not.toBeInTheDocument()

    await usuario.click(tela.getByRole("button", { name: "Sair do modo televisão" }))
    expect(screen.queryByRole("region", { name: "Modo televisão" })).not.toBeInTheDocument()
  })
})
