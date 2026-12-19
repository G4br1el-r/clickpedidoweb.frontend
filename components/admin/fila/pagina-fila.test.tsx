import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { colunaDoQuadro } from "../exibicao/coluna-de-teste"
import { PaginaFila } from "./pagina-fila"

// Impressora: a fronteira com o navegador. O teste confere quantas vezes o cupom foi mandado.
const imprimir = vi.fn()
vi.mock("react-to-print", () => ({ useReactToPrint: () => imprimir }))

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

/** Conteúdo largo (1200 px, o que sobra num computador): o quadro mostra as colunas lado a lado. */
function telaGrande() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 1200,
  } as DOMRect)
}

function renderizar(intervaloSimulacao = 60_000) {
  return render(
    <Provedores>
      <PaginaFila intervaloSimulacao={intervaloSimulacao} />
    </Provedores>,
  )
}

const coluna = (nome: string) => colunaDoQuadro(nome)

beforeEach(async () => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  imprimir.mockClear()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  usePreferenciasFila.setState({ ...usePreferenciasFila.getInitialState(), simular: false }, true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("PaginaFila", () => {
  test("os ajustes da fila ficam atrás de um botão que resume o estado", async () => {
    renderizar()
    const botao = await screen.findByRole("button", { name: /Ajustes da fila/ })
    expect(botao).toHaveAttribute("aria-expanded", "false")
    expect(botao).toHaveTextContent(/Som (ligado|desligado)/)
    expect(screen.getByRole("switch", { name: "Alerta sonoro" })).toBeInTheDocument()
  })

  test("no computador, mostra as quatro colunas com a contagem", async () => {
    telaGrande()
    renderizar()
    const novos = await coluna("Novos")
    const cartoes = novos.getAllByRole("article")
    expect(cartoes.length).toBeGreaterThan(0)
    expect(screen.getByRole("region", { name: `Novos, ${cartoes.length}` })).toBeInTheDocument()
    for (const nome of ["Em preparo", "A caminho"]) {
      expect(await coluna(nome)).toBeTruthy()
    }
    expect(screen.queryByRole("region", { name: /^Prontos/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Ver prontos/ })).toBeInTheDocument()
    expect(screen.queryByRole("tab")).not.toBeInTheDocument()
  })

  test("com pouca largura de conteúdo (tablet com a lateral aberta), vira abas em vez de colunas espremidas", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      width: 480,
    } as DOMRect)
    renderizar()
    expect(await screen.findByRole("tab", { name: /Novos/ })).toBeInTheDocument()
    expect(screen.getAllByRole("tab")).toHaveLength(3)
  })

  test("no celular, as colunas viram abas com a contagem", async () => {
    renderizar()
    const aba = await screen.findByRole("tab", { name: /Novos/ }, { timeout: 8000 })
    expect(aba).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("tab", { name: /Em preparo/ })).toBeInTheDocument()
  })

  test("a tabela mostra os mesmos pedidos em linhas e abre o pedido ao clicar", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")
    const cartoes = screen.getAllByRole("article").length

    await usuario.click(screen.getByRole("radio", { name: "Tabela" }))

    const tabela = screen.getByRole("table", { name: "Pedidos" })
    expect(within(tabela).getAllByRole("row")).toHaveLength(cartoes + 1)
    await usuario.click(within(tabela).getAllByRole("button", { name: /^Abrir pedido #/ })[0])
    expect(await screen.findByRole("dialog", {}, { timeout: 8000 })).toBeInTheDocument()
  })

  test("avançar leva o cartão para a próxima coluna", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    const [cartao] = (await coluna("Novos")).getAllByRole("article")
    const numero = within(cartao).getByRole("heading").textContent ?? ""

    await usuario.click(within(cartao).getByRole("button", { name: "Iniciar preparo" }))

    expect(
      await (await coluna("Em preparo")).findByRole("heading", { name: numero }),
    ).toBeInTheDocument()
  })

  test("pedido novo chega com destaque e toca o alerta", async () => {
    telaGrande()
    const tocadas = vi.fn()
    vi.stubGlobal(
      "AudioContext",
      class {
        currentTime = 0
        destination = {}
        state = "running"
        createOscillator() {
          tocadas()
          return {
            type: "sine",
            frequency: { setValueAtTime: () => {} },
            connect: (no: unknown) => no,
            start: () => {},
            stop: () => {},
          }
        }
        createGain() {
          const ganho = {
            gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
            connect: (no: unknown) => no,
          }
          return ganho
        }
      },
    )
    usePreferenciasFila.setState({ somLigado: true, simular: true })
    renderizar(300)

    expect(await screen.findByText("Chegou agora", {}, { timeout: 8000 })).toBeInTheDocument()
    expect(tocadas).toHaveBeenCalled()
  })

  test("sair da fila com um destaque na tela desliga o relógio do destaque", async () => {
    telaGrande()
    const criar = vi.spyOn(globalThis, "setTimeout")
    const limpar = vi.spyOn(globalThis, "clearTimeout")
    usePreferenciasFila.setState({ simular: true })
    const { unmount } = renderizar(300)
    await screen.findByText("Chegou agora", {}, { timeout: 8000 })

    // O destaque "Chegou agora" dura 10 s.
    const destaques = criar.mock.calls.flatMap((chamada, indice) =>
      chamada[1] === 10_000 ? [criar.mock.results[indice].value] : [],
    )
    expect(destaques.length).toBeGreaterThan(0)
    unmount()
    for (const relogio of destaques) expect(limpar).toHaveBeenCalledWith(relogio)
  })

  test("desligar a entrega mantém as entregas na fila", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")
    const entregas = () => screen.getAllByText("Entrega", { selector: "[data-canal]" }).length
    const antes = entregas()

    const chave = screen.getByRole("switch", { name: "Entrega" })
    expect(chave).toBeChecked()
    await usuario.click(chave)

    expect(await screen.findByRole("switch", { name: "Entrega" })).not.toBeChecked()
    expect(entregas()).toBe(antes)
  })

  test("imprimir o cupom pelo cartão marca a hora; o botão vira reimprimir", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    const [cartao] = (await coluna("Novos")).getAllByRole("article")
    const numero = within(cartao).getByRole("heading").textContent ?? ""

    await usuario.click(within(cartao).getByRole("button", { name: `Imprimir cupom de ${numero}` }))
    expect(imprimir).toHaveBeenCalledTimes(1)
    expect(await within(cartao).findByText("Impresso às 20:30")).toBeInTheDocument()
    expect(
      within(cartao).getByRole("button", { name: `Reimprimir cupom de ${numero}` }),
    ).toBeInTheDocument()
  })

  test("impressão automática: cada pedido novo sai uma vez só", async () => {
    telaGrande()
    const api = servidorDo("pizzaria")
    await api.salvarLoja({ ...(await api.loja()), impressaoAutomatica: true })
    usePreferenciasFila.setState({ simular: true })
    renderizar(400)

    await screen.findByText("Chegou agora", {}, { timeout: 8000 })
    // Para de chegar pedido e espera todos os que chegaram saírem.
    usePreferenciasFila.setState({ simular: false })
    const chegaram = async () =>
      (await api.pedidos.listar({ status: ["recebido"] })).filter(
        (pedido) => Date.parse(pedido.criadoEm) >= new Date(2026, 10, 13, 20, 30).getTime(),
      )
    await waitFor(async () => {
      const novos = await chegaram()
      expect(novos.length).toBeGreaterThan(0)
      for (const pedido of novos) expect(pedido.impressoEm).toBeDefined()
    })
    // Uma impressão para cada pedido que chegou.
    expect(imprimir).toHaveBeenCalledTimes((await chegaram()).length)
  })

  test("os detalhes do pedido também imprimem o cupom", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    const [cartao] = (await coluna("Novos")).getAllByRole("article")
    const numero = within(cartao).getByRole("heading").textContent ?? ""
    await usuario.click(within(cartao).getByRole("button", { name: /^Detalhes de #/ }))
    const detalhes = within(await screen.findByRole("dialog", { name: `Pedido ${numero}` }))
    await usuario.click(detalhes.getByRole("button", { name: "Imprimir cupom" }))
    expect(imprimir).toHaveBeenCalledTimes(1)
    expect(await detalhes.findByText("Impresso às 20:30")).toBeInTheDocument()
  })

  test("com o horário automático, a chave pergunta antes de passar para o manual", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")
    // Sexta, 20h30: dentro do horário da pizzaria.
    const chave = screen.getByRole("switch", { name: "Loja aberta" })
    expect(chave).toBeChecked()
    expect(screen.getByText("Pelo horário")).toBeInTheDocument()

    await usuario.click(chave)
    const pergunta = within(
      screen.getByRole("alertdialog", { name: "Passar para o controle manual?" }),
    )
    await usuario.click(pergunta.getByRole("button", { name: "Fechar e passar para o manual" }))
    expect(await screen.findByRole("switch", { name: "Loja aberta" })).not.toBeChecked()
    expect((await servidorDo("pizzaria").loja()).controleAutomatico).toBe(false)
    expect(screen.queryByText("Pelo horário")).not.toBeInTheDocument()
  })

  test("o aparelho que não escolheu o som usa o som da loja", async () => {
    telaGrande()
    const api = servidorDo("pizzaria")
    await api.salvarLoja({ ...(await api.loja()), som: "suave" })
    renderizar()
    await coluna("Novos")
    expect(screen.getByRole("combobox", { name: "Tipo do alerta" })).toHaveTextContent(
      "Padrão da loja (Suave)",
    )
  })

  test("Detalhes abre o painel do pedido", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    const [cartao] = (await coluna("Novos")).getAllByRole("article")
    const numero = within(cartao).getByRole("heading").textContent ?? ""

    await usuario.click(within(cartao).getByRole("button", { name: /^Detalhes de #/ }))
    expect(await screen.findByRole("dialog", { name: `Pedido ${numero}` })).toBeInTheDocument()
  })
})

describe("PaginaFila: concluídos hoje", () => {
  test("conta o pedido concluído hoje mesmo que criado ontem", async () => {
    vi.setSystemTime(new Date(2026, 10, 13, 23, 50))
    const api = servidorDo("pizzaria")
    const mesa = await api.mesas.criar({ numero: 90 })
    const comanda = await api.mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 1 }],
    })
    vi.setSystemTime(new Date(2026, 10, 14, 0, 10))
    await api.mesas.fecharConta(comanda.id, "pix")
    telaGrande()
    renderizar()

    expect(
      await screen.findByText(/· 1 concluídos hoje/, {}, { timeout: 8000 }),
    ).toBeInTheDocument()
  })

  test("o relógio da fila não cria uma consulta nova a cada tique", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })
    vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
    telaGrande()
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <NuqsTestingAdapter hasMemory>
        <QueryClientProvider client={cliente}>
          <TooltipProvider>
            <PaginaFila />
          </TooltipProvider>
        </QueryClientProvider>
      </NuqsTestingAdapter>,
    )
    await screen.findByText(/concluídos hoje/, {}, { timeout: 8000 })
    const consultas = () =>
      cliente.getQueryCache().findAll({ queryKey: ["admin", "pizzaria", "pedidos"] }).length
    const antes = consultas()

    await act(async () => {
      vi.advanceTimersByTime(30_000)
    })
    expect(consultas()).toBe(antes)
  })
})

describe("PaginaFila no açougue", () => {
  test("o cartão avisa o que falta pesar e o dia da retirada", async () => {
    telaGrande()
    useSegmentoAtual.setState({ segmento: "acougue" })
    const api = servidorDo("acougue")
    const fila = await api.pedidos.listar({ status: ["recebido", "em-preparo", "pronto"] })
    const aPesar = fila.find(
      (pedido) => pedido.itens.some((item) => item.pesoGramas) && !pedido.pesagem,
    )
    const comData = fila.find((pedido) => pedido.dataRetirada)
    if (!aPesar || !comData) throw new Error("A demonstração do açougue devia ter os dois casos")
    renderizar()

    const cartao = async (numero: number) =>
      within(await screen.findByRole("article", { name: `#${numero}` }, { timeout: 8000 }))
    expect((await cartao(aPesar.numero)).getByText("A pesar")).toBeInTheDocument()
    expect(
      (await cartao(comData.numero)).getByText(
        /^Retirar (dom|seg|ter|qua|qui|sex|sáb)\., \d{2}\/\d{2}$/,
      ),
    ).toBeInTheDocument()
  })

  test("no topo, um número para cada status, batendo com as colunas", async () => {
    telaGrande()
    renderizar()
    const novos = await coluna("Novos")
    const total = novos.getAllByRole("article").length

    const faixa = within(await screen.findByRole("region", { name: "Resumo por status" }))
    expect(faixa.getByRole("button", { name: `Novos ${total}` })).toBeInTheDocument()
    for (const titulo of ["Aguardando pagamento", "Concluídos hoje", "Cancelados hoje"]) {
      expect(
        faixa.getByRole("button", { name: new RegExp(`^${titulo} \\d+$`) }),
      ).toBeInTheDocument()
    }
  })

  test("'Todos de hoje' lista tudo, até o que já foi concluído, e abre o pedido ao clicar", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")

    await usuario.click(screen.getByRole("radio", { name: "Todos de hoje" }))

    const lista = await screen.findByRole("list", { name: "Pedidos de hoje" }, { timeout: 8000 })
    const linhas = within(lista).getAllByRole("listitem")
    expect(linhas.length).toBeGreaterThan(0)
    expect(lista).toHaveTextContent(/Concluído|Entregue|Retirado/)

    await usuario.click(within(linhas[0]).getByRole("button", { name: /^Abrir pedido #/ }))
    expect(await screen.findByRole("dialog", {}, { timeout: 8000 })).toBeInTheDocument()
  })

  test("modo televisão: sem os números, só os pedidos paginados, com saída pelo botão", async () => {
    telaGrande()
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")

    await usuario.click(screen.getByRole("button", { name: "Modo televisão" }))

    const tela = within(screen.getByRole("region", { name: "Modo televisão" }))
    expect(tela.queryByRole("region", { name: "Resumo por status" })).not.toBeInTheDocument()
    expect(tela.queryByRole("region", { name: /^Novos, \d+$/ })).not.toBeInTheDocument()
    expect(tela.getAllByRole("article").length).toBeGreaterThan(0)
    expect(tela.getByRole("radio", { name: "Paginar" })).toBeChecked()
    expect(tela.queryByRole("switch", { name: "Alerta sonoro" })).not.toBeInTheDocument()

    await usuario.click(tela.getByRole("button", { name: "Sair do modo televisão" }))
    expect(screen.queryByRole("region", { name: "Modo televisão" })).not.toBeInTheDocument()
  })
})
