import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { LancamentoMesa } from "@/lib/admin/dados/servidor"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaMesas } from "./pagina-mesas"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        {children}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  )
}

function telaGrande() {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta.includes("min-width"),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const api = () => servidorDo("pizzaria")

const lancar = (mesaId: string, nome: string, preco: number, extra: Partial<LancamentoMesa> = {}) =>
  api().mesas.lancar({
    mesaId,
    enviarParaCozinha: false,
    itens: [{ avulso: { nome, preco }, quantidade: 1 }],
    ...extra,
  })

async function abrir() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaMesas />
    </Provedores>,
  )
  await screen.findByRole("list", { name: "Mesas" }, { timeout: 8000 })
  return usuario
}

async function escolherAcao(usuario: ReturnType<typeof userEvent.setup>, nome: string) {
  await usuario.click(await screen.findByRole("button", { name: "Mais ações" }))
  await usuario.click(await screen.findByRole("menuitem", { name: nome }))
}

const cartao = (nome: RegExp) => screen.findByRole("button", { name: nome }, { timeout: 8000 })
const painel = (nome: RegExp) => within(screen.getByRole("dialog", { name: nome }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("Mesas: juntar mesas", () => {
  test("escolhendo as mesas em 'Juntar mesas', elas viram um cartão só", async () => {
    await api().mesas.criar({ numero: 71 })
    await api().mesas.criar({ numero: 72 })
    await api().mesas.criar({ numero: 73 })
    const usuario = await abrir()

    await usuario.click(await screen.findByRole("button", { name: "Juntar mesas" }))
    const janela = within(await screen.findByRole("dialog", { name: "Juntar mesas" }))
    await usuario.click(janela.getByRole("checkbox", { name: "Mesa 71" }))
    await usuario.click(janela.getByRole("checkbox", { name: "Mesa 73" }))
    await usuario.click(janela.getByRole("button", { name: "Juntar 2 mesas" }))

    expect(await cartao(/^Mesas 71\+73\b/)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /^Mesa 71\b/ })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: /^Mesa 73\b/ })).not.toBeInTheDocument()
    })
    expect(screen.getByRole("button", { name: /^Mesa 72\b/ })).toBeInTheDocument()
  })

  test("o botão só liga com duas mesas escolhidas, e mesa já juntada não aparece na lista", async () => {
    const quatro = await api().mesas.criar({ numero: 71 })
    const cinco = await api().mesas.criar({ numero: 72 })
    await api().mesas.criar({ numero: 73 })
    await api().mesas.criar({ numero: 74 })
    await api().mesas.juntar([quatro.id, cinco.id])
    const usuario = await abrir()

    await usuario.click(await screen.findByRole("button", { name: "Juntar mesas" }))
    const janela = within(await screen.findByRole("dialog", { name: "Juntar mesas" }))

    expect(janela.queryByRole("checkbox", { name: "Mesa 71" })).not.toBeInTheDocument()
    expect(janela.getByRole("button", { name: /^Juntar/ })).toBeDisabled()
    await usuario.click(janela.getByRole("checkbox", { name: "Mesa 73" }))
    expect(janela.getByRole("button", { name: /^Juntar/ })).toBeDisabled()
    await usuario.click(janela.getByRole("checkbox", { name: "Mesa 74" }))
    expect(janela.getByRole("button", { name: "Juntar 2 mesas" })).toBeEnabled()
  })

  test("o cartão do grupo soma as comandas e conta quantas são", async () => {
    const quatro = await api().mesas.criar({ numero: 71 })
    const cinco = await api().mesas.criar({ numero: 72 })
    await api().mesas.juntar([quatro.id, cinco.id])
    await lancar(quatro.id, "Água", 4)
    await lancar(cinco.id, "Suco", 10, { novaComanda: true })
    await abrir()

    const grupo = await cartao(/^Mesas 71\+72\b/)

    expect(grupo).toHaveTextContent("2 comandas")
    expect(grupo).toHaveTextContent("R$ 14,00")
  })

  test("grupo sem comanda: dá para separar as mesas pelo painel", async () => {
    const quatro = await api().mesas.criar({ numero: 71 })
    const cinco = await api().mesas.criar({ numero: 72 })
    await api().mesas.juntar([quatro.id, cinco.id])
    const usuario = await abrir()

    await usuario.click(await cartao(/^Mesas 71\+72\b/))
    await usuario.click(painel(/^Mesas 71\+72/).getByRole("button", { name: "Separar mesas" }))

    expect(await cartao(/^Mesa 71\b/)).toBeInTheDocument()
    expect(await cartao(/^Mesa 72\b/)).toBeInTheDocument()
  })

  test("com comanda aberta, 'Separar mesas' fica travado e explica por quê", async () => {
    const quatro = await api().mesas.criar({ numero: 71 })
    const cinco = await api().mesas.criar({ numero: 72 })
    await api().mesas.juntar([quatro.id, cinco.id])
    await lancar(quatro.id, "Água", 4)
    const usuario = await abrir()

    await usuario.click(await cartao(/^Mesas 71\+72\b/))
    const janela = painel(/^Mesas 71\+72/)

    await usuario.click(await screen.findByRole("button", { name: "Mais ações" }))
    expect(await screen.findByRole("menuitem", { name: "Separar mesas" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    expect(janela.getByText("Feche as comandas antes de separar as mesas.")).toBeInTheDocument()
  })
})

describe("Mesas: uma comanda", () => {
  test("o menu de ações fica no cabeçalho, junto do título, sem uma faixa só para ele", async () => {
    const mesa = await api().mesas.criar({ numero: 72 })
    await lancar(mesa.id, "Água", 4, { clienteNome: "Casal A" })
    const usuario = await abrir()

    await usuario.click(await cartao(/^Mesa 72\b/))
    const titulo = painel(/^Mesa 72/).getByRole("heading", { name: /^Mesa 72/ })
    const cabecalho = titulo.closest<HTMLElement>("[data-slot=sheet-header]")
    expect(cabecalho).not.toBeNull()
    expect(
      within(cabecalho as HTMLElement).getByRole("button", { name: "Mais ações" }),
    ).toBeVisible()
  })
})

describe("Mesas: várias comandas", () => {
  async function mesaComDuasComandas() {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4, { clienteNome: "Casal A" })
    await lancar(mesa.id, "Suco", 10, { novaComanda: true, nomeComanda: "Casal B" })
    return mesa
  }

  test("a mesa mostra uma aba por comanda e cada aba tem os seus itens e o seu total", async () => {
    await mesaComDuasComandas()
    const usuario = await abrir()

    await usuario.click(await cartao(/^Mesa 71\b/))
    const janela = painel(/^Mesa 71/)

    const abas = janela.getAllByRole("tab")
    expect(abas.map((aba) => aba.textContent)).toEqual(["Comanda 1", "Casal B"])
    expect(await janela.findByRole("listitem", { name: "Água" })).toBeInTheDocument()
    expect(janela.queryByRole("listitem", { name: "Suco" })).not.toBeInTheDocument()

    await usuario.click(janela.getByRole("tab", { name: "Casal B" }))
    expect(await janela.findByRole("listitem", { name: "Suco" })).toBeInTheDocument()
  })

  test("fechar a conta de uma comanda deixa a outra aberta e a mesa ocupada", async () => {
    await mesaComDuasComandas()
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))
    const janela = painel(/^Mesa 71/)

    await usuario.click(await janela.findByRole("button", { name: "Fechar conta" }))
    await usuario.click(
      within(await screen.findByRole("dialog", { name: /^Fechar a conta/ })).getByText("Pix"),
    )
    await usuario.click(
      within(screen.getByRole("dialog", { name: /^Fechar a conta/ })).getByRole("button", {
        name: /^Receber/,
      }),
    )

    await waitFor(() => expect(painel(/^Mesa 71/).queryAllByRole("tab")).toHaveLength(0))
    expect(await painel(/^Mesa 71/).findByRole("listitem", { name: "Suco" })).toBeInTheDocument()
  })

  test("'Nova comanda' abre uma comanda vazia com o nome escolhido", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))

    await escolherAcao(usuario, "Nova comanda")
    const nome = within(await screen.findByRole("dialog", { name: "Nova comanda" }))
    await usuario.type(nome.getByRole("textbox", { name: "Nome da comanda" }), "Aniversariante")
    await usuario.click(nome.getByRole("button", { name: "Abrir comanda" }))

    const abas = await painel(/^Mesa 71/).findAllByRole("tab")
    expect(abas.map((aba) => aba.textContent)).toEqual(["Comanda 1", "Aniversariante"])
    expect(abas[1]).toHaveAttribute("aria-selected", "true")
  })

  test("o item avulso entra na comanda da aba escolhida", async () => {
    await mesaComDuasComandas()
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))
    const janela = painel(/^Mesa 71/)
    await usuario.click(await janela.findByRole("tab", { name: "Casal B" }))

    await usuario.type(janela.getByRole("textbox", { name: "Item avulso" }), "Couvert")
    await usuario.type(janela.getByRole("textbox", { name: "Valor" }), "5")
    await usuario.click(janela.getByRole("button", { name: "Incluir item avulso" }))

    expect(await janela.findByRole("listitem", { name: "Couvert" })).toBeInTheDocument()
    expect(janela.getByRole("listitem", { name: "Suco" })).toBeInTheDocument()
  })

  test("'Juntar comandas' só existe com duas ou mais e reúne as escolhidas", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))
    await usuario.click(await screen.findByRole("button", { name: "Mais ações" }))
    expect(screen.queryByRole("menuitem", { name: "Juntar comandas" })).not.toBeInTheDocument()
  })

  test("com três comandas, junta a 1 e a 3 e a 2 fica separada", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    await lancar(mesa.id, "Suco", 10, { novaComanda: true, nomeComanda: "Casal B" })
    await lancar(mesa.id, "Cerveja", 12, { novaComanda: true, nomeComanda: "Casal C" })
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))
    const _janela = painel(/^Mesa 71/)

    await escolherAcao(usuario, "Juntar comandas")
    const escolha = within(await screen.findByRole("dialog", { name: "Juntar comandas" }))
    await usuario.click(escolha.getByRole("checkbox", { name: "Comanda 1" }))
    await usuario.click(escolha.getByRole("checkbox", { name: "Casal C" }))
    await usuario.click(escolha.getByRole("button", { name: "Juntar 2 comandas" }))

    await waitFor(() =>
      expect(
        painel(/^Mesa 71/)
          .getAllByRole("tab")
          .map((aba) => aba.textContent),
      ).toEqual(["Comanda 1 + Casal C", "Casal B"]),
    )
    expect(await painel(/^Mesa 71/).findByRole("listitem", { name: "Cerveja" })).toBeInTheDocument()
    expect(painel(/^Mesa 71/).getByRole("listitem", { name: "Água" })).toBeInTheDocument()
  })

  test("'Dividir comanda' leva os itens e as quantidades escolhidas para uma comanda nova", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await api().mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [
        { avulso: { nome: "Cerveja", preco: 12 }, quantidade: 3 },
        { avulso: { nome: "Porção", preco: 30 }, quantidade: 1 },
      ],
    })
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))

    await escolherAcao(usuario, "Dividir comanda")
    const divisao = within(await screen.findByRole("dialog", { name: "Dividir comanda" }))
    await usuario.click(divisao.getByRole("button", { name: "Mais um Cerveja" }))
    await usuario.click(divisao.getByRole("button", { name: "Mais um Cerveja" }))
    await usuario.click(divisao.getByRole("button", { name: "Dividir" }))

    const janela = painel(/^Mesa 71/)
    await waitFor(() => expect(janela.getAllByRole("tab")).toHaveLength(2))
    const abas = janela.getAllByRole("tab")
    expect(abas[1]).toHaveAttribute("aria-selected", "true")
    const item = await janela.findByRole("listitem", { name: "Cerveja" })
    expect(item).toHaveTextContent("R$ 24,00")
    await usuario.click(abas[0])
    expect(await janela.findByRole("listitem", { name: "Porção" })).toBeInTheDocument()
  })

  test("o dividir recusa levar tudo", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))

    await escolherAcao(usuario, "Dividir comanda")
    const divisao = within(await screen.findByRole("dialog", { name: "Dividir comanda" }))
    await usuario.click(divisao.getByRole("button", { name: "Mais um Água" }))

    expect(divisao.getByRole("button", { name: "Dividir" })).toBeDisabled()
    expect(divisao.getByText("Deixe pelo menos um item na comanda de origem.")).toBeInTheDocument()
  })

  test("comanda vazia ao lado de outra: 'Descartar comanda' em vez de liberar a mesa", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    await api().mesas.abrirComanda(mesa.id, "Extra")
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))
    const janela = painel(/^Mesa 71/)

    await usuario.click(await janela.findByRole("tab", { name: "Extra" }))
    await usuario.click(await janela.findByRole("button", { name: "Descartar comanda" }))

    await waitFor(() => expect(painel(/^Mesa 71/).queryAllByRole("tab")).toHaveLength(0))
    expect(await painel(/^Mesa 71/).findByRole("listitem", { name: "Água" })).toBeInTheDocument()
  })

  test("renomear a comanda muda o nome da aba", async () => {
    await mesaComDuasComandas()
    const usuario = await abrir()
    await usuario.click(await cartao(/^Mesa 71\b/))
    const janela = painel(/^Mesa 71/)

    await escolherAcao(usuario, "Renomear comanda")
    const campo = within(await screen.findByRole("dialog", { name: "Renomear comanda" })).getByRole(
      "textbox",
      { name: "Nome da comanda" },
    )
    await usuario.clear(campo)
    await usuario.type(campo, "Rodízio{enter}")

    expect(await janela.findByRole("tab", { name: "Rodízio" })).toBeInTheDocument()
  })
})
