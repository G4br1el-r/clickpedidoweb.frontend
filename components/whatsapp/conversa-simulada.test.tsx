import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useLojaAtual } from "@/lib/loja-atual"
import { type Pedido, useSacola } from "@/lib/sacola"
import { ConversaSimulada } from "./conversa-simulada"

const { voltar, empurrar, movimentoReduzido } = vi.hoisted(() => ({
  voltar: vi.fn(),
  empurrar: vi.fn(),
  movimentoReduzido: { valor: false },
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: empurrar, back: voltar, replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/whatsapp",
}))

vi.mock("motion/react", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => movimentoReduzido.valor,
}))

const imagem = { src: "/a.jpg", width: 1, height: 1 }

const AGORA = new Date("2026-11-14T19:42:00-03:00")

const pedido: Pedido = {
  numero: 4821,
  itens: [
    {
      chave: "meio-a-meio",
      produtoId: "meio-a-meio",
      nome: "Pizza meio a meio",
      imagem,
      precoUnitario: 73,
      quantidade: 1,
      resumo: ["½ Calabresa", "½ Pepperoni"],
      observacao: "Bem assada",
    },
    {
      chave: "refrigerante-cola",
      produtoId: "refrigerante-cola",
      nome: "Refrigerante de cola 2L",
      imagem,
      precoUnitario: 14,
      quantidade: 2,
      resumo: [],
    },
  ],
  subtotal: 101,
  taxaEntrega: 6,
  total: 107,
  criadoEm: AGORA.getTime(),
  tipo: "entrega",
  endereco: "Rua das Palmeiras, 120 - Centro",
  pagamento: "dinheiro",
}

function mostrar() {
  return render(
    <TooltipProvider>
      <ConversaSimulada />
    </TooltipProvider>,
  )
}

beforeEach(() => {
  useLojaAtual.setState({ id: "casa-da-pizza", hidratada: true })
  useSacola.setState(
    { ...useSacola.getInitialState(), hidratada: true, ultimoPedido: pedido },
    true,
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  movimentoReduzido.valor = false
  voltar.mockClear()
  empurrar.mockClear()
})

describe("ConversaSimulada", () => {
  test("sem pedido, leva de volta ao cardápio", () => {
    useSacola.setState({ ultimoPedido: null })
    mostrar()
    expect(screen.getByText("Nenhum pedido por aqui")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ver cardápio" })).toHaveAttribute("href", "/")
  })

  test("o pedido vai como mensagem da pessoa, com o valor de cada item, a entrega e o total", () => {
    mostrar()
    const resumo = screen.getByRole("article", { name: "Seu pedido" })
    expect(within(resumo).getByText("Olá! Quero fazer este pedido:")).toBeInTheDocument()
    expect(within(resumo).getByText("1× Pizza meio a meio")).toBeInTheDocument()
    expect(within(resumo).getByText("½ Calabresa · ½ Pepperoni")).toBeInTheDocument()
    expect(within(resumo).getByText("Observação: Bem assada")).toBeInTheDocument()
    expect(within(resumo).getByText("R$ 73,00")).toBeInTheDocument()
    expect(within(resumo).getByText("2× Refrigerante de cola 2L")).toBeInTheDocument()
    expect(within(resumo).getByText("R$ 28,00")).toBeInTheDocument()
    expect(within(resumo).getByText("Entrega").closest("p")).toHaveTextContent("Entrega R$ 6,00")
    expect(within(resumo).getByText("Rua das Palmeiras, 120 - Centro")).toBeInTheDocument()
    expect(within(resumo).getByText("Total").closest("p")).toHaveTextContent("Total: R$ 107,00")
    expect(within(resumo).getByText("19:42")).toBeInTheDocument()
  })

  test("na retirada, o resumo diz que é no balcão, sem taxa", () => {
    useSacola.setState({ ultimoPedido: { ...pedido, tipo: "retirada", taxaEntrega: 0 } })
    mostrar()
    const resumo = screen.getByRole("article", { name: "Seu pedido" })
    expect(within(resumo).getByText("Retirada no balcão")).toBeInTheDocument()
    expect(within(resumo).queryByText("Entrega")).not.toBeInTheDocument()
    expect(within(resumo).queryByText("Rua das Palmeiras, 120 - Centro")).not.toBeInTheDocument()
  })

  describe("no tempo", () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      vi.setSystemTime(AGORA)
      vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    })

    function passar(ms: number) {
      act(() => {
        vi.advanceTimersByTime(ms)
      })
    }

    test("a loja lê o pedido: a confirmação passa de enviada a lida", () => {
      mostrar()
      const resumo = screen.getByRole("article", { name: "Seu pedido" })
      expect(within(resumo).getByRole("img", { name: "Enviada" })).toBeInTheDocument()
      passar(500)
      expect(within(resumo).getByRole("img", { name: "Lida" })).toBeInTheDocument()
    })

    test("a loja digita antes de responder, e o topo mostra que ela está digitando", () => {
      mostrar()
      const topo = screen.getByTestId("topo-conversa")
      expect(within(topo).getByText("online")).toBeInTheDocument()
      expect(screen.queryByRole("status", { name: "Casa da Pizza está digitando" })).toBeNull()

      passar(900)
      expect(
        screen.getByRole("status", { name: "Casa da Pizza está digitando" }),
      ).toBeInTheDocument()
      expect(within(topo).getByText("digitando…")).toBeInTheDocument()
      expect(screen.queryByText(/Recebemos seu pedido/)).toBeNull()
    })

    test("as respostas chegam uma a uma, com a hora, e o rodapé leva ao acompanhamento", () => {
      mostrar()
      expect(screen.getByRole("link", { name: "Acompanhar pedido" })).toHaveAttribute(
        "href",
        "/pedido",
      )
      passar(10_000)

      const conversa = screen.getByRole("log", { name: "Conversa com a loja" })
      const resposta = within(conversa).getByText(
        "Recebemos seu pedido nº 4821. Obrigado por escolher a Casa da Pizza!",
      )
      expect(resposta.closest("article")).toHaveTextContent("19:42")
      expect(
        within(conversa).getByText("Sua pizza já está indo para o forno a lenha."),
      ).toBeInTheDocument()
      expect(within(conversa).getByText(/A previsão de entrega é de 35–50 min/)).toBeInTheDocument()
      expect(screen.queryByRole("status", { name: "Casa da Pizza está digitando" })).toBeNull()
      expect(within(screen.getByTestId("topo-conversa")).getByText("online")).toBeInTheDocument()
      expect(screen.queryByRole("link", { name: "Fazer novo pedido" })).toBeNull()
    })

    test("o cartão da mensagem leva ao acompanhamento e mostra o estado ao vivo", () => {
      mostrar()
      passar(10_000)
      const cartao = screen.getByRole("link", { name: /Acompanhe seu pedido/ })
      expect(cartao).toHaveAttribute("href", "/pedido")
      expect(cartao).toHaveTextContent("No forno")
      expect(cartao).toHaveTextContent("Previsão 20:17 – 20:32")
    })

    test("a conversa evolui com o pedido: saiu para entrega e, no fim, bom apetite", () => {
      mostrar()
      passar(21_000)
      passar(3000)
      const conversa = screen.getByRole("log", { name: "Conversa com a loja" })
      expect(within(conversa).getByText("Saiu para entrega! Chega em ~20 min.")).toBeInTheDocument()
      expect(screen.getByRole("link", { name: /Acompanhe seu pedido/ })).toHaveTextContent(
        "Saiu para entrega",
      )

      passar(12_000)
      passar(3000)
      expect(within(conversa).getByText("Pedido entregue. Bom apetite!")).toBeInTheDocument()
      expect(screen.queryByRole("link", { name: "Acompanhar pedido" })).toBeNull()
      expect(screen.getByRole("link", { name: "Fazer novo pedido" })).toHaveAttribute("href", "/")
    })

    test("no Pix, a loja manda o copia e cola com Copiar e confirma quando paga", async () => {
      useSacola.setState({ ultimoPedido: { ...pedido, pagamento: "pix" } })
      const aviso = vi.spyOn(toast, "success")
      mostrar()
      passar(4000)
      const conversa = screen.getByRole("log", { name: "Conversa com a loja" })
      expect(within(conversa).getByText(/demo-clickpedido-4821/)).toBeInTheDocument()
      expect(
        within(conversa).queryByText("Sua pizza já está indo para o forno a lenha."),
      ).toBeNull()

      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      await usuario.click(within(conversa).getByRole("button", { name: "Copiar" }))
      expect(aviso).toHaveBeenCalledWith("Código Pix copiado")
      expect(await navigator.clipboard.readText()).toContain("demo-clickpedido-4821")

      passar(20_000)
      passar(6000)
      expect(
        within(conversa).getByText("Pagamento confirmado! Já começamos o seu pedido."),
      ).toBeInTheDocument()
      expect(within(conversa).queryByRole("button", { name: "Copiar" })).toBeNull()
    })

    test("respostas rápidas: a pessoa toca e a loja responde com o estado do pedido", async () => {
      mostrar()
      passar(10_000)
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      await usuario.click(screen.getByRole("button", { name: "Onde está meu pedido?" }))
      const conversa = screen.getByRole("log", { name: "Conversa com a loja" })
      expect(within(conversa).getByText("Onde está meu pedido?")).toBeInTheDocument()
      passar(3000)
      expect(within(conversa).getByText(/Seu pedido está em "No forno"/)).toBeInTheDocument()
    })

    test("dá para pular o roteiro com um toque", async () => {
      mostrar()
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      await usuario.click(screen.getByRole("button", { name: "Pular a conversa" }))
      const conversa = screen.getByRole("log", { name: "Conversa com a loja" })
      expect(within(conversa).getByText(/A previsão de entrega é de 35–50 min/)).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Pular a conversa" })).toBeNull()
    })

    test("com movimento reduzido, tudo aparece de uma vez, sem espera", () => {
      movimentoReduzido.valor = true
      mostrar()
      passar(1)
      const conversa = screen.getByRole("log", { name: "Conversa com a loja" })
      expect(within(conversa).getByText(/A previsão de entrega é de 35–50 min/)).toBeInTheDocument()
      expect(screen.queryByRole("status", { name: "Casa da Pizza está digitando" })).toBeNull()
    })

    test("a seta volta para a tela anterior, o acompanhamento", async () => {
      Object.defineProperty(window.history, "length", { configurable: true, value: 2 })
      mostrar()
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      await usuario.click(screen.getByRole("button", { name: "Voltar ao acompanhamento" }))
      expect(voltar).toHaveBeenCalledOnce()
    })

    test("a tela rola junto quando a loja começa a digitar e quando a resposta chega", () => {
      mostrar()
      expect(window.scrollTo).not.toHaveBeenCalled()
      passar(900)
      expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }))
    })
  })

  test("enquanto o pedido salvo não chega, espera com o carregador do nicho", () => {
    useSacola.setState({ hidratada: false, ultimoPedido: null })
    mostrar()
    const espera = screen.getByRole("status", { name: "Abrindo a conversa" })
    expect(within(espera).getByTestId("carregador-pizzaria")).toBeInTheDocument()
    expect(screen.queryByText("Nenhum pedido por aqui")).not.toBeInTheDocument()
  })
})
