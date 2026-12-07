import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { type Pedido, useSacola } from "@/lib/sacola"
import { Acompanhamento } from "./acompanhamento"

const { empurrar } = vi.hoisted(() => ({ empurrar: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: empurrar, replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/pedido",
}))
vi.mock("@lottiefiles/dotlottie-react", () => ({
  DotLottieReact: () => null,
  setWasmUrl: () => {},
}))

const pedido: Pedido = {
  numero: 2234,
  itens: [
    {
      chave: "amoxicilina-500",
      produtoId: "amoxicilina-500",
      nome: "Amoxicilina 500 mg",
      imagem: {
        src: "/a.jpg",
        width: 1,
        height: 1,
        blurDataURL: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
      },
      precoUnitario: 27.9,
      quantidade: 1,
      resumo: [],
      venda: "receita-retida",
    },
  ],
  subtotal: 27.9,
  taxaEntrega: 5,
  total: 32.9,
  criadoEm: Date.now(),
  cliente: { nome: "Ana", whatsapp: "(12) 99876-5432" },
  tipo: "entrega",
  endereco: "Rua A, 1 - Vila Adyana",
  pagamento: "dinheiro",
  troco: null,
  receita: { arquivo: "receita.jpg", retida: true },
}

beforeEach(() => {
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  useLojaAtual.setState({ id: "drogaria-bem-estar", hidratada: true })
  useSacola.setState(
    { ...useSacola.getInitialState(), hidratada: true, ultimoPedido: pedido },
    true,
  )
})

describe("Acompanhamento na farmácia", () => {
  test("mostra que a receita foi enviada e lembra da via original", async () => {
    render(
      <TooltipProvider>
        <Acompanhamento />
      </TooltipProvider>,
    )
    await userEvent.click(screen.getByRole("button", { name: /Seu pedido · 1 item/ }))
    expect(screen.getByText("Receita enviada")).toBeInTheDocument()
    expect(
      screen.getByText("receita.jpg · tenha a via original em mãos para o entregador"),
    ).toBeInTheDocument()
  })
})

const CRIADO = new Date("2026-11-08T21:00:00-03:00").getTime()

function abrirNaPizzaria(mudancas: Partial<Pedido>, segundosDepois: number) {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(CRIADO + segundosDepois * 1000)
  useLojaAtual.setState({ id: "casa-da-pizza", hidratada: true })
  useSacola.setState({
    ultimoPedido: { ...pedido, receita: undefined, criadoEm: CRIADO, ...mudancas },
  })
  render(
    <TooltipProvider>
      <Acompanhamento />
    </TooltipProvider>,
  )
}

describe("Acompanhamento", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  test("Pedir de novo devolve todos os itens do pedido à sacola e leva ao cardápio", async () => {
    empurrar.mockClear()
    abrirNaPizzaria({}, 120)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

    await usuario.click(screen.getByRole("button", { name: "Pedir de novo" }))

    expect(useSacola.getState().itens.map(({ produtoId }) => produtoId)).toEqual([
      "amoxicilina-500",
    ])
    expect(empurrar).toHaveBeenCalledWith("/")
  })

  test("Pedir de novo um pedido de outra filial avisa e não mexe na sacola", async () => {
    empurrar.mockClear()
    const aviso = vi.spyOn(toast, "error")
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    abrirNaPizzaria({ filialId: "pizzaria-centro", filialNome: "Centro" }, 120)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

    await usuario.click(screen.getByRole("button", { name: "Pedir de novo" }))

    expect(aviso).toHaveBeenCalledWith(
      "Este pedido foi feito na filial Centro. Escolha essa filial para pedir de novo.",
      expect.objectContaining({ action: expect.objectContaining({ label: "Trocar de filial" }) }),
    )
    expect(useSacola.getState().itens).toEqual([])
    expect(empurrar).not.toHaveBeenCalled()
  })

  test("a régua mostra a previsão em números, separada do rótulo", () => {
    abrirNaPizzaria({}, 10)
    expect(screen.getByText("Previsão")).toBeInTheDocument()
    expect(screen.getByText("21:35 – 21:50")).toBeInTheDocument()
  })

  test("enquanto a loja prepara, o carregador do nicho acompanha a frase da etapa", () => {
    abrirNaPizzaria({}, 10)
    expect(screen.getByRole("heading", { level: 1, name: "No forno" })).toBeInTheDocument()
    const frase = screen.getByText("Sua pizza está no forno a lenha.")
    expect(frase.parentElement?.querySelector("[data-testid=carregador-pizzaria]")).not.toBeNull()
  })

  test("na linha do tempo, as feitas têm a hora e a ativa diz agora", () => {
    abrirNaPizzaria({}, 10)
    const linha = screen.getByRole("list", { name: "Andamento do pedido" })
    const etapas = within(linha).getAllByRole("listitem")
    expect(etapas[0]).toHaveTextContent("Pedido recebido (concluído)21:00")
    expect(etapas[1]).toHaveAttribute("aria-current", "step")
    expect(etapas[1]).toHaveTextContent("No fornoagora")
    expect(etapas[2]).toHaveTextContent(/^Saiu para entrega$/)
  })

  test("saiu para entrega, a espera é o entregador a caminho", () => {
    abrirNaPizzaria({}, 20)
    expect(screen.getByRole("heading", { level: 1, name: "Saiu para entrega" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Entregador de moto a caminho" })).toBeInTheDocument()
    expect(screen.queryByTestId("carregador-pizzaria")).not.toBeInTheDocument()
  })

  test("pronto para retirar, a loja não está mais preparando: sem carregador", () => {
    abrirNaPizzaria({ tipo: "retirada" }, 20)
    expect(
      screen.getByRole("heading", { level: 1, name: "Pronto para retirar" }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId("carregador-pizzaria")).not.toBeInTheDocument()
  })

  test("concluído, diz a hora em que chegou e para de esperar", () => {
    abrirNaPizzaria({}, 120)
    expect(screen.getByRole("heading", { level: 1, name: "Entregue" })).toBeInTheDocument()
    expect(screen.getByText("Entregue às")).toBeInTheDocument()
    expect(screen.queryByTestId("carregador-pizzaria")).not.toBeInTheDocument()
  })

  test("no Pix sem pagar, mostra o QR Code e copia o código", async () => {
    abrirNaPizzaria({ pagamento: "pix" }, 3)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    expect(screen.getByRole("heading", { level: 1, name: "Aguardando o Pix" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "QR Code do Pix" })).toBeInTheDocument()
    expect(
      within(screen.getByRole("list", { name: "Andamento do pedido" })).queryAllByRole("listitem", {
        current: "step",
      }),
    ).toHaveLength(0)

    await usuario.click(screen.getByRole("button", { name: "Copiar código Pix" }))

    expect(await navigator.clipboard.readText()).toContain("demo-clickpedido-2234")
    expect(await screen.findByText("Código copiado")).toBeInTheDocument()
  })
})

describe("Acompanhamento ao vivo", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.title = ""
  })

  test("saiu para entrega: ETA ao vivo, entregador, rota e ligação", () => {
    abrirNaPizzaria({}, 20)
    const eta = screen.getByText("Chega em ~13 min")
    expect(eta.closest("[aria-live]")).toHaveAttribute("aria-live", "polite")
    expect(
      screen.getByRole("img", { name: "Rota do entregador até a sua casa" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Rafael")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ligar para o entregador" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^tel:/),
    )
  })

  test("a contagem desce com o tempo", () => {
    abrirNaPizzaria({}, 17)
    expect(screen.getByText("Chega em ~18 min")).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(8000)
    })
    expect(screen.getByText("Chega em ~5 min")).toBeInTheDocument()
  })

  test("ao mudar de etapa: toast, vibração e título da aba com a loja do pedido", () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate })
    const aviso = vi.spyOn(toast, "info")
    abrirNaPizzaria({}, 10)
    expect(aviso).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(7000)
    })
    expect(aviso).toHaveBeenCalledWith("Seu pedido saiu para entrega", expect.anything())
    expect(vibrate).toHaveBeenCalled()
    expect(document.title).toBe("Saiu para entrega · Casa da Pizza")
  })

  test("em segundo plano, o título pisca até a pessoa voltar", () => {
    abrirNaPizzaria({}, 10)
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" })
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    act(() => {
      vi.advanceTimersByTime(7000)
    })
    const titulos = new Set<string>()
    for (let tique = 0; tique < 4; tique++) {
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      titulos.add(document.title)
    }
    expect(titulos).toContain("Novidade no pedido · Casa da Pizza")
    expect(titulos).toContain("Saiu para entrega · Casa da Pizza")
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" })
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(document.title).toBe("Saiu para entrega · Casa da Pizza")
  })

  test("o status com o entregador não aninha bloco dentro de parágrafo", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {})
    abrirNaPizzaria({}, 20)
    expect(erro).not.toHaveBeenCalled()
  })

  test("régua: a hora de cada etapa fica dentro da previsão da loja", () => {
    abrirNaPizzaria({}, 120)
    const linha = screen.getByRole("list", { name: "Andamento do pedido" })
    const etapas = within(linha).getAllByRole("listitem")
    expect(etapas[1]).toHaveTextContent("21:04")
    expect(etapas[2]).toHaveTextContent("21:23")
    expect(screen.getAllByText("21:42")).toHaveLength(2)
  })

  test("há um primário por estágio: andando, só o WhatsApp discreto", () => {
    abrirNaPizzaria({}, 10)
    expect(screen.queryByRole("button", { name: "Pedir de novo" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Fazer novo pedido" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Falar com a loja/ })).toHaveAttribute(
      "href",
      "/whatsapp",
    )
  })

  test("o topo leva ao cardápio com o rótulo Cardápio", () => {
    abrirNaPizzaria({}, 10)
    expect(screen.getByRole("link", { name: "Cardápio" })).toHaveAttribute("href", "/")
  })

  test("o resumo vem recolhido no celular e abre ao tocar", async () => {
    abrirNaPizzaria({}, 10)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const gatilho = screen.getByRole("button", { name: /Seu pedido · 1 item · R\$\s32,90/ })
    expect(gatilho).toHaveAttribute("aria-expanded", "false")
    await usuario.click(gatilho)
    expect(gatilho).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("Amoxicilina 500 mg")).toBeInTheDocument()
  })

  test("pedido de farmácia com receita retida: lembrete fixo quando sai para entrega", () => {
    useLojaAtual.setState({ id: "drogaria-bem-estar", hidratada: true })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(CRIADO + 20_000)
    useSacola.setState({ ultimoPedido: { ...pedido, criadoEm: CRIADO } })
    render(
      <TooltipProvider>
        <Acompanhamento />
      </TooltipProvider>,
    )
    expect(screen.getByText("Tenha a receita original em mãos")).toBeInTheDocument()
  })

  test("fim do pedido: frase do segmento e avaliação de um toque com agradecimento", async () => {
    const agradecimento = vi.spyOn(toast, "success")
    abrirNaPizzaria({}, 120)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    expect(screen.getAllByText("Bom apetite!").length).toBeGreaterThan(0)
    expect(screen.getByText("Como foi?")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "4 de 5 estrelas" }))
    expect(agradecimento).toHaveBeenCalledWith("Obrigado pela avaliação!")
    expect(screen.queryByText("Como foi?")).not.toBeInTheDocument()
    expect(screen.getByText("Você avaliou com 4 de 5 estrelas")).toBeInTheDocument()
  })

  test("fim do pedido: Pedir de novo é o primário e Falar com a loja vira link", () => {
    abrirNaPizzaria({}, 120)
    expect(screen.getByRole("button", { name: "Pedir de novo" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Falar com a loja" })).toHaveAttribute(
      "href",
      "/whatsapp",
    )
  })

  test("no Pix, o código vem antes do QR, que fica recolhido no celular, com a validade em barra", async () => {
    abrirNaPizzaria({ pagamento: "pix" }, 3)
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const copiar = screen.getByRole("button", { name: "Copiar código Pix" })
    const verQr = screen.getByRole("button", { name: "Ver QR Code" })
    expect(copiar.compareDocumentPosition(verQr) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(verQr).toHaveAttribute("aria-expanded", "false")
    await usuario.click(verQr)
    expect(screen.getByRole("button", { name: "Esconder QR Code" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
    expect(screen.getByRole("progressbar", { name: "Validade do Pix" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    )
  })
})

describe("Acompanhamento sem pedido", () => {
  test("mostra a arte do nicho e os caminhos: o cardápio ou a busca pelo celular", () => {
    useLojaAtual.setState({ id: "casa-da-pizza", hidratada: true })
    useSacola.setState({ ultimoPedido: null })
    render(
      <TooltipProvider>
        <Acompanhamento />
      </TooltipProvider>,
    )
    expect(screen.getByRole("heading", { level: 1, name: "Nenhum pedido por aqui" })).toBeVisible()
    expect(screen.getByTestId("carregador-pizzaria")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ver cardápio" })).toHaveAttribute("href", "/")
    expect(screen.getByRole("link", { name: "Buscar pelo celular" })).toHaveAttribute(
      "href",
      "/pedidos",
    )
  })
})
