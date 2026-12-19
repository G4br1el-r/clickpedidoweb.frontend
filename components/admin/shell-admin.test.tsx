import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { useConfig } from "@/lib/admin/config"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { ShellAdmin } from "./shell-admin"

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/fila",
  useRouter: () => ({ push: () => {} }),
}))

function renderizar() {
  return render(
    // No app, o TooltipProvider e o React Query vêm dos provedores da raiz.
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <ShellAdmin>
          <h1>Fila de pedidos</h1>
        </ShellAdmin>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useConfig.setState(useConfig.getInitialState(), true)
})

describe("ShellAdmin", () => {
  test("a casca leva a marca do painel, que dá aos esqueletos o brilho do admin", () => {
    const { container } = renderizar()
    expect(container.querySelector(".painel-admin")).toBeInTheDocument()
  })

  test("a barra lateral com os módulos fica ao lado do conteúdo da página", async () => {
    renderizar()
    expect(screen.getByRole("heading", { level: 1, name: "Fila de pedidos" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Fila de pedidos" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByRole("textbox", { name: "Buscar configuração" })).toBeInTheDocument()
  })

  test("o cartão do conteúdo não tem o anel branco em volta", () => {
    renderizar()
    const principal = document.querySelector("[data-slot=sidebar-inset]")

    expect(principal?.className).not.toMatch(/ring-/)
  })

  test("não há faixa de arrastar entre a barra lateral e o conteúdo", () => {
    renderizar()

    expect(document.querySelector("[data-slot=sidebar-rail]")).not.toBeInTheDocument()
  })

  test("o painel tem a altura da tela e só o cartão do conteúdo rola", () => {
    const { container } = renderizar()
    const painel = container.querySelector(".painel-admin")
    const principal = document.querySelector("[data-slot=sidebar-inset]")

    expect(painel?.className).toContain("h-svh")
    expect(painel?.className).toContain("overflow-hidden")
    expect(principal?.className).toContain("overflow-y-auto")
  })

  test("no rodapé da barra lateral aparece quem está no painel, com o botão de sair", () => {
    renderizar()

    expect(screen.getByText("Marcos Duarte")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument()
  })

  test("abre na filial guardada neste navegador", async () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    localStorage.setItem(
      "clickpedido-admin-filial",
      JSON.stringify({ state: { escolha: "pizzaria-zona-sul" }, version: 1 }),
    )
    renderizar()
    await waitFor(() => expect(useFilialAtual.getState().escolha).toBe("pizzaria-zona-sul"))
  })

  test("abre como o funcionário guardado neste navegador", async () => {
    localStorage.setItem(
      "clickpedido-admin-usuario",
      JSON.stringify({ state: { funcionarioId: "pizzaria-caixa" }, version: 1 }),
    )
    renderizar()
    await waitFor(() => expect(useUsuarioAtual.getState().funcionarioId).toBe("pizzaria-caixa"))
  })

  test("carrega a equipe guardada neste navegador", async () => {
    const equipe = useEquipe.getState()
    localStorage.setItem(
      "clickpedido-admin-equipe",
      JSON.stringify({
        state: { roles: equipe.roles, funcionarios: equipe.funcionarios.slice(0, 2) },
        version: 1,
      }),
    )
    renderizar()
    await waitFor(() => expect(useEquipe.getState().funcionarios).toHaveLength(2))
  })

  test("abre no segmento guardado neste navegador", async () => {
    localStorage.setItem(
      "clickpedido-admin-segmento",
      JSON.stringify({ state: { segmento: "salao" }, version: 1 }),
    )
    renderizar()
    expect(await screen.findByText("Empório das Deusas")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Agendamentos" })).toBeInTheDocument()
  })

  test("na pizzaria, a marca usa o nome guardado em Personalizar loja", async () => {
    const config = useConfig.getState().config
    useConfig.setState({
      config: { ...config, identidade: { ...config.identidade, nome: "Pizzaria do Bairro" } },
    })
    renderizar()
    const marca = screen.getByRole("link", { name: /Pizzaria do Bairro/ })
    expect(
      within(marca).getByRole("img", { name: "Logo de Pizzaria do Bairro" }),
    ).toBeInTheDocument()
  })
})

describe("cores do painel", () => {
  test("todo segmento usa a mesma cor do painel; o menu troca junto com o segmento", async () => {
    useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
    renderizar()
    expect(document.documentElement).not.toHaveAttribute("data-segmento")
    expect(document.head.querySelector("style[data-tema-segmento]")).toBeNull()
    expect(screen.getByRole("link", { name: "Receitas" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Produtos" })).toBeInTheDocument()

    act(() => useSegmentoAtual.getState().escolher("pizzaria"))
    expect(document.documentElement).not.toHaveAttribute("data-segmento")
    expect(document.head.querySelector("style[data-tema-segmento]")).toBeNull()
    expect(screen.queryByRole("link", { name: "Receitas" })).not.toBeInTheDocument()
  })
})

describe("acessibilidade do casco", () => {
  test("o primeiro elemento é o atalho para o conteúdo, que aponta para o main", () => {
    const { container } = renderizar()
    const atalho = screen.getByRole("link", { name: "Ir para o conteúdo" })

    expect(container.querySelector(".painel-admin")?.firstElementChild).toBe(atalho)
    const principal = screen.getByRole("main")
    expect(atalho).toHaveAttribute("href", `#${principal.id}`)
    expect(principal).toHaveAttribute("tabindex", "-1")
  })

  test("a lateral é uma navegação com nome", () => {
    renderizar()
    const navegacao = screen.getByRole("navigation", { name: "Menu do painel" })

    expect(within(navegacao).getByRole("link", { name: "Fila de pedidos" })).toBeInTheDocument()
  })

  test("os avisos do painel aparecem embaixo, à direita", async () => {
    renderizar()
    act(() => void toast("Salvo"))
    await screen.findByText("Salvo")

    expect(document.querySelector("[data-sonner-toaster]")).toHaveAttribute(
      "data-x-position",
      "right",
    )
  })
})

describe("troca de contexto", () => {
  test("trocar o segmento faz o conteúdo entrar com um fade curto", () => {
    const animar = vi.fn()
    Object.defineProperty(Element.prototype, "animate", { value: animar, configurable: true })
    renderizar()

    act(() => useSegmentoAtual.getState().escolher("farmacia"))

    expect(animar).toHaveBeenCalledWith([{ opacity: 0.4 }, { opacity: 1 }], expect.any(Object))
    Reflect.deleteProperty(Element.prototype, "animate")
  })
})
