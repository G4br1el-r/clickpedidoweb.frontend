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
import type { Produto } from "@/lib/admin/dados/tipos"
import { useGarcom } from "@/lib/admin/garcom"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaGarcom } from "./pagina-garcom"

vi.mock("react-to-print", () => ({ useReactToPrint: () => () => {} }))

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

async function produtoSimples() {
  const lista = await api().produtos.listar()
  return lista.find((produto) => produto.grupos.length === 0 && produto.disponivel) as Produto
}

const botao = (nome: string) => {
  const cartao = within(screen.getByRole("list", { name: "Produtos" }))
    .getByText(nome, { exact: false, selector: "span" })
    .closest("button")
  if (!cartao) throw new Error(`Cartão de ${nome} não encontrado`)
  return cartao
}

async function abrir() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaGarcom />
    </Provedores>,
  )
  await within(
    await screen.findByRole("list", { name: "Produtos" }, { timeout: 8000 }),
  ).findAllByRole("listitem")
  return usuario
}

async function escolherMesa(usuario: ReturnType<typeof userEvent.setup>, nome: RegExp) {
  await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
  await usuario.click(
    await screen.findByRole("button", { name: new RegExp(nome.source.replace("^", "^Abrir ")) }),
  )
}

const bandeja = () => within(screen.getByRole("region", { name: "Bandeja" }))
const comandasDa = async (mesaId: string) => {
  const mesa = (await api().mesas.listar()).find((item) => item.id === mesaId)
  return Promise.all((mesa?.pedidosAtivosIds ?? []).map((id) => api().pedidos.buscar(id)))
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  localStorage.clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useGarcom.setState(useGarcom.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("Garçom: várias comandas", () => {
  test("mesa com uma comanda só abre direto: o lançamento soma nela, sem escolher nada", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    const existente = await lancar(mesa.id, "Água", 4)
    const usuario = await abrir()
    const simples = await produtoSimples()

    await escolherMesa(usuario, /^Mesa 71\b/)
    await usuario.click(botao(simples.nome))
    await usuario.click(bandeja().getByRole("button", { name: "Lançar na mesa" }))

    await waitFor(async () => expect((await comandasDa(mesa.id)).length).toBe(1))
    expect((await comandasDa(mesa.id))[0]?.id).toBe(existente.id)
    expect((await comandasDa(mesa.id))[0]?.itens).toHaveLength(2)
  })

  test("com duas comandas, o garçom escolhe em qual lançar", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    const segunda = await lancar(mesa.id, "Suco", 10, { novaComanda: true, nomeComanda: "Casal B" })
    const usuario = await abrir()
    const simples = await produtoSimples()
    await escolherMesa(usuario, /^Mesa 71\b/)
    await usuario.click(botao(simples.nome))

    expect(bandeja().getByRole("button", { name: "Lançar na mesa" })).toBeDisabled()
    expect(bandeja().getByText("Escolha a comanda.")).toBeInTheDocument()

    await usuario.click(screen.getByRole("radio", { name: "Casal B" }))
    await usuario.click(bandeja().getByRole("button", { name: "Lançar na mesa" }))

    await waitFor(async () =>
      expect((await api().pedidos.buscar(segunda.id))?.itens).toHaveLength(2),
    )
    expect((await comandasDa(mesa.id))[0]?.itens).toHaveLength(1)
  })

  test("'Nova comanda' abre outra na mesma mesa, com o nome digitado", async () => {
    const mesa = await api().mesas.criar({ numero: 71 })
    await lancar(mesa.id, "Água", 4)
    const usuario = await abrir()
    const simples = await produtoSimples()
    await escolherMesa(usuario, /^Mesa 71\b/)

    await usuario.click(screen.getByRole("radio", { name: "Nova comanda" }))
    await usuario.type(screen.getByRole("textbox", { name: "Nome da comanda" }), "Aniversário")
    await usuario.click(botao(simples.nome))
    await usuario.click(bandeja().getByRole("button", { name: "Lançar na mesa" }))

    await waitFor(async () => expect((await comandasDa(mesa.id)).length).toBe(2))
    expect((await comandasDa(mesa.id))[1]?.mesa?.nomeComanda).toBe("Aniversário")
  })

  test("mesas juntadas aparecem como uma opção só, e o lançamento vai para o grupo", async () => {
    const quatro = await api().mesas.criar({ numero: 71 })
    const cinco = await api().mesas.criar({ numero: 72 })
    await api().mesas.juntar([quatro.id, cinco.id])
    const usuario = await abrir()
    const simples = await produtoSimples()

    await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
    expect(await screen.findByRole("button", { name: /^Abrir Mesas 71\+72\b/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Abrir Mesa 71\b/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Abrir Mesa 72\b/ })).not.toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: /^Abrir Mesas 71\+72\b/ }))
    await usuario.click(botao(simples.nome))
    await usuario.click(bandeja().getByRole("button", { name: "Lançar na mesa" }))

    await waitFor(async () => expect((await comandasDa(quatro.id)).length).toBe(1))
    expect((await comandasDa(cinco.id)).length).toBe(1)
    expect(bandeja().getByRole("heading", { name: /Mesas 71\+72/ })).toBeInTheDocument()
  })

  test("o garçom junta mesas pelo 'Juntar' da própria mesa, que já vem marcada", async () => {
    await api().mesas.criar({ numero: 71 })
    await api().mesas.criar({ numero: 72 })
    const usuario = await abrir()

    await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
    await usuario.click(await screen.findByRole("button", { name: "Juntar a Mesa 71" }))
    const janela = within(await screen.findByRole("dialog", { name: "Juntar mesas" }))
    expect(janela.getByRole("checkbox", { name: "Mesa 71" })).toBeChecked()
    await usuario.click(janela.getByRole("checkbox", { name: "Mesa 72" }))
    await usuario.click(janela.getByRole("button", { name: "Juntar 2 mesas" }))

    await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
    expect(await screen.findByRole("button", { name: /^Abrir Mesas 71\+72\b/ })).toBeInTheDocument()
  })

  test("grupo sem comanda: o garçom pode separar as mesas", async () => {
    const quatro = await api().mesas.criar({ numero: 71 })
    const cinco = await api().mesas.criar({ numero: 72 })
    await api().mesas.juntar([quatro.id, cinco.id])
    const usuario = await abrir()
    await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
    await usuario.click(await screen.findByRole("button", { name: "Separar Mesas 71+72" }))

    expect(await screen.findByRole("button", { name: /^Abrir Mesa 71\b/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Abrir Mesa 72\b/ })).toBeInTheDocument()
  })
})
