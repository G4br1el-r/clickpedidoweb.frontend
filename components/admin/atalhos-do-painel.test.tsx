import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "next-themes"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { usePaleta } from "@/lib/admin/paleta"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { AtalhosDoPainel } from "./atalhos-do-painel"
import { PainelToaster } from "./painel-toaster"

const navegacao = vi.hoisted(() => ({ caminho: "/admin", empurrar: vi.fn() }))
vi.mock("next/navigation", () => ({
  usePathname: () => navegacao.caminho,
  useRouter: () => ({ push: navegacao.empurrar }),
}))

beforeEach(() => {
  navegacao.caminho = "/admin"
  navegacao.empurrar.mockClear()
  usePaleta.setState(usePaleta.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

function renderizar(extra?: React.ReactNode) {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light">
      <AtalhosDoPainel />
      <PainelToaster />
      {extra}
    </ThemeProvider>,
  )
}

describe("atalhos de teclado", () => {
  test("g e depois f levam para a fila", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("gf")

    expect(navegacao.empurrar).toHaveBeenCalledWith("/admin/fila")
  })

  test("não dispara dentro de um campo de texto", async () => {
    const usuario = userEvent.setup()
    renderizar(<input aria-label="Nome" />)

    await usuario.click(screen.getByRole("textbox", { name: "Nome" }))
    await usuario.keyboard("gf")

    expect(navegacao.empurrar).not.toHaveBeenCalled()
  })

  test("não leva para módulo que o usuário em vigor não pode ver", async () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-caixa" })
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("gc")

    expect(navegacao.empurrar).not.toHaveBeenCalled()
  })

  test("no PDV os atalhos ficam quietos", async () => {
    navegacao.caminho = "/admin/pdv"
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("gf")
    await usuario.keyboard("{Control>}k{/Control}")

    expect(navegacao.empurrar).not.toHaveBeenCalled()
    expect(usePaleta.getState().aberta).toBe(false)
  })

  test("? abre a lista de atalhos", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("?")

    const dialogo = await screen.findByRole("dialog", { name: "Atalhos do teclado" })
    expect(within(dialogo).getByText("Fila de pedidos")).toBeInTheDocument()
  })

  test("/ foca a busca da página quando existe", async () => {
    const usuario = userEvent.setup()
    renderizar(<input aria-label="Buscar pedido" type="search" />)

    await usuario.keyboard("/")

    expect(screen.getByRole("searchbox", { name: "Buscar pedido" })).toHaveFocus()
  })
})

describe("paleta de comandos", () => {
  test("Ctrl+K abre a paleta com os módulos do segmento", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("{Control>}k{/Control}")

    const paleta = await screen.findByRole("dialog", { name: "Paleta de comandos" })
    expect(within(paleta).getByRole("option", { name: /Fila de pedidos/ })).toBeInTheDocument()
    expect(within(paleta).queryByRole("option", { name: /Receitas/ })).not.toBeInTheDocument()
  })

  test("escolher um módulo navega e fecha a paleta", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("{Control>}k{/Control}")

    await usuario.click(await screen.findByRole("option", { name: /Fila de pedidos/ }))

    expect(navegacao.empurrar).toHaveBeenCalledWith("/admin/fila")
    expect(usePaleta.getState().aberta).toBe(false)
  })

  test("escolher outro segmento troca o painel e avisa", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("{Control>}k{/Control}")

    await usuario.click(await screen.findByRole("option", { name: /Farmácia/ }))

    expect(useSegmentoAtual.getState().segmento).toBe("farmacia")
    expect(await screen.findByText("Agora vendo Drogaria Bem Estar · Farmácia")).toBeInTheDocument()
  })

  test("a paleta troca o tema", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("{Control>}k{/Control}")

    await usuario.click(await screen.findByRole("option", { name: /Tema escuro/ }))

    expect(document.documentElement).toHaveClass("dark")
  })

  test("a busca filtra os comandos", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("{Control>}k{/Control}")

    await usuario.type(await screen.findByRole("combobox"), "estoque")

    expect(screen.getByRole("option", { name: /Estoque/ })).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: /Fila de pedidos/ })).not.toBeInTheDocument()
  })

  test("digitar o nome de um segmento põe esse segmento em primeiro", async () => {
    useSegmentoAtual.setState({ segmento: "farmacia" })
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("{Control>}k{/Control}")

    await usuario.type(await screen.findByRole("combobox"), "pizzaria")

    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Pizzaria")
  })
})
