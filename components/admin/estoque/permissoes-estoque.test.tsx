import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Produto } from "@/lib/admin/dados/tipos"
import { situacaoEstoque } from "@/lib/admin/regras/estoque"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { JanelaConfigurar, JanelaContagem, JanelaEntrada, JanelaSaida } from "./janelas-estoque"
import { PaginaEstoque } from "./pagina-estoque"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          <ProvedorDeTela tela="estoque">{children}</ProvedorDeTela>
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

const api = () => servidorDo("adega")

async function produtoOk(): Promise<Produto> {
  const produtos = await api().produtos.listar()
  return produtos.find(
    (produto) => produto.estoque?.controlar && situacaoEstoque(produto.estoque) === "ok",
  ) as Produto
}

async function abrir() {
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaEstoque />
    </Provedores>,
  )
  await screen.findByRole("table", { name: "Estoque" }, { timeout: 8000 })
  return usuario
}

const linha = (nome: string) => within(screen.getByRole("row", { name: nome }))
const temCadeado = (elemento: HTMLElement) => elemento.querySelector("[data-cadeado]") !== null

async function abrirMenu(usuario: ReturnType<typeof userEvent.setup>, produto: Produto) {
  const busca = screen.getByRole("searchbox", { name: "Buscar produto" })
  await usuario.clear(busca)
  await usuario.paste(produto.nome)
  await usuario.click(linha(produto.nome).getByRole("button", { name: `Ações de ${produto.nome}` }))
}

beforeEach(async () => {
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "adega" }, true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Estoque: permissões", { timeout: 15_000 }, () => {
  test("só com ver, o menu trava entrada, saída, contagem e configurar com cadeado", async () => {
    verComoPerfil(somenteVer(), "adega")
    const produto = await produtoOk()
    const usuario = await abrir()
    await abrirMenu(usuario, produto)

    for (const nome of ["Entrada", "Saída", "Contagem", "Configurar"]) {
      const item = await screen.findByRole("menuitem", { name: nome })
      expect(item).toHaveAttribute("data-disabled")
      expect(temCadeado(item)).toBe(true)
    }
    const historico = screen.getByRole("menuitem", { name: "Histórico" })
    expect(historico).not.toHaveAttribute("data-disabled")
    expect(temCadeado(historico)).toBe(false)
  })

  test("só com ver, definir o mínimo em lote fica travado com cadeado e motivo", async () => {
    verComoPerfil(somenteVer(), "adega")
    const usuario = await abrir()
    await usuario.click(screen.getAllByRole("checkbox", { name: /^Selecionar o produto / })[0])

    const barra = await screen.findByRole("region", { name: "Ações em lote" })
    const definir = within(barra).getByRole("button", { name: "Definir mínimo" })
    expect(definir).toBeDisabled()
    expect(temCadeado(definir)).toBe(true)
    await usuario.hover(definir.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
    expect(within(barra).getByRole("button", { name: "Limpar seleção" })).toBeEnabled()
  })

  test("só com ver, o botão de registrar de cada janela fica travado", async () => {
    verComoPerfil(somenteVer(), "adega")
    const produto = await produtoOk()
    const aoFechar = () => {}
    const janelas: [ReactNode, string][] = [
      [<JanelaEntrada key="e" produto={produto} aoFechar={aoFechar} />, "Registrar entrada"],
      [<JanelaSaida key="s" produto={produto} aoFechar={aoFechar} />, "Registrar saída"],
      [<JanelaContagem key="c" produto={produto} aoFechar={aoFechar} />, "Registrar contagem"],
      [<JanelaConfigurar key="x" produto={produto} aoFechar={aoFechar} />, "Salvar"],
    ]
    for (const [janela, botao] of janelas) {
      const { unmount } = render(<Provedores>{janela}</Provedores>)
      const registrar = await screen.findByRole("button", { name: botao })
      expect(registrar).toBeDisabled()
      expect(temCadeado(registrar)).toBe(true)
      unmount()
    }
  })

  test("com ver e editar, o menu e o lote ficam liberados", async () => {
    verComoPerfil(permissoesCompletas(), "adega")
    const produto = await produtoOk()
    const usuario = await abrir()
    await abrirMenu(usuario, produto)

    for (const nome of ["Entrada", "Saída", "Contagem", "Configurar", "Histórico"]) {
      expect(await screen.findByRole("menuitem", { name: nome })).not.toHaveAttribute(
        "data-disabled",
      )
    }
    await usuario.keyboard("{Escape}")
    await usuario.clear(screen.getByRole("searchbox", { name: "Buscar produto" }))
    await usuario.click(screen.getAllByRole("checkbox", { name: /^Selecionar o produto / })[0])
    const barra = await screen.findByRole("region", { name: "Ações em lote" })
    expect(within(barra).getByRole("button", { name: "Definir mínimo" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, continua com tudo liberado", async () => {
    const produto = await produtoOk()
    const usuario = await abrir()
    await abrirMenu(usuario, produto)

    expect(await screen.findByRole("menuitem", { name: "Entrada" })).not.toHaveAttribute(
      "data-disabled",
    )
    expect(screen.getByRole("menuitem", { name: "Configurar" })).not.toHaveAttribute(
      "data-disabled",
    )
  })
})
