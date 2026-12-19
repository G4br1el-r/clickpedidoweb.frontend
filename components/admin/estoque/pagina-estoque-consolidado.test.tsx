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
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { servidorDa } from "@/lib/admin/dados/servidores"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaEstoque } from "./pagina-estoque"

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

const [CENTRO, ZONA_SUL] = FILIAIS_DEMO
const centro = () => servidorDa(CENTRO)
const zonaSul = () => servidorDa(ZONA_SUL)

const PRIMEIRO_MINIMO = 5
const SALDO_BAIXO = 3
const SALDO_FOLGADO = 40

async function controlar(api: ReturnType<typeof centro>, id: string, contado: number) {
  await api.estoque.configurar(id, {
    controlar: true,
    minimo: PRIMEIRO_MINIMO,
    esgotarAoZerar: true,
  })
  await api.estoque.contagem(id, { contado })
}

async function produtosDeEstoque() {
  const [primeiro, segundo] = (await centro().produtos.listar()).filter(
    (produto) => produto.ativo && produto.grupos.length === 0,
  )
  await controlar(centro(), primeiro.id, SALDO_BAIXO)
  await controlar(zonaSul(), primeiro.id, SALDO_FOLGADO)
  await controlar(centro(), segundo.id, SALDO_FOLGADO)
  await controlar(zonaSul(), segundo.id, SALDO_FOLGADO)
  return { primeiro, segundo }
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

const grupo = (filial: string) =>
  within(screen.getByRole("rowgroup", { name: `Estoque de ${filial}` }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaEstoque consolidada", { timeout: 15_000 }, () => {
  test("os produtos aparecem agrupados por filial, cada grupo com o seu título", async () => {
    const { primeiro } = await produtosDeEstoque()
    await abrir()

    expect(screen.getByRole("heading", { name: "Centro" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Zona Sul" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Burger House" })).toBeInTheDocument()
    expect(grupo("Centro").getByRole("row", { name: primeiro.nome })).toHaveTextContent("Baixo")
    expect(grupo("Zona Sul").getByRole("row", { name: primeiro.nome })).toHaveTextContent("OK")
  })

  test("a filial sem produto na lista filtrada some da tabela", async () => {
    const doCentro = new Set((await centro().produtos.listar()).map((produto) => produto.nome))
    const doBurger = (await servidorDa(FILIAIS_DEMO[2]).produtos.listar()).find(
      (produto) => produto.estoque?.controlar && !doCentro.has(produto.nome),
    )
    const usuario = await abrir()

    await usuario.type(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      doBurger?.nome ?? "",
    )

    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Centro" })).not.toBeInTheDocument(),
    )
    expect(screen.queryByRole("heading", { name: "Zona Sul" })).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Burger House" })).toBeInTheDocument()
  })

  test("a entrada vale para a filial do produto, mesmo com o mesmo id em outra", async () => {
    const { primeiro } = await produtosDeEstoque()
    const usuario = await abrir()

    await usuario.click(
      grupo("Zona Sul").getByRole("button", { name: `Ações de ${primeiro.nome}` }),
    )
    await usuario.click(await screen.findByRole("menuitem", { name: "Entrada" }))
    const janela = within(screen.getByRole("dialog", { name: `Entrada de ${primeiro.nome}` }))
    await usuario.type(janela.getByRole("spinbutton", { name: "Quantidade" }), "10")
    await usuario.click(janela.getByRole("button", { name: "Registrar entrada" }))

    expect(await screen.findByText("Entrada registrada.")).toBeInTheDocument()
    const saldo = async (api: ReturnType<typeof centro>) =>
      (await api.produtos.listar()).find((produto) => produto.id === primeiro.id)?.estoque
        ?.quantidade
    await waitFor(async () => expect(await saldo(zonaSul())).toBe(50))
    expect(await saldo(centro())).toBe(3)
  })

  test("o histórico mostra os movimentos da filial do produto", async () => {
    const { primeiro } = await produtosDeEstoque()
    await zonaSul().estoque.entrada(primeiro.id, {
      quantidade: 7,
      observacao: "Reposição da Zona Sul",
    })
    const usuario = await abrir()

    await usuario.click(grupo("Centro").getByRole("button", { name: `Ações de ${primeiro.nome}` }))
    await usuario.click(await screen.findByRole("menuitem", { name: "Histórico" }))
    const doCentro = within(
      await screen.findByRole("dialog", { name: `Histórico de ${primeiro.nome}` }),
    )
    await doCentro.findByText("Contagem")
    expect(doCentro.queryByText(/Reposição da Zona Sul/)).not.toBeInTheDocument()
  })

  test("o histórico da Zona Sul traz os movimentos dela", async () => {
    const { primeiro } = await produtosDeEstoque()
    await zonaSul().estoque.entrada(primeiro.id, {
      quantidade: 7,
      observacao: "Reposição da Zona Sul",
    })
    const usuario = await abrir()

    await usuario.click(
      grupo("Zona Sul").getByRole("button", { name: `Ações de ${primeiro.nome}` }),
    )
    await usuario.click(await screen.findByRole("menuitem", { name: "Histórico" }))
    const daZona = within(
      await screen.findByRole("dialog", { name: `Histórico de ${primeiro.nome}` }),
    )

    expect(await daZona.findByText(/Reposição da Zona Sul/)).toBeInTheDocument()
  })

  test("marcar um produto de uma filial trava os das outras até limpar a seleção", async () => {
    const { primeiro } = await produtosDeEstoque()
    const usuario = await abrir()
    const marcadorDe = (filial: string) =>
      grupo(filial).getByRole("checkbox", { name: `Selecionar o produto ${primeiro.nome}` })

    await usuario.click(marcadorDe("Centro"))

    expect(marcadorDe("Centro")).toBeChecked()
    expect(marcadorDe("Zona Sul")).not.toBeChecked()
    expect(marcadorDe("Zona Sul")).toBeDisabled()
    const barra = await screen.findByRole("region", { name: "Ações em lote" })
    expect(barra).toHaveTextContent("1 produto selecionado")

    await usuario.click(within(barra).getByRole("button", { name: "Limpar seleção" }))
    await waitFor(() => expect(marcadorDe("Zona Sul")).toBeEnabled())
  })

  test("selecionar todos pega só as linhas da primeira filial exibida", async () => {
    await produtosDeEstoque()
    const usuario = await abrir()

    await usuario.click(
      screen.getByRole("checkbox", { name: "Selecionar todos os produtos de Centro" }),
    )

    expect(await screen.findByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      "22 produtos selecionados",
    )
    for (const marcador of grupo("Zona Sul").getAllByRole("checkbox", {
      name: /^Selecionar o produto /,
    })) {
      expect(marcador).toBeDisabled()
    }
  })

  test("o mínimo em lote vale só para a filial dos produtos marcados", async () => {
    const { primeiro, segundo } = await produtosDeEstoque()
    const usuario = await abrir()
    for (const nome of [primeiro.nome, segundo.nome]) {
      await usuario.click(
        grupo("Centro").getByRole("checkbox", { name: `Selecionar o produto ${nome}` }),
      )
    }
    const barra = await screen.findByRole("region", { name: "Ações em lote" })
    await usuario.click(within(barra).getByRole("button", { name: "Definir mínimo" }))
    const janela = within(
      await screen.findByRole("dialog", { name: "Definir mínimo de 2 produtos" }),
    )
    await usuario.type(janela.getByRole("spinbutton", { name: "Estoque mínimo" }), "37")
    await usuario.click(janela.getByRole("button", { name: "Aplicar mínimo" }))

    expect(await screen.findByText("Mínimo de 2 produtos atualizado.")).toBeInTheDocument()
    const minimo = async (api: ReturnType<typeof centro>, id: string) =>
      (await api.produtos.listar()).find((produto) => produto.id === id)?.estoque?.minimo
    expect(await minimo(centro(), primeiro.id)).toBe(37)
    expect(await minimo(centro(), segundo.id)).toBe(37)
    expect(await minimo(zonaSul(), primeiro.id)).toBe(PRIMEIRO_MINIMO)
    expect(await minimo(zonaSul(), segundo.id)).toBe(PRIMEIRO_MINIMO)
  })
})

describe("PaginaEstoque com uma filial escolhida", { timeout: 15_000 }, () => {
  test("lista só os produtos dela, sem título de grupo", async () => {
    const { primeiro } = await produtosDeEstoque()
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    await abrir()

    expect(screen.queryByRole("heading", { name: "Zona Sul" })).not.toBeInTheDocument()
    expect(screen.getAllByRole("row", { name: primeiro.nome })).toHaveLength(1)
  })
})
