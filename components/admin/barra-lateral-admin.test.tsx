import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { useConfig } from "@/lib/admin/config"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { ShellAdmin } from "./shell-admin"

const pagina = vi.hoisted(() => ({ caminho: "/admin" }))
vi.mock("next/navigation", () => ({
  usePathname: () => pagina.caminho,
  useRouter: () => ({ push: () => {} }),
}))

function renderizarEm(caminho: string) {
  pagina.caminho = caminho
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <ShellAdmin>
          <h1>Página</h1>
        </ShellAdmin>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

function abrirEm(caminho: string) {
  renderizarEm(caminho)
  return screen.getByRole("button", { name: "Personalizar loja" })
}

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useConfig.setState(useConfig.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Personalizar loja com permissões", () => {
  test("quem não pode ver nenhuma seção não vê o grupo", () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-caixa" })
    renderizarEm("/admin/fila")

    expect(screen.queryByRole("button", { name: "Personalizar loja" })).not.toBeInTheDocument()
  })

  test("o Dono vê o grupo", () => {
    expect(abrirEm("/admin/fila")).toBeInTheDocument()
  })
})

describe("Personalizar loja na barra lateral", () => {
  test("fora das configurações, começa fechado como os outros grupos", () => {
    expect(abrirEm("/admin/fila")).toHaveAttribute("aria-expanded", "false")
  })

  test("na página inicial do painel, também começa fechado", () => {
    expect(abrirEm("/admin")).toHaveAttribute("aria-expanded", "false")
  })

  test("numa página de configuração, abre para mostrar onde você está", () => {
    expect(abrirEm("/admin/configuracoes/cores")).toHaveAttribute("aria-expanded", "true")
  })

  test("aberto e parado, o conteúdo não corta o contorno dos itens nem o foco da busca", () => {
    const titulo = abrirEm("/admin/configuracoes/cores")
    const conteudo = document.getElementById(titulo.getAttribute("aria-controls") ?? "")
    expect(conteudo?.style.overflow).toBe("visible")
  })

  test("fechado, o conteúdo fica recortado na altura zero", () => {
    const titulo = abrirEm("/admin/fila")
    const conteudo = document.getElementById(titulo.getAttribute("aria-controls") ?? "")
    expect(conteudo?.style.overflow).toBe("hidden")
  })

  test("abre e fecha ao tocar no título", async () => {
    const titulo = abrirEm("/admin/fila")
    const usuario = userEvent.setup()

    await usuario.click(titulo)
    expect(titulo).toHaveAttribute("aria-expanded", "true")

    await usuario.click(titulo)
    expect(titulo).toHaveAttribute("aria-expanded", "false")
  })
})

describe("rodapé e Plano Pro da barra lateral", () => {
  test("o Plano Pro vai ao fim da rolagem, fora do rodapé fixo", () => {
    useConfig.setState({ ...useConfig.getInitialState(), hidratada: true }, true)
    renderizarEm("/admin/fila")
    const liberar = screen.getByTestId("liberar-todos")

    expect(liberar.closest('[data-sidebar="content"]')).toBeInTheDocument()
    expect(liberar.closest('[data-sidebar="footer"]')).not.toBeInTheDocument()
  })

  test("o rodapé ganha borda enquanto há itens escondidos embaixo", () => {
    renderizarEm("/admin/fila")
    const conteudo = document.querySelector('[data-sidebar="content"]') as HTMLElement
    const rodape = document.querySelector('[data-sidebar="footer"]') as HTMLElement
    Object.defineProperties(conteudo, {
      scrollHeight: { value: 900, configurable: true },
      clientHeight: { value: 400, configurable: true },
    })

    fireEvent.scroll(conteudo)
    expect(rodape).toHaveAttribute("data-borda", "true")

    conteudo.scrollTop = 500
    fireEvent.scroll(conteudo)
    expect(rodape).toHaveAttribute("data-borda", "false")
  })

  test("Configurações é um ponto de entrada só, com Personalizar loja dentro", () => {
    renderizarEm("/admin/fila")
    const navegacao = screen.getByRole("navigation", { name: "Menu do painel" })

    expect(within(navegacao).getAllByRole("link", { name: "Configurações da loja" })).toHaveLength(
      1,
    )
    expect(
      within(navegacao).getByText("Configurações", { selector: '[data-sidebar="group-label"]' }),
    ).toBeInTheDocument()
    expect(within(navegacao).getByRole("button", { name: "Personalizar loja" })).toBeInTheDocument()
  })

  test("a busca de configuração aceita a tecla /", () => {
    renderizarEm("/admin/fila")

    expect(screen.getByRole("textbox", { name: "Buscar configuração" })).toHaveAttribute(
      "data-busca-do-painel",
    )
  })
})
