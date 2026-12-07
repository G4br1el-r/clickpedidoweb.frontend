import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useLojaAtual } from "@/lib/loja-atual"
import { type ItemSacola, useSacola } from "@/lib/sacola"
import { Finalizar } from "./finalizar"

const ESPERA_DA_TROCA_DE_PASSO_MS = 4000
const ESPERA_DO_ENVIO_MS = 6000
const TIMEOUT_DO_TESTE_DE_ENVIO_MS = 10_000

const { aberta, toastErro, toastSucesso, toastDispensar } = vi.hoisted(() => ({
  aberta: { valor: true },
  toastErro: vi.fn(),
  toastSucesso: vi.fn(),
  toastDispensar: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    error: toastErro,
    success: toastSucesso,
    info: vi.fn(),
    dismiss: toastDispensar,
  }),
}))

vi.mock("@/lib/loja-atual", async (original) => {
  const real = await original<typeof import("@/lib/loja-atual")>()
  return {
    ...real,
    useLoja: () => {
      const loja = real.useLoja()
      return { ...loja, status: { ...loja.status, aberta: aberta.valor } }
    },
  }
})

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}))

const FOTO = {
  src: "/foto.jpg",
  width: 800,
  height: 533,
  blurDataURL: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
}

const COLA: ItemSacola = {
  chave: "cola",
  produtoId: "refrigerante-cola",
  nome: "Refrigerante de cola 2L",
  imagem: FOTO,
  precoUnitario: 15,
  quantidade: 2,
  resumo: [],
}

function abrir({
  itens = [COLA],
  hidratada = true,
}: {
  itens?: ItemSacola[]
  hidratada?: boolean
} = {}) {
  useSacola.setState({ itens, hidratada })
  const usuario = userEvent.setup()
  render(
    <TooltipProvider>
      <Finalizar />
    </TooltipProvider>,
  )
  return usuario
}

describe("Finalizar", () => {
  beforeEach(() => {
    useSacola.setState(useSacola.getInitialState(), true)
    useLojaAtual.setState(useLojaAtual.getInitialState(), true)
    aberta.valor = true
    toastErro.mockClear()
    toastDispensar.mockClear()
    toastSucesso.mockClear()
    sessionStorage.clear()
    window.history.replaceState(null, "", "/finalizar")
  })

  test("antes de ler a sacola, espera com o carregador do nicho", () => {
    useLojaAtual.setState({ id: "acougue-sabor-da-carne" })
    abrir({ hidratada: false })

    const espera = screen.getByRole("status", { name: "Afiando as facas" })
    expect(within(espera).getByTestId("carregador-acougue")).toBeInTheDocument()
    expect(screen.queryByRole("form")).not.toBeInTheDocument()
  })

  test("sem itens, mostra o caminho de volta ao cardápio", () => {
    abrir({ itens: [] })

    expect(screen.getByText("Sua sacola está vazia")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ver cardápio" })).toHaveAttribute("href", "/")
  })

  test("abaixo do mínimo, diz quanto falta", () => {
    abrir({ itens: [{ ...COLA, quantidade: 1 }] })

    expect(screen.getByText("Falta pouco para o pedido mínimo")).toBeInTheDocument()
    expect(screen.getByText("Adicione mais R$ 15,00 para finalizar.")).toBeInTheDocument()
  })

  test("com itens, começa no primeiro passo", () => {
    abrir()

    expect(screen.getByRole("heading", { name: "Para quem é o pedido?" })).toBeInTheDocument()
    const passos = screen.getByRole("navigation", { name: "Passos para finalizar o pedido" })
    expect(within(passos).getByRole("button", { current: "step" })).toHaveTextContent("Você")
  })

  test("avançar sem os dados mostra o que falta e fica no mesmo passo", async () => {
    const usuario = abrir()

    await usuario.click(screen.getByTestId("acao-checkout"))

    expect(await screen.findByText("Diga como podemos te chamar")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Para quem é o pedido?" })).toBeInTheDocument()
  })

  test("loja fechada: avisa já no primeiro passo", () => {
    aberta.valor = false
    abrir()

    expect(screen.getByRole("status", { name: "Loja fechada" })).toHaveTextContent(
      "A loja está fechada agora",
    )
  })

  test("falhar o passo avisa quantos campos corrigir", async () => {
    const usuario = abrir()

    await usuario.click(screen.getByTestId("acao-checkout"))

    await waitFor(() =>
      expect(toastErro).toHaveBeenCalledWith("Corrija 2 campos", { id: "corrija" }),
    )
  })

  test("passar do passo some com o aviso de campos a corrigir", async () => {
    const usuario = abrir()
    await usuario.click(screen.getByTestId("acao-checkout"))
    await waitFor(() => expect(toastErro).toHaveBeenCalled())

    await usuario.type(screen.getByLabelText("Nome"), "Gabriel")
    await usuario.type(screen.getByLabelText("WhatsApp"), "12998887766")
    await usuario.click(screen.getByTestId("acao-checkout"))

    await waitFor(() => expect(toastDispensar).toHaveBeenCalledWith("corrija"))
  })

  test("avançar empurra o passo no histórico e voltar do navegador recua um passo", async () => {
    const usuario = abrir()
    await usuario.type(screen.getByLabelText("Nome"), "Ana")
    await usuario.type(screen.getByLabelText("WhatsApp"), "12998765432")

    await usuario.click(screen.getByTestId("acao-checkout"))

    expect(
      await screen.findByRole(
        "heading",
        { name: "Como você quer receber?" },
        { timeout: ESPERA_DA_TROCA_DE_PASSO_MS },
      ),
    ).toBeInTheDocument()
    expect(window.location.search).toBe("?passo=2")

    act(() => window.history.back())

    expect(
      await screen.findByRole(
        "heading",
        { name: "Para quem é o pedido?" },
        { timeout: ESPERA_DA_TROCA_DE_PASSO_MS },
      ),
    ).toBeInTheDocument()
  })

  test("o que foi digitado volta depois de recarregar a tela", async () => {
    const usuario = abrir()
    await usuario.type(screen.getByLabelText("Nome"), "Ana")
    cleanup()

    abrir()

    expect(screen.getByLabelText("Nome")).toHaveValue("Ana")
  })

  test("cliente recorrente vai direto para a revisão, passando pelas validações", async () => {
    useSacola.setState({
      itens: [COLA],
      hidratada: true,
      dadosLembrados: {
        nome: "Ana",
        whatsapp: "(12) 99876-5432",
        tipo: "retirada",
        cep: "",
        rua: "",
        numero: "",
        complemento: "",
        bairro: "",
        cidade: "",
        uf: "",
        referencia: "",
        pagamento: "dinheiro",
      },
    })
    const usuario = userEvent.setup()
    render(
      <TooltipProvider>
        <Finalizar />
      </TooltipProvider>,
    )

    await usuario.click(screen.getByRole("button", { name: "Usar meus dados" }))

    expect(await screen.findByRole("heading", { name: "Confira e envie" })).toBeInTheDocument()
  })

  test(
    "o aviso de pedido enviado some em poucos segundos para não cobrir a tela de acompanhamento",
    async () => {
      useSacola.setState({
        itens: [COLA],
        hidratada: true,
        dadosLembrados: {
          nome: "Ana",
          whatsapp: "(12) 99876-5432",
          tipo: "retirada",
          cep: "",
          rua: "",
          numero: "",
          complemento: "",
          bairro: "",
          cidade: "",
          uf: "",
          referencia: "",
          pagamento: "dinheiro",
        },
      })
      const usuario = userEvent.setup()
      render(
        <TooltipProvider>
          <Finalizar />
        </TooltipProvider>,
      )
      await usuario.click(screen.getByRole("button", { name: "Usar meus dados" }))
      await screen.findByRole("heading", { name: "Confira e envie" })
      await usuario.click(screen.getAllByRole("button", { name: /Enviar pedido/ })[0])

      await waitFor(
        () =>
          expect(toastSucesso).toHaveBeenCalledWith("Pedido enviado", {
            id: "pedido-enviado",
            duration: 2500,
          }),
        { timeout: ESPERA_DO_ENVIO_MS },
      )
    },
    TIMEOUT_DO_TESTE_DE_ENVIO_MS,
  )

  test("com os dados lembrados incompletos, o atalho leva ao passo que falta", async () => {
    useSacola.setState({
      itens: [COLA],
      hidratada: true,
      dadosLembrados: {
        nome: "Ana",
        whatsapp: "(12) 99876-5432",
        tipo: "retirada",
        cep: "",
        rua: "",
        numero: "",
        complemento: "",
        bairro: "",
        cidade: "",
        uf: "",
        referencia: "",
        pagamento: "pix",
      },
    })
    const usuario = userEvent.setup()
    render(
      <TooltipProvider>
        <Finalizar />
      </TooltipProvider>,
    )

    await usuario.click(screen.getByRole("button", { name: "Usar meus dados" }))

    expect(
      await screen.findByRole("heading", { name: "Como você prefere pagar?" }),
    ).toBeInTheDocument()
  })
})
