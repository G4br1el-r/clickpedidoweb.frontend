import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaCardapio } from "./pagina-cardapio"

function Provedores({
  children,
  aoMudarUrl,
}: {
  children: ReactNode
  aoMudarUrl?: OnUrlUpdateFunction
}) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory onUrlUpdate={aoMudarUrl}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          {/* No app, o Toaster vem dos provedores da raiz. */}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(aoMudarUrl?: OnUrlUpdateFunction) {
  return render(
    <Provedores aoMudarUrl={aoMudarUrl}>
      <PaginaCardapio />
    </Provedores>,
  )
}

/** Linha de um produto pelo nome. */
const linha = async (nome: string) =>
  within(await screen.findByRole("listitem", { name: nome }, { timeout: 8000 }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "lanchonete" }, true)
})

afterEach(() => {
  vi.useRealTimers()
})

// Gera os 90 dias da demonstração e mostra o cardápio inteiro: tela pesada quando a suíte
// roda em paralelo (o mesmo prazo da tela de estoque).
describe("PaginaCardapio", { timeout: 15_000 }, () => {
  test("agrupa por categoria e a busca reduz a lista", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await linha("Pastel de Carne")
    expect(screen.getByRole("heading", { level: 2, name: /Pastéis/ })).toBeInTheDocument()

    await usuario.type(screen.getByRole("searchbox", { name: "Buscar produto" }), "carne")
    const nomes = screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label"))
    expect(nomes.length).toBeGreaterThan(0)
    for (const nome of nomes) expect(nome?.toLowerCase()).toContain("carne")
  })

  test("categoria e situação moram na folha de filtros, fora dela só a busca", async () => {
    renderizar()
    await linha("Pastel de Carne")

    expect(screen.queryByRole("combobox", { name: "Categoria" })).not.toBeInTheDocument()
    expect(screen.queryByRole("radio", { name: /Esgotados/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument()
  })

  test("esgotar pela chave mostra o selo e entra no filtro de esgotados", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const pastel = await linha("Pastel de Carne")

    await usuario.click(pastel.getByRole("switch", { name: "Disponível" }))
    expect(await pastel.findByText("Esgotado")).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Filtros" }))
    await usuario.click(screen.getByRole("checkbox", { name: /^Esgotados, 2$/ }))
    await usuario.click(screen.getByRole("button", { name: "Ver 2 produtos" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    // A Água Mineral já nasce esgotada: a demonstração do estoque começa com ela zerada.
    const produtosNaLista = screen.getAllByRole("listitem", { name: /.+/ })
    expect(produtosNaLista.map((item) => item.getAttribute("aria-label"))).toEqual([
      "Pastel de Carne",
      "Água Mineral",
    ])
  })

  test("ocultar pela chave avisa e o Desfazer devolve o produto ao cardápio", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const pastel = await linha("Pastel de Carne")

    await usuario.click(pastel.getByRole("switch", { name: "Visível" }))
    expect(await pastel.findByText("Oculto")).toBeInTheDocument()
    expect(await screen.findByText("Pastel de Carne oculto do cardápio.")).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    await waitFor(() => expect(pastel.queryByText("Oculto")).not.toBeInTheDocument())
    expect(pastel.getByRole("switch", { name: "Visível" })).toBeChecked()
  })

  test("se a carga falha, mostra o erro e Tentar de novo traz o cardápio", async () => {
    const usuario = userEvent.setup()
    vi.spyOn(servidorDo("lanchonete").produtos, "listar").mockRejectedValueOnce(
      new Error("sem rede"),
    )
    renderizar()

    const alerta = await screen.findByRole("alert", {}, { timeout: 8000 })
    expect(alerta).toHaveTextContent("Não foi possível carregar o cardápio")
    expect(screen.queryByRole("status", { name: /Carregando/ })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))
    await linha("Pastel de Carne")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  test("preço na linha: Enter salva e Esc desfaz", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const pastel = await linha("Pastel de Carne")
    const preco = pastel.getByRole("textbox", { name: "Preço" })

    await usuario.clear(preco)
    await usuario.type(preco, "12,50{Enter}")
    expect(await screen.findByText("Pastel de Carne: R$ 12,50")).toBeInTheDocument()

    await usuario.clear(preco)
    await usuario.type(preco, "99{Escape}")
    expect(preco).toHaveValue("R$ 12,50")
  })

  test("o aviso do preço salvo tem Desfazer, que volta o preço anterior", async () => {
    const usuario = userEvent.setup()
    const doPastel = async () =>
      (await servidorDo("lanchonete").produtos.listar()).find((p) => p.nome === "Pastel de Carne")
    const original = (await doPastel())?.preco
    renderizar()
    const pastel = await linha("Pastel de Carne")
    const preco = pastel.getByRole("textbox", { name: "Preço" })
    const antes = (preco as HTMLInputElement).value

    await usuario.clear(preco)
    await usuario.type(preco, "12,50{Enter}")
    await screen.findByText("Pastel de Carne: R$ 12,50")
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    await waitFor(() => expect(preco).toHaveValue(antes))
    expect((await doPastel())?.preco).toBe(original)
  })

  test("o preço salvo se confirma na própria linha", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const pastel = await linha("Pastel de Carne")
    const preco = pastel.getByRole("textbox", { name: "Preço" })

    await usuario.clear(preco)
    await usuario.type(preco, "13{Enter}")
    // O aviso já está na linha (vazio) para o leitor de tela anunciar quando muda.
    await waitFor(() => expect(pastel.getByRole("status")).toHaveTextContent("Salvo"))
  })

  test("ordenar por menor preço reorganiza cada categoria e vai para o endereço", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    renderizar(aoMudar)
    await linha("Pastel de Carne")

    await usuario.click(screen.getByRole("combobox", { name: "Ordenar" }))
    await usuario.click(await screen.findByRole("option", { name: "Menor preço" }))

    const pasteis = screen.getByRole("region", { name: /^Pastéis/ })
    const precos = within(pasteis)
      .getAllByRole("textbox", { name: "Preço" })
      .map((campo) => (campo as HTMLInputElement).value)
    expect(precos.at(0)).toBe("R$ 9,00")
    expect(precos.at(-1)).toBe("R$ 15,00")
    expect(aoMudar.mock.lastCall?.[0].searchParams.get("ordem")).toBe("menor-preco")
  })

  test("o cabeçalho da categoria diz quantos produtos ela tem", async () => {
    renderizar()
    await linha("Pastel de Carne")
    const pasteis = screen.getByRole("region", { name: /^Pastéis/ })
    expect(pasteis).toHaveAccessibleName("Pastéis, 12 produtos")
    expect(within(pasteis).getAllByRole("listitem")).toHaveLength(12)
  })

  test("copiar e excluir pelo menu do produto, excluir com confirmação", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const pastel = await linha("Pastel de Carne")

    await usuario.click(pastel.getByRole("button", { name: "Mais ações" }))
    await usuario.click(screen.getByRole("menuitem", { name: "Copiar" }))
    const copia = await linha("Pastel de Carne (Cópia)")

    await usuario.click(copia.getByRole("button", { name: "Mais ações" }))
    await usuario.click(screen.getByRole("menuitem", { name: "Excluir" }))
    await usuario.click(
      within(
        screen.getByRole("alertdialog", { name: "Excluir Pastel de Carne (Cópia)?" }),
      ).getByRole("button", { name: "Sim, excluir" }),
    )
    expect(await screen.findByText("Produto excluído.")).toBeInTheDocument()
    expect(
      screen.queryByRole("listitem", { name: "Pastel de Carne (Cópia)" }),
    ).not.toBeInTheDocument()
  })

  test("cardápio sem produto nenhum convida a criar o primeiro, sem falar em filtro", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    vi.spyOn(servidorDo("lanchonete").produtos, "listar").mockResolvedValue([])
    renderizar(aoMudar)

    expect(
      await screen.findByText("Nenhum produto cadastrado ainda", {}, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.queryByText("Nenhum produto com esses filtros")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Criar o primeiro produto" }))
    expect(aoMudar.mock.lastCall?.[0].searchParams.get("produto")).toBe("novo")
  })

  test("editar abre o formulário pelo endereço", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    renderizar(aoMudar)
    const pastel = await linha("Pastel de Carne")
    await usuario.click(pastel.getByRole("button", { name: "Editar" }))
    expect(aoMudar.mock.lastCall?.[0].searchParams.get("produto")).toMatch(/^prod-/)
  })
})

describe("PaginaCardapio na farmácia", { timeout: 15_000 }, () => {
  test("se chama Produtos e cada medicamento mostra a tarja e o tipo", async () => {
    useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
    renderizar()
    const clonazepam = await linha("Clonazepam 2 mg")
    expect(screen.getByRole("heading", { level: 1, name: "Produtos" })).toBeInTheDocument()
    expect(clonazepam.getByText("Tarja preta")).toBeInTheDocument()
    expect(clonazepam.getByText("Genérico")).toBeInTheDocument()
    expect(clonazepam.getByText("B1")).toBeInTheDocument()

    const protetor = await linha("Protetor solar facial FPS 50")
    expect(protetor.queryByText(/Tarja|Venda livre/)).not.toBeInTheDocument()
  })
})
