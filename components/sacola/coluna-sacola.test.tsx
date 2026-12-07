import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useLojaAtual } from "@/lib/loja-atual"
import { type ItemSacola, useSacola } from "@/lib/sacola"
import { ColunaSacola } from "./coluna-sacola"
import { useIlhaSacola } from "./ilha-sacola"

const FOTO = {
  src: "/foto.jpg",
  width: 800,
  height: 533,
  blurDataURL: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
}

function item(parcial: Partial<ItemSacola> & Pick<ItemSacola, "chave" | "nome">): ItemSacola {
  return {
    produtoId: parcial.chave,
    imagem: FOTO,
    precoUnitario: 15,
    quantidade: 1,
    resumo: [],
    ...parcial,
  }
}

const COLA = item({ chave: "cola", nome: "Refrigerante de cola 2L", quantidade: 2 })
const GUARANA = item({ chave: "guarana", nome: "Refrigerante de guaraná 2L", precoUnitario: 13 })

function abrir(itens: ItemSacola[]) {
  useSacola.setState({ itens, hidratada: true })
  const aoContinuar = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <ColunaSacola aoContinuar={aoContinuar} />
      </TooltipProvider>
    </QueryClientProvider>,
  )
  return { aoContinuar, usuario: userEvent.setup() }
}

function telaComColuna(ativa: boolean) {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: ativa && consulta === "(min-width: 1024px)",
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  useIlhaSacola.setState(useIlhaSacola.getInitialState(), true)
  useLojaAtual.setState({ id: "casa-da-pizza", hidratada: true })
  useSacola.setState(useSacola.getInitialState(), true)
})

describe("ColunaSacola", () => {
  test("é a região 'Sua sacola', com a contagem de itens", () => {
    abrir([COLA, GUARANA])
    const regiao = screen.getByRole("complementary", { name: "Sua sacola" })
    expect(within(regiao).getByRole("heading", { name: "Sua sacola" })).toBeInTheDocument()
    expect(within(regiao).getByText("3 itens")).toBeInTheDocument()
  })

  test("lista os itens com o total e o botão de continuar já habilitado no mínimo", async () => {
    const { aoContinuar, usuario } = abrir([COLA])
    const regiao = screen.getByRole("complementary", { name: "Sua sacola" })
    expect(within(regiao).getByText("Refrigerante de cola 2L")).toBeInTheDocument()
    expect(within(regiao).getByText("Pedido mínimo atingido")).toBeInTheDocument()
    await usuario.click(within(regiao).getByRole("button", { name: /Continuar/ }))
    expect(aoContinuar).toHaveBeenCalledTimes(1)
  })

  test("abaixo do mínimo mostra quanto falta, a barra de progresso e o botão convida a adicionar", () => {
    abrir([GUARANA])
    const regiao = screen.getByRole("complementary", { name: "Sua sacola" })
    expect(within(regiao).getByText("Faltam R$ 17,00 para o pedido mínimo")).toBeInTheDocument()
    expect(
      within(regiao).getByRole("progressbar", { name: "Progresso até o pedido mínimo" }),
    ).toBeInTheDocument()
    expect(within(regiao).getByTestId("continuar")).toBeEnabled()
    expect(within(regiao).getByTestId("continuar")).toHaveTextContent("Adicionar mais R$ 17,00")
  })

  test("vazia, diz que não há nada e não oferece voltar ao cardápio que já está à vista", () => {
    abrir([])
    const regiao = screen.getByRole("complementary", { name: "Sua sacola" })
    expect(within(regiao).getByText("Sua sacola está vazia")).toBeInTheDocument()
    expect(within(regiao).queryByRole("button", { name: "Ver cardápio" })).not.toBeInTheDocument()
  })

  test("o item que entra na sacola ganha um realce na própria linha", async () => {
    abrir([COLA])
    const regiao = screen.getByRole("complementary", { name: "Sua sacola" })
    expect(within(regiao).queryByTestId("realce-linha")).not.toBeInTheDocument()

    act(() => {
      useSacola.getState().adicionar({ ...GUARANA, chave: undefined } as never)
    })

    const linha = (await within(regiao).findByText("Refrigerante de guaraná 2L")).closest("li")
    expect(within(linha as HTMLElement).getByTestId("realce-linha")).toBeInTheDocument()
    expect(within(regiao).getAllByTestId("realce-linha")).toHaveLength(1)
  })

  test("mexer na quantidade na própria linha não pisca a linha", async () => {
    const { usuario } = abrir([GUARANA])
    const regiao = screen.getByRole("complementary", { name: "Sua sacola" })

    await usuario.click(
      within(regiao).getByRole("button", {
        name: "Aumentar quantidade de Refrigerante de guaraná 2L",
      }),
    )

    expect(within(regiao).queryByTestId("realce-linha")).not.toBeInTheDocument()
  })

  test("com a tela larga, avisa que a coluna está à vista e desavisa ao sair", () => {
    telaComColuna(true)
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <ColunaSacola aoContinuar={vi.fn()} />
        </TooltipProvider>
      </QueryClientProvider>,
    )
    expect(useIlhaSacola.getState().colunaVisivel).toBe(true)

    unmount()

    expect(useIlhaSacola.getState().colunaVisivel).toBe(false)
  })

  test("em tela estreita a coluna está escondida e não conta como à vista", () => {
    telaComColuna(false)
    abrir([COLA])

    expect(useIlhaSacola.getState().colunaVisivel).toBe(false)
  })
})
