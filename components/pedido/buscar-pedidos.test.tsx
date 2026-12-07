import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useLojaAtual } from "@/lib/loja-atual"
import { type Pedido, useSacola } from "@/lib/sacola"
import { BuscarPedidos } from "./buscar-pedidos"

const roteador = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => roteador }))

const BUSCA_MS = 300
const MUITO_DEPOIS_MS = 5000
const DEZ_SEGUNDOS_MS = 10_000

function pedido(numero: number, whatsapp: string): Pedido {
  return {
    numero,
    itens: [],
    subtotal: 40,
    taxaEntrega: 8,
    total: 48,
    criadoEm: new Date("2026-11-08T21:00:00-03:00").getTime(),
    cliente: { nome: "Ana", whatsapp },
  }
}

function abrir() {
  const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(
    <TooltipProvider>
      <BuscarPedidos />
    </TooltipProvider>,
  )
  return usuario
}

const campoCelular = () => screen.getByLabelText("Celular (WhatsApp)")
const botaoBuscar = () => screen.getByRole("button", { name: /Ver meu pedido|Procurando/ })

async function buscar(usuario: ReturnType<typeof userEvent.setup>, celular: string) {
  await usuario.type(campoCelular(), celular)
  await usuario.click(botaoBuscar())
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  useLojaAtual.setState({ id: "casa-da-pizza", hidratada: true })
  useSacola.setState(useSacola.getInitialState(), true)
  useSacola.setState({ hidratada: true })
  roteador.push.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("BuscarPedidos", () => {
  test("pede o celular completo, com DDD, antes de procurar, e leva o foco ao campo", async () => {
    const usuario = abrir()

    await buscar(usuario, "1299876")

    expect(screen.getByText("Digite o celular com DDD, como no pedido.")).toBeInTheDocument()
    expect(botaoBuscar()).toHaveAccessibleName(/Ver meu pedido/)
    expect(campoCelular()).toHaveFocus()
  })

  test("desde o começo, oferece pedir o número do pedido à loja pelo WhatsApp", () => {
    abrir()

    expect(screen.getByRole("link", { name: /Peça o número do pedido à loja/ })).toHaveAttribute(
      "href",
      "https://wa.me/5512998887766",
    )
  })

  test("enquanto procura, mostra o carregador do nicho", async () => {
    useSacola.setState({ pedidos: [pedido(2001, "(12) 99876-5432")] })
    const usuario = abrir()

    await buscar(usuario, "12998765432")

    const procurando = screen.getByRole("status", { name: "Procurando seus pedidos" })
    expect(within(procurando).getByTestId("carregador-pizzaria")).toBeInTheDocument()
    expect(botaoBuscar()).toHaveAccessibleName(/Procurando/)
  })

  test("sem pedidos do número: ilustração de vazio, Chamar no WhatsApp, Fazer um pedido e foco no campo", async () => {
    useSacola.setState({ pedidos: [pedido(2001, "(11) 91111-2222")] })
    const usuario = abrir()

    await buscar(usuario, "12998765432")
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    const aviso = screen.getByTestId("sem-pedidos")
    expect(within(aviso).getByText("Nenhum pedido com este celular")).toBeInTheDocument()
    expect(within(aviso).getByTestId("ilustracao-vazio")).toBeInTheDocument()
    expect(within(aviso).queryByTestId("carregador-pizzaria")).not.toBeInTheDocument()
    const whats = within(aviso).getByRole("link", { name: /Chamar no WhatsApp/ })
    expect(whats).toHaveAttribute("href", "https://wa.me/5512998887766")
    expect(whats).toHaveTextContent("(12) 99888-7766")
    expect(within(aviso).getByRole("link", { name: "Fazer um pedido" })).toHaveAttribute(
      "href",
      "/",
    )
    expect(campoCelular()).toHaveFocus()
    const campo = campoCelular() as HTMLInputElement
    expect(campo.selectionStart).toBe(0)
    expect(campo.selectionEnd).toBe(campo.value.length)
    expect(roteador.push).not.toHaveBeenCalled()
  })

  test("a lista diz em qual filial cada pedido foi feito; pedido antigo fica sem filial", async () => {
    useSacola.setState({
      pedidos: [
        {
          ...pedido(2002, "(12) 99876-5432"),
          filialId: "pizzaria-zona-sul",
          filialNome: "Zona Sul",
        },
        pedido(2001, "(12) 99876-5432"),
      ],
    })
    const usuario = abrir()

    await buscar(usuario, "12998765432")
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    const [novo, antigo] = within(screen.getByTestId("lista-pedidos")).getAllByRole("button")
    expect(novo).toHaveTextContent("Pedido nº 2002")
    expect(novo).toHaveTextContent("Filial Zona Sul")
    expect(antigo).toHaveTextContent("Pedido nº 2001")
    expect(antigo).not.toHaveTextContent("Filial")
  })

  test("com um pedido só, mostra o achado e deixa a pessoa tocar: não navega sozinho", async () => {
    useSacola.setState({ pedidos: [pedido(2001, "(12) 99876-5432")] })
    const usuario = abrir()

    await buscar(usuario, "12998765432")
    expect(botaoBuscar()).toBeDisabled()
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    const lista = screen.getByTestId("lista-pedidos")
    act(() => vi.advanceTimersByTime(MUITO_DEPOIS_MS))
    expect(roteador.push).not.toHaveBeenCalled()
    expect(botaoBuscar()).toBeEnabled()

    await usuario.click(within(lista).getByRole("button", { name: /Pedido nº 2001/ }))
    expect(roteador.push).toHaveBeenCalledWith("/pedido")
    expect(useSacola.getState().ultimoPedido?.numero).toBe(2001)
  })

  test("com vários pedidos, lista para escolher e abre o escolhido", async () => {
    useSacola.setState({
      pedidos: [pedido(2002, "(12) 99876-5432"), pedido(2001, "(12) 99876-5432")],
    })
    const usuario = abrir()

    await buscar(usuario, "12998765432")
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    expect(screen.getByText("2 pedidos encontrados")).toBeInTheDocument()
    expect(roteador.push).not.toHaveBeenCalled()
    await usuario.click(
      within(screen.getByTestId("lista-pedidos")).getByRole("button", { name: /Pedido nº 2001/ }),
    )

    expect(roteador.push).toHaveBeenCalledWith("/pedido")
    expect(useSacola.getState().ultimoPedido?.numero).toBe(2001)
  })

  test("cada pedido da lista diz quando foi feito, quantos itens e o total", async () => {
    useSacola.setState({
      pedidos: [pedido(2002, "(12) 99876-5432"), pedido(2001, "(12) 99876-5432")],
    })
    const usuario = abrir()

    await buscar(usuario, "12998765432")
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    const linha = within(screen.getByTestId("lista-pedidos")).getByRole("button", {
      name: /Pedido nº 2002/,
    })
    expect(linha).toHaveTextContent("08/11 às 21:00")
    expect(linha).toHaveTextContent("0 itens")
    expect(linha).toHaveTextContent("R$ 48,00")
  })

  test("quem já pediu neste aparelho vê os pedidos logo de cara, com o status ao vivo", async () => {
    useSacola.setState({
      pedidos: [
        {
          ...pedido(2002, "(12) 99876-5432"),
          pagamento: "dinheiro",
          tipo: "entrega",
          criadoEm: Date.now() - DEZ_SEGUNDOS_MS,
        },
        pedido(2001, "(12) 99876-5432"),
      ],
    })
    const usuario = abrir()

    const lista = screen.getByTestId("pedidos-do-aparelho")
    expect(screen.getByRole("heading", { name: "Seus pedidos neste aparelho" })).toBeInTheDocument()
    const [recente, antigo] = within(lista).getAllByRole("button")
    expect(recente).toHaveTextContent("Pedido nº 2002")
    expect(recente).toHaveTextContent("No forno")
    expect(antigo).toHaveTextContent("Entregue")
    expect(screen.getByText("Procurar por outro número")).toBeInTheDocument()

    await usuario.click(recente)
    expect(roteador.push).toHaveBeenCalledWith("/pedido")
    expect(useSacola.getState().ultimoPedido?.numero).toBe(2002)
  })

  test("com o resultado da busca na tela, a lista do aparelho sai para não repetir os mesmos pedidos", async () => {
    useSacola.setState({
      pedidos: [pedido(2002, "(12) 99876-5432"), pedido(2001, "(12) 99876-5432")],
    })
    const usuario = abrir()
    expect(screen.getByTestId("pedidos-do-aparelho")).toBeInTheDocument()

    await buscar(usuario, "12998765432")
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    expect(screen.getByTestId("lista-pedidos")).toBeInTheDocument()
    expect(screen.queryByTestId("pedidos-do-aparelho")).not.toBeInTheDocument()
  })

  test("sem pedidos neste aparelho, não mostra a lista do aparelho", () => {
    abrir()

    expect(screen.queryByTestId("pedidos-do-aparelho")).not.toBeInTheDocument()
  })

  test("o celular lembrado vira um chip com trocar, sem preencher o campo às cegas", async () => {
    useSacola.setState({
      dadosLembrados: { whatsapp: "(12) 99876-5432" } as never,
      pedidos: [pedido(2001, "(12) 99876-5432")],
    })
    const usuario = abrir()

    expect(screen.getByText("Usando (12) 99876-5432")).toBeInTheDocument()
    expect(screen.queryByLabelText("Celular (WhatsApp)")).not.toBeInTheDocument()

    await usuario.click(botaoBuscar())
    act(() => vi.advanceTimersByTime(BUSCA_MS))
    expect(
      within(screen.getByTestId("lista-pedidos")).getByRole("button", { name: /Pedido nº 2001/ }),
    ).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "trocar" }))
    expect(campoCelular()).toHaveValue("")
    expect(campoCelular()).toHaveFocus()
  })

  test("celular lembrado sem pedidos: o campo volta com o número selecionado para corrigir", async () => {
    useSacola.setState({
      dadosLembrados: { whatsapp: "(12) 99876-5432" } as never,
      pedidos: [pedido(2001, "(11) 91111-2222")],
    })
    const usuario = abrir()

    await usuario.click(botaoBuscar())
    act(() => vi.advanceTimersByTime(BUSCA_MS))

    const campo = campoCelular() as HTMLInputElement
    expect(campo).toHaveValue("(12) 99876-5432")
    expect(campo).toHaveFocus()
    expect(campo.selectionStart).toBe(0)
    expect(campo.selectionEnd).toBe(campo.value.length)
  })
})
