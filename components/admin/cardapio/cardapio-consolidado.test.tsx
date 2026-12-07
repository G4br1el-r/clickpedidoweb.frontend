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
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaCardapio } from "./pagina-cardapio"

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const BURGER = "pizzaria-burger-house"
const PIZZA = "Pizza meio a meio"
const PRAZO_DA_TELA = 15_000

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

const servidor = (id: string) => servidorDa(filial(id))

function Provedores({
  children,
  parametros,
  aoMudarUrl,
}: {
  children: ReactNode
  parametros?: Record<string, string>
  aoMudarUrl?: OnUrlUpdateFunction
}) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams={parametros} onUrlUpdate={aoMudarUrl}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(parametros?: Record<string, string>, aoMudarUrl?: OnUrlUpdateFunction) {
  return render(
    <Provedores parametros={parametros} aoMudarUrl={aoMudarUrl}>
      <PaginaCardapio />
    </Provedores>,
  )
}

const secaoDaFilial = async (nome: string) =>
  within(await screen.findByRole("region", { name: `Filial ${nome}` }, { timeout: 8000 }))

const linhaDaFilial = async (nomeDaFilial: string, nomeDoProduto: string) =>
  within((await secaoDaFilial(nomeDaFilial)).getByRole("listitem", { name: nomeDoProduto }))

const barra = () => screen.queryByRole("region", { name: "Ações em lote" })

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "pizzaria" }, true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaCardapio consolidada: lista", { timeout: PRAZO_DA_TELA }, () => {
  test("agrupa por filial, com o título de cada uma, e o mesmo produto aparece em cada filial", async () => {
    renderizar()
    await linhaDaFilial("Centro", PIZZA)

    const titulos = screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent)
    expect(titulos).toEqual(["Centro", "Zona Sul", "Burger House"])
    await linhaDaFilial("Zona Sul", PIZZA)
    expect(
      within(await screen.findByRole("region", { name: "Filial Burger House" })).getByRole(
        "listitem",
        { name: "X-Burger" },
      ),
    ).toBeInTheDocument()
  })

  test("com uma filial escolhida, a lista não é agrupada", async () => {
    useFilialAtual.setState({ escolha: ZONA_SUL })
    renderizar()
    await screen.findByRole("listitem", { name: PIZZA }, { timeout: 8000 })
    expect(screen.queryByRole("region", { name: /^Filial / })).not.toBeInTheDocument()
    expect(screen.getAllByRole("listitem", { name: PIZZA })).toHaveLength(1)
  })

  test("a chave da linha muda só o produto da filial dela", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const daZonaSul = await linhaDaFilial("Zona Sul", PIZZA)

    await usuario.click(daZonaSul.getByRole("switch", { name: "Disponível" }))
    await daZonaSul.findByText("Esgotado")

    const naZonaSul = (await servidor(ZONA_SUL).produtos.listar()).find(
      (produto) => produto.nome === PIZZA,
    )
    const noCentro = (await servidor(CENTRO).produtos.listar()).find(
      (produto) => produto.nome === PIZZA,
    )
    expect(naZonaSul?.disponivel).toBe(false)
    expect(noCentro?.disponivel).toBe(true)
  })

  test("o preço na linha grava na filial da linha", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const daZonaSul = await linhaDaFilial("Zona Sul", PIZZA)
    const preco = daZonaSul.getByRole("textbox", { name: "Preço" })

    await usuario.clear(preco)
    await usuario.type(preco, "77,00{Enter}")
    await screen.findByText(`${PIZZA}: R$ 77,00`)

    const precoDe = async (id: string) =>
      (await servidor(id).produtos.listar()).find((produto) => produto.nome === PIZZA)?.preco
    expect(await precoDe(ZONA_SUL)).toBe(77)
    expect(await precoDe(CENTRO)).not.toBe(77)
  })

  test("excluir pelo menu tira só o produto da filial da linha", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const daZonaSul = await linhaDaFilial("Zona Sul", PIZZA)

    await usuario.click(daZonaSul.getByRole("button", { name: "Mais ações" }))
    await usuario.click(screen.getByRole("menuitem", { name: "Excluir" }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: `Excluir ${PIZZA}?` })).getByRole("button", {
        name: "Sim, excluir",
      }),
    )
    expect(await screen.findByText("Produto excluído.")).toBeInTheDocument()

    const nomesDe = async (id: string) =>
      (await servidor(id).produtos.listar()).map((produto) => produto.nome)
    expect(await nomesDe(ZONA_SUL)).not.toContain(PIZZA)
    expect(await nomesDe(CENTRO)).toContain(PIZZA)
  })
})

describe("PaginaCardapio consolidada: seleção em lote", { timeout: PRAZO_DA_TELA }, () => {
  test("marcar um produto de uma filial desabilita a seleção dos de outras", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const doCentro = await linhaDaFilial("Centro", PIZZA)
    const daZonaSul = await linhaDaFilial("Zona Sul", PIZZA)

    await usuario.click(doCentro.getByRole("checkbox", { name: `Selecionar ${PIZZA}` }))
    expect(await screen.findByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      "1 produto selecionado",
    )
    expect(daZonaSul.getByRole("checkbox", { name: `Selecionar ${PIZZA}` })).toBeDisabled()
    expect(doCentro.getByRole("checkbox", { name: `Selecionar ${PIZZA}` })).toBeEnabled()

    await usuario.click(doCentro.getByRole("checkbox", { name: `Selecionar ${PIZZA}` }))
    await waitFor(() => expect(barra()).not.toBeInTheDocument())
    expect(daZonaSul.getByRole("checkbox", { name: `Selecionar ${PIZZA}` })).toBeEnabled()
  })

  test("marcar todos seleciona só as linhas da primeira filial exibida", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await linhaDaFilial("Centro", PIZZA)
    const doCentro = await secaoDaFilial("Centro")
    const quantasNoCentro = doCentro.getAllByRole("listitem").length

    await usuario.click(screen.getByRole("checkbox", { name: "Marcar todos os visíveis" }))
    expect(await screen.findByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      `${quantasNoCentro} produtos selecionados`,
    )
    const daZonaSul = await secaoDaFilial("Zona Sul")
    for (const caixa of daZonaSul.getAllByRole("checkbox", { name: /^Selecionar / })) {
      expect(caixa).not.toBeChecked()
    }
  })

  test("o lote muda os produtos da filial marcada e deixa as outras como estão", async () => {
    const usuario = userEvent.setup()
    renderizar()
    const daZonaSul = await linhaDaFilial("Zona Sul", PIZZA)

    await usuario.click(daZonaSul.getByRole("checkbox", { name: `Selecionar ${PIZZA}` }))
    const lote = within(await screen.findByRole("region", { name: "Ações em lote" }))
    await usuario.click(lote.getByRole("button", { name: "Indisponível" }))
    await screen.findByText("1 produto ficou indisponível.")

    const disponivelEm = async (id: string) =>
      (await servidor(id).produtos.listar()).find((produto) => produto.nome === PIZZA)?.disponivel
    expect(await disponivelEm(ZONA_SUL)).toBe(false)
    expect(await disponivelEm(CENTRO)).toBe(true)
  })
})

describe("PaginaCardapio consolidada: formulário", { timeout: PRAZO_DA_TELA }, () => {
  test("editar abre o formulário com o id e a filial na URL", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    renderizar(undefined, aoMudar)
    const daZonaSul = await linhaDaFilial("Zona Sul", PIZZA)

    await usuario.click(daZonaSul.getByRole("button", { name: "Editar" }))
    const parametros = aoMudar.mock.lastCall?.[0].searchParams
    expect(parametros?.get("produto")).toBe("prod-meio-a-meio")
    expect(parametros?.get("filial")).toBe(ZONA_SUL)
  })

  test("a URL com a filial abre o produto daquela filial e salva nela", async () => {
    const usuario = userEvent.setup()
    renderizar({ produto: "prod-meio-a-meio", filial: ZONA_SUL })
    const painel = within(
      await screen.findByRole("dialog", { name: `Editar produto: ${PIZZA}` }, { timeout: 8000 }),
    )
    const nome = await painel.findByLabelText("Nome", undefined, { timeout: 8000 })

    await usuario.clear(nome)
    await usuario.type(nome, "Pizza da Zona Sul")
    await usuario.click(painel.getByRole("button", { name: "Salvar produto" }))
    expect(await screen.findByText("Produto salvo.")).toBeInTheDocument()

    const nomesDe = async (id: string) =>
      (await servidor(id).produtos.listar()).map((produto) => produto.nome)
    expect(await nomesDe(ZONA_SUL)).toContain("Pizza da Zona Sul")
    expect(await nomesDe(CENTRO)).not.toContain("Pizza da Zona Sul")
    expect(await nomesDe(CENTRO)).toContain(PIZZA)
  })

  test("o link só com o id continua abrindo o produto", async () => {
    renderizar({ produto: "prod-meio-a-meio" })
    expect(
      await screen.findByRole("dialog", { name: `Editar produto: ${PIZZA}` }, { timeout: 8000 }),
    ).toBeInTheDocument()
  })

  test("o produto da filial de lanchonete usa os campos da lanchonete e as categorias dela", async () => {
    const usuario = userEvent.setup()
    renderizar({ produto: "prod-bh-x-burger", filial: BURGER })
    const painel = within(
      await screen.findByRole("dialog", { name: /Editar produto/ }, { timeout: 8000 }),
    )
    await painel.findByLabelText("Nome", undefined, { timeout: 8000 })
    expect(painel.queryByLabelText("Preço de balcão")).not.toBeInTheDocument()

    await usuario.click(painel.getByRole("combobox", { name: "Categoria" }))
    expect(await screen.findByRole("option", { name: "Hambúrgueres" })).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: "Monte a sua" })).not.toBeInTheDocument()
  })

  test("produto novo pede a filial e só habilita salvar depois de escolher", async () => {
    const usuario = userEvent.setup()
    renderizar({ produto: "novo" })
    const painel = within(
      await screen.findByRole("dialog", { name: "Novo produto" }, { timeout: 8000 }),
    )
    const salvar = await painel.findByRole("button", { name: "Salvar produto" }, { timeout: 8000 })
    expect(salvar).toBeDisabled()

    await usuario.click(painel.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(await screen.findByRole("option", { name: "Zona Sul" }))
    expect(salvar).toBeEnabled()

    await usuario.type(painel.getByLabelText("Nome"), "Pizza Nova")
    await usuario.click(painel.getByRole("combobox", { name: "Categoria" }))
    await usuario.click(await screen.findByRole("option", { name: "Monte a sua" }))
    await usuario.type(painel.getByLabelText("Preço"), "55")
    await usuario.click(salvar)
    expect(await screen.findByText("Produto salvo.")).toBeInTheDocument()

    const nomesDe = async (id: string) =>
      (await servidor(id).produtos.listar()).map((produto) => produto.nome)
    expect(await nomesDe(ZONA_SUL)).toContain("Pizza Nova")
    expect(await nomesDe(CENTRO)).not.toContain("Pizza Nova")
  })

  test("com uma filial escolhida, produto novo não pergunta a filial", async () => {
    useFilialAtual.setState({ escolha: CENTRO })
    renderizar({ produto: "novo" })
    const painel = within(
      await screen.findByRole("dialog", { name: "Novo produto" }, { timeout: 8000 }),
    )
    expect(
      await painel.findByRole("button", { name: "Salvar produto" }, { timeout: 8000 }),
    ).toBeEnabled()
    expect(painel.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
  })
})
