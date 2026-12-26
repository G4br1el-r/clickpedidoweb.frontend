import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Produto } from "@/lib/admin/dados/tipos"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaPdv } from "./pagina-pdv"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <ProvedorDeTela tela="pdv">{children}</ProvedorDeTela>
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

async function produtoSimples() {
  const lista = await servidorDo("pizzaria").produtos.listar()
  return lista.find((produto) => produto.grupos.length === 0 && produto.disponivel) as Produto
}

const botao = (nome: string) => {
  const cartao = within(screen.getByRole("list", { name: "Produtos" }))
    .getByText(nome, { exact: false, selector: "span" })
    .closest("button")
  if (!cartao) throw new Error(`Cartão de ${nome} não encontrado`)
  return cartao
}

async function abrirComVendaPronta() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaPdv />
    </Provedores>,
  )
  await screen.findByRole("searchbox", { name: "Buscar no cardápio" })
  await within(
    await screen.findByRole("list", { name: "Produtos" }, { timeout: 8000 }),
  ).findAllByRole("listitem")
  await usuario.click(botao((await produtoSimples()).nome))
  await usuario.click(caixa().getByRole("radio", { name: "Pix" }))
  return usuario
}

const caixa = () => within(screen.getByRole("region", { name: "Venda" }))
const temCadeado = (elemento: HTMLElement) => elemento.querySelector("[data-cadeado]") !== null

const MOMENTO_FIXO = "2026-11-13T20:30:00-03:00"

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(MOMENTO_FIXO))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("PDV: permissões", () => {
  test("só com ver, finalizar a venda fica travado com cadeado e motivo", async () => {
    verComoPerfil(somenteVer())
    const usuario = await abrirComVendaPronta()

    const finalizar = caixa().getByRole("button", { name: /Finalizar venda/ })
    expect(finalizar).toBeDisabled()
    expect(temCadeado(finalizar)).toBe(true)

    await usuario.hover(finalizar.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("só com ver, o atalho F9 não finaliza a venda", async () => {
    verComoPerfil(somenteVer())
    const usuario = await abrirComVendaPronta()

    await usuario.keyboard("{F9}")

    expect(screen.queryByRole("dialog", { name: /^Venda #\d+/ })).not.toBeInTheDocument()
    expect(await servidorDo("pizzaria").pdv.ultimasVendas()).toEqual([])
  })

  test("só com ver, o desconto e o item avulso ficam travados", async () => {
    verComoPerfil(somenteVer())
    await abrirComVendaPronta()

    expect(caixa().getByRole("button", { name: "5%" })).toBeDisabled()
    expect(caixa().getByRole("button", { name: "10%" })).toBeDisabled()
    expect(caixa().getByRole("radio", { name: "R$" })).toBeDisabled()
    expect(caixa().getByRole("radio", { name: "%" })).toBeDisabled()
    expect(caixa().getByRole("textbox", { name: "Desconto" })).toBeDisabled()
    const lancamento = within(screen.getByRole("region", { name: "Lançamento rápido" }))
    const incluir = lancamento.getByRole("button", { name: "Incluir item avulso" })
    expect(incluir).toBeDisabled()
    expect(temCadeado(incluir)).toBe(true)
    expect(lancamento.getByRole("textbox", { name: "Item avulso" })).toBeDisabled()
    expect(lancamento.getByRole("spinbutton", { name: "Qtd." })).toBeDisabled()
    expect(lancamento.getByRole("textbox", { name: "Valor" })).toBeDisabled()
  })

  test("com criar, finalizar, desconto e item avulso ficam liberados", async () => {
    verComoPerfil(permissoesCompletas())
    await abrirComVendaPronta()

    expect(caixa().getByRole("button", { name: /Finalizar venda/ })).toBeEnabled()
    expect(caixa().getByRole("button", { name: "5%" })).toBeEnabled()
    expect(caixa().getByRole("button", { name: "10%" })).toBeEnabled()
    expect(caixa().getByRole("radio", { name: "R$" })).toBeEnabled()
    expect(caixa().getByRole("textbox", { name: "Desconto" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Incluir item avulso" })).toBeEnabled()
    expect(screen.getByRole("textbox", { name: "Item avulso" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, finaliza a venda com F9", async () => {
    const usuario = await abrirComVendaPronta()

    await usuario.keyboard("{F9}")

    expect(await screen.findByRole("dialog", { name: /^Venda #\d+/ })).toBeInTheDocument()
  })
})
