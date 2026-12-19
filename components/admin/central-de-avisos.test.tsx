import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { useAvisosVistos } from "@/lib/admin/avisos-vistos"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Produto } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { CentralDeAvisos } from "./central-de-avisos"

beforeEach(() => {
  localStorage.clear()
  reiniciarServidores()
  useAvisosVistos.setState(useAvisosVistos.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

async function comEstoqueCritico() {
  const api = servidorDo("pizzaria")
  const [primeiro, segundo] = await api.produtos.listar()
  if (!primeiro || !segundo) throw new Error("A pizzaria de demonstração precisa de produtos")
  const produtos: Produto[] = [
    { ...primeiro, estoque: { controlar: true, quantidade: 0, minimo: 2 } },
    { ...segundo, estoque: { controlar: true, quantidade: 1, minimo: 5 } },
  ] as Produto[]
  vi.spyOn(api.produtos, "listar").mockResolvedValue(produtos)
  vi.spyOn(api.pedidos, "listar").mockResolvedValue([])
}

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <CentralDeAvisos />
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

describe("CentralDeAvisos", () => {
  test("o sino conta os avisos novos e a lista leva para a tela certa", async () => {
    await comEstoqueCritico()
    const usuario = userEvent.setup()
    renderizar()

    const sino = await screen.findByRole("button", { name: /^Avisos: \d+ novos?$/ })
    await usuario.click(sino)

    const lista = within(await screen.findByRole("list", { name: "Avisos" }))
    expect(lista.getByText("1 produto zerado no estoque")).toBeInTheDocument()
    expect(lista.getByText("1 produto com estoque baixo")).toBeInTheDocument()
    expect(lista.getAllByRole("link", { name: "Ver estoque" })[0]).toHaveAttribute(
      "href",
      "/admin/estoque",
    )
  })

  test("depois de abrir e fechar, os avisos deixam de contar como novos", async () => {
    await comEstoqueCritico()
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(await screen.findByRole("button", { name: /^Avisos: / }))
    await screen.findByRole("list", { name: "Avisos" })
    await usuario.keyboard("{Escape}")

    expect(await screen.findByRole("button", { name: "Avisos" })).toBeInTheDocument()
  })

  test("quem não pode ver o estoque não recebe aviso do estoque", async () => {
    await comEstoqueCritico()
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-garcom" })
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(await screen.findByRole("button", { name: /^Avisos/ }))

    expect(await screen.findByText("Tudo em dia por aqui.")).toBeInTheDocument()
    expect(screen.queryByText(/estoque/)).not.toBeInTheDocument()
  })
})
