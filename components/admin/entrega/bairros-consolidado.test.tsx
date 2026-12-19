import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaBairros } from "./pagina-bairros"

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const BURGER = "pizzaria-burger-house"
const PRAZO_DA_TELA = 15_000

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

const servidor = (id: string) => servidorDa(filial(id))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function abrir() {
  render(
    <Provedores>
      <PaginaBairros />
    </Provedores>,
  )
  await screen.findByRole("table", { name: "Bairros" }, { timeout: 8000 })
  return userEvent.setup()
}

const linhaDa = (bairro: string, nomeDaFilial: string) =>
  within(
    screen
      .getAllByRole("row", { name: new RegExp(`^Selecionar ${bairro}\\b`) })
      .find((linha) => within(linha).queryByText(nomeDaFilial)) as HTMLElement,
  )

const bairrosDe = async (id: string) => servidor(id).bairros.listar()
const bairroDe = async (id: string, nome: string) =>
  (await bairrosDe(id)).find((item) => item.nome === nome)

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

describe("PaginaBairros consolidada", { timeout: PRAZO_DA_TELA }, () => {
  test("cada linha traz a etiqueta da filial e o mesmo bairro aparece em cada filial", async () => {
    await abrir()
    expect(screen.getAllByRole("row", { name: /^Selecionar Vila Ema\b/ })).toHaveLength(3)
    expect(linhaDa("Vila Ema", "Centro").getByText("Centro")).toBeInTheDocument()
    expect(linhaDa("Vila Ema", "Zona Sul").getByText("Zona Sul")).toBeInTheDocument()
    expect(linhaDa("Vila Ema", "Burger House").getByText("Burger House")).toBeInTheDocument()
  })

  test("com uma filial escolhida, não há etiqueta nem repetição", async () => {
    useFilialAtual.setState({ escolha: ZONA_SUL })
    await abrir()
    expect(screen.getAllByRole("row", { name: /^Selecionar Vila Ema\b/ })).toHaveLength(1)
    expect(screen.queryByText("Zona Sul")).not.toBeInTheDocument()
  })

  test("a taxa na linha grava na filial da linha", async () => {
    const usuario = await abrir()
    const taxa = linhaDa("Vila Ema", "Zona Sul").getByRole("textbox", { name: "Taxa de Vila Ema" })

    await usuario.clear(taxa)
    await usuario.type(taxa, "15{Enter}")
    await waitFor(async () => expect((await bairroDe(ZONA_SUL, "Vila Ema"))?.taxa).toBe(15))
    expect((await bairroDe(CENTRO, "Vila Ema"))?.taxa).not.toBe(15)
    expect((await bairroDe(BURGER, "Vila Ema"))?.taxa).not.toBe(15)
  })

  test("a chave de ativo muda só o bairro da filial da linha", async () => {
    const usuario = await abrir()
    await usuario.click(
      linhaDa("Vila Ema", "Zona Sul").getByRole("switch", { name: "Vila Ema ativo" }),
    )
    await waitFor(async () => expect((await bairroDe(ZONA_SUL, "Vila Ema"))?.ativo).toBe(false))
    expect((await bairroDe(CENTRO, "Vila Ema"))?.ativo).toBe(true)
  })

  test("excluir e desfazer usam a filial da linha e não gravam a marca da filial", async () => {
    const usuario = await abrir()
    const original = await bairroDe(ZONA_SUL, "Vila Ema")
    await usuario.click(
      linhaDa("Vila Ema", "Zona Sul").getByRole("button", { name: "Excluir Vila Ema" }),
    )
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir Vila Ema?" })).getByRole("button", {
        name: "Excluir",
      }),
    )
    await waitFor(async () => expect(await bairroDe(ZONA_SUL, "Vila Ema")).toBeUndefined())
    expect(await bairroDe(CENTRO, "Vila Ema")).toBeDefined()

    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    await waitFor(async () => expect(await bairroDe(ZONA_SUL, "Vila Ema")).toEqual(original))
  })

  test("editar muda só a filial da linha e não pergunta a filial", async () => {
    const usuario = await abrir()
    await usuario.click(
      linhaDa("Vila Ema", "Zona Sul").getByRole("button", { name: "Editar Vila Ema" }),
    )
    const janela = within(screen.getByRole("dialog", { name: "Editar bairro" }))
    expect(janela.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
    const nome = janela.getByRole("textbox", { name: "Bairro" })
    await usuario.clear(nome)
    await usuario.type(nome, "Vila Emília")
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))

    await waitFor(async () => expect(await bairroDe(ZONA_SUL, "Vila Emília")).toBeDefined())
    expect(await bairroDe(CENTRO, "Vila Emília")).toBeUndefined()
    expect(await bairroDe(CENTRO, "Vila Ema")).toBeDefined()
  })

  test("novo bairro pede a filial e só habilita Salvar depois de escolher", async () => {
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo bairro" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo bairro" }))
    await usuario.type(janela.getByRole("textbox", { name: "Cidade" }), "Lorena")
    await usuario.type(janela.getByRole("textbox", { name: "Bairro" }), "Vila Nunes")
    await usuario.type(janela.getByRole("textbox", { name: "Taxa" }), "9")
    expect(janela.getByRole("button", { name: "Salvar" })).toBeDisabled()

    await usuario.click(janela.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(await screen.findByRole("option", { name: "Zona Sul" }))
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))

    await waitFor(async () => expect(await bairroDe(ZONA_SUL, "Vila Nunes")).toBeDefined())
    expect(await bairroDe(CENTRO, "Vila Nunes")).toBeUndefined()
  })

  test("com uma filial escolhida, novo bairro não pergunta a filial", async () => {
    useFilialAtual.setState({ escolha: CENTRO })
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo bairro" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo bairro" }))
    expect(janela.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
    expect(janela.getByRole("button", { name: "Salvar" })).toBeEnabled()
  })
})

describe("PaginaBairros consolidada: lote de uma filial por vez", {
  timeout: PRAZO_DA_TELA,
}, () => {
  test("marcar um bairro de uma filial desabilita a seleção dos de outras", async () => {
    const usuario = await abrir()
    const daZonaSul = linhaDa("Vila Ema", "Zona Sul")

    await usuario.click(daZonaSul.getByRole("checkbox"))
    expect(await screen.findByRole("toolbar", { name: "1 bairro selecionado" })).toBeInTheDocument()
    expect(linhaDa("Vila Ema", "Centro").getByRole("checkbox")).toBeDisabled()
    expect(linhaDa("Vila Ema", "Burger House").getByRole("checkbox")).toBeDisabled()
    expect(daZonaSul.getByRole("checkbox")).toBeEnabled()

    await usuario.click(daZonaSul.getByRole("checkbox"))
    await waitFor(() => expect(screen.queryByRole("toolbar")).not.toBeInTheDocument())
    expect(linhaDa("Vila Ema", "Centro").getByRole("checkbox")).toBeEnabled()
  })

  test("selecionar todos marca só as linhas da primeira filial exibida", async () => {
    const usuario = await abrir()
    const quantosNoCentro = (await bairrosDe(CENTRO)).length

    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos" }))
    expect(
      await screen.findByRole("toolbar", { name: `${quantosNoCentro} bairros selecionados` }),
    ).toBeInTheDocument()
    expect(linhaDa("Vila Ema", "Centro").getByRole("checkbox")).toBeChecked()
    expect(linhaDa("Vila Ema", "Zona Sul").getByRole("checkbox")).not.toBeChecked()
  })

  test("mudar a taxa em lote altera só os bairros da filial marcada", async () => {
    const usuario = await abrir()
    await usuario.click(linhaDa("Vila Ema", "Zona Sul").getByRole("checkbox"))
    await usuario.click(linhaDa("Urbanova", "Zona Sul").getByRole("checkbox"))
    const acoes = within(await screen.findByRole("toolbar", { name: "2 bairros selecionados" }))

    await usuario.click(acoes.getByRole("button", { name: "Mudar taxa" }))
    const janela = within(screen.getByRole("dialog", { name: "Mudar a taxa de 2 bairros" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nova taxa" }), "13")
    await usuario.click(janela.getByRole("button", { name: "Aplicar" }))

    await waitFor(async () => expect((await bairroDe(ZONA_SUL, "Vila Ema"))?.taxa).toBe(13))
    expect((await bairroDe(ZONA_SUL, "Urbanova"))?.taxa).toBe(13)
    expect((await bairroDe(CENTRO, "Vila Ema"))?.taxa).not.toBe(13)
    expect((await bairroDe(CENTRO, "Urbanova"))?.taxa).not.toBe(13)
  })

  test("desativar em lote altera só os bairros da filial marcada", async () => {
    const usuario = await abrir()
    await usuario.click(linhaDa("Vila Ema", "Zona Sul").getByRole("checkbox"))
    const acoes = within(await screen.findByRole("toolbar", { name: "1 bairro selecionado" }))
    await usuario.click(acoes.getByRole("button", { name: "Desativar" }))

    await waitFor(async () => expect((await bairroDe(ZONA_SUL, "Vila Ema"))?.ativo).toBe(false))
    expect((await bairroDe(CENTRO, "Vila Ema"))?.ativo).toBe(true)
    expect((await bairroDe(BURGER, "Vila Ema"))?.ativo).toBe(true)
  })
})
