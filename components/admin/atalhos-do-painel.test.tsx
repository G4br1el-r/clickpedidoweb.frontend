import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "next-themes"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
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
  reiniciarServidores()
})

function renderizar(extra?: React.ReactNode) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <ThemeProvider attribute="class" defaultTheme="light">
        <AtalhosDoPainel />
        <PainelToaster />
        {extra}
      </ThemeProvider>
    </QueryClientProvider>,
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

  test("em Pedidos, a ajuda lista também as teclas da lista", async () => {
    navegacao.caminho = "/admin/pedidos"
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("?")

    const dialogo = await screen.findByRole("dialog", { name: "Atalhos do teclado" })
    const lista = within(dialogo).getByRole("region", { name: "Na lista de pedidos" })
    expect(within(lista).getByText("Descer e subir na lista").nextSibling).toHaveTextContent("j k")
    expect(within(lista).getByText("Abrir os filtros")).toBeInTheDocument()
  })

  test("fora de Pedidos, a ajuda não mostra as teclas da lista", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("?")
    const dialogo = await screen.findByRole("dialog", { name: "Atalhos do teclado" })
    expect(
      within(dialogo).queryByRole("region", { name: "Na lista de pedidos" }),
    ).not.toBeInTheDocument()
  })

  test("no Mac, a ajuda mostra ⌘ K para a paleta", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel")
    const usuario = userEvent.setup()
    renderizar()

    await usuario.keyboard("?")

    const dialogo = await screen.findByRole("dialog", { name: "Atalhos do teclado" })
    expect(within(dialogo).getByText("⌘ K")).toBeInTheDocument()
    expect(within(dialogo).queryByText("Ctrl K")).not.toBeInTheDocument()
  })

  test("/ foca a busca da página quando existe", async () => {
    const usuario = userEvent.setup()
    renderizar(<input aria-label="Buscar pedido" type="search" />)

    await usuario.keyboard("/")

    expect(screen.getByRole("searchbox", { name: "Buscar pedido" })).toHaveFocus()
  })

  test("/ pula a busca escondida ou travada e vai para a da tela", async () => {
    const usuario = userEvent.setup()
    renderizar(
      <>
        <div inert>
          <input aria-label="Buscar no menu" type="search" />
        </div>
        <div hidden>
          <input aria-label="Buscar escondido" type="search" />
        </div>
        <main>
          <input aria-label="Buscar produto" type="search" />
        </main>
      </>,
    )

    await usuario.keyboard("/")

    expect(screen.getByRole("searchbox", { name: "Buscar produto" })).toHaveFocus()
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

describe("paleta com busca de dados", () => {
  async function abrirPaleta() {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.keyboard("{Control>}k{/Control}")
    const paleta = await screen.findByRole("dialog", { name: "Paleta de comandos" })
    return { usuario, paleta: within(paleta) }
  }

  test("o número do pedido acha o pedido e leva para ele", async () => {
    const [pedido] = await servidorDo("pizzaria").pedidos.listar()
    if (!pedido) throw new Error("A pizzaria de demonstração precisa de pedidos")
    const { usuario, paleta } = await abrirPaleta()

    await usuario.type(paleta.getByRole("combobox"), `#${pedido.numero}`)
    const opcao = await paleta.findByRole("option", {
      name: new RegExp(`Pedido #${pedido.numero} · `),
    })
    await usuario.click(opcao)

    expect(navegacao.empurrar).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^/admin/pedidos\\?pedido=${pedido.id}`)),
    )
    expect(usePaleta.getState().aberta).toBe(false)
  })

  test("o nome do produto acha o produto e abre a edição no cardápio", async () => {
    const [produto] = await servidorDo("pizzaria").produtos.listar()
    if (!produto) throw new Error("A pizzaria de demonstração precisa de produtos")
    const { usuario, paleta } = await abrirPaleta()

    await usuario.type(paleta.getByRole("combobox"), produto.nome)
    const grupo = await paleta.findByRole("group", { name: "Produtos" })
    const [primeiro] = within(grupo).getAllByRole("option", { name: new RegExp(produto.nome) })
    if (!primeiro) throw new Error("O produto precisa aparecer")
    expect(primeiro).toHaveTextContent("Centro")
    expect(paleta.queryByText("Nada encontrado.")).not.toBeInTheDocument()
    await usuario.click(primeiro)

    expect(navegacao.empurrar).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^/admin/cardapio\\?produto=${produto.id}`)),
    )
  })

  test("a ação Novo produto abre o formulário do cardápio", async () => {
    const { usuario, paleta } = await abrirPaleta()

    await usuario.type(paleta.getByRole("combobox"), "novo produto")
    await usuario.click(await paleta.findByRole("option", { name: /Novo produto/ }))

    expect(navegacao.empurrar).toHaveBeenCalledWith("/admin/cardapio?produto=novo")
  })

  test("quem não vê pedidos nem cardápio não acha pedido nem produto", async () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-cozinha" })
    const [pedido] = await servidorDo("pizzaria").pedidos.listar()
    if (!pedido) throw new Error("A pizzaria de demonstração precisa de pedidos")
    const { usuario, paleta } = await abrirPaleta()

    await usuario.type(paleta.getByRole("combobox"), `#${pedido.numero}`)

    expect(paleta.queryByRole("group", { name: "Pedidos" })).not.toBeInTheDocument()
    expect(paleta.queryByRole("option", { name: /Novo produto/ })).not.toBeInTheDocument()
  })
})
