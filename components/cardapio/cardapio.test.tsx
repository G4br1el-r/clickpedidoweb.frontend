import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { Cardapio } from "./cardapio"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
}))

beforeEach(() => {
  localStorage.clear()
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  useRegistroDeFiliais.setState({ ...useRegistroDeFiliais.getInitialState(), hidratado: false })
})

function abrir() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <Cardapio />
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

describe("Cardapio antes de ler a loja salva", () => {
  test("não mostra a loja padrão: só um carregando neutro", () => {
    abrir()
    expect(screen.queryByRole("heading", { name: "Casa da Pizza" })).not.toBeInTheDocument()
    expect(screen.getByRole("status", { name: "Carregando cardápio" })).toBeInTheDocument()
    expect(screen.queryByText("Acendendo o forno")).not.toBeInTheDocument()
  })

  test("depois de ler, mostra a loja que estava salva, sem passar pela padrão", async () => {
    localStorage.setItem(
      "clickpedido-loja",
      JSON.stringify({ state: { id: "drogaria-bem-estar" }, version: 1 }),
    )
    abrir()
    await act(async () => {
      await useLojaAtual.persist.rehydrate()
      await useFilialDaVitrine.persist.rehydrate()
      useRegistroDeFiliais.setState({ hidratado: true })
    })
    expect(await screen.findByRole("heading", { name: "Drogaria Bem Estar" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Casa da Pizza" })).not.toBeInTheDocument()
  })
})

describe("Cardapio e a sacola", () => {
  test("não deixa uma coluna da sacola fixa ao lado: a sacola só abre pelo ícone", async () => {
    abrir()
    await act(async () => {
      await useLojaAtual.persist.rehydrate()
      await useFilialDaVitrine.persist.rehydrate()
      useRegistroDeFiliais.setState({ hidratado: true })
    })
    await screen.findByRole("heading", { name: "Casa da Pizza" })
    expect(screen.queryByRole("complementary", { name: "Sua sacola" })).not.toBeInTheDocument()
  })
})

describe("Cardapio sem resultados na busca", () => {
  async function buscarSemResultado() {
    abrir()
    await act(async () => {
      await useLojaAtual.persist.rehydrate()
      await useFilialDaVitrine.persist.rehydrate()
      useRegistroDeFiliais.setState({ hidratado: true })
    })
    const campo = await screen.findByTestId("busca-painel")
    await userEvent.type(campo, "zzzzz")
    return screen.findByText(/Nada encontrado para/)
  }

  test("repete o termo digitado e oferece limpar", async () => {
    const aviso = await buscarSemResultado()
    expect(aviso).toHaveTextContent("zzzzz")
    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }))
    expect(screen.queryByText(/Nada encontrado para/)).not.toBeInTheDocument()
  })

  test("sugere três categorias para continuar", async () => {
    await buscarSemResultado()
    const sugestoes = screen.getByRole("group", { name: "Que tal ver" })
    expect(within(sugestoes).getAllByRole("button")).toHaveLength(3)
  })

  test("escolher uma categoria sugerida limpa a busca", async () => {
    await buscarSemResultado()
    const sugestoes = screen.getByRole("group", { name: "Que tal ver" })
    await userEvent.click(within(sugestoes).getAllByRole("button")[0])
    expect(screen.queryByText(/Nada encontrado para/)).not.toBeInTheDocument()
  })
})
