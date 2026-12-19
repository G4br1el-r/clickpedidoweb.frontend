import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { colunaDoQuadro } from "../exibicao/coluna-de-teste"
import { PaginaFila } from "./pagina-fila"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: 1200,
  } as DOMRect)
  return render(
    <Provedores>
      <ProvedorDeTela tela="fila">
        <PaginaFila intervaloSimulacao={60_000} />
      </ProvedorDeTela>
    </Provedores>,
  )
}

const coluna = (nome: string) => colunaDoQuadro(nome)

async function abrirDetalhesDoPrimeiroNovo(usuario: ReturnType<typeof userEvent.setup>) {
  const [cartao] = (await coluna("Novos")).getAllByRole("article")
  const numero = within(cartao).getByRole("heading").textContent ?? ""
  await usuario.click(within(cartao).getByRole("button", { name: /^Detalhes de #/ }))
  return within(await screen.findByRole("dialog", { name: `Pedido ${numero}` }))
}

beforeEach(async () => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  usePreferenciasFila.setState({ ...usePreferenciasFila.getInitialState(), simular: false }, true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("PaginaFila com permissões", () => {
  test("quem só vê não abre nem fecha a loja, e o tooltip diz o motivo", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")

    const chave = screen.getByRole("switch", { name: "Loja aberta" })
    expect(chave).toBeDisabled()
    await usuario.hover(chave.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("quem só vê não liga nem desliga a entrega", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")

    const chave = screen.getByRole("switch", { name: "Entrega" })
    expect(chave).toBeDisabled()
    expect(chave).toBeChecked()
    await usuario.click(chave)
    expect(screen.getByRole("switch", { name: "Entrega" })).toBeChecked()
  })

  test("as preferências locais continuam livres para quem só vê", async () => {
    verComoPerfil(somenteVer())
    renderizar()
    await coluna("Novos")

    expect(screen.getByRole("switch", { name: "Alerta sonoro" })).toBeEnabled()
    expect(screen.getByRole("switch", { name: "Simular pedidos chegando" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Testar" })).toBeEnabled()
  })

  test("quem só vê não avança os cartões, mas abre os detalhes", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    renderizar()

    const [cartao] = (await coluna("Novos")).getAllByRole("article")
    expect(within(cartao).getByRole("button", { name: "Iniciar preparo" })).toBeDisabled()
    expect(within(cartao).getByRole("button", { name: /^Detalhes de #/ })).toBeEnabled()
    await usuario.click(within(cartao).getByRole("button", { name: /^Detalhes de #/ }))
    expect(await screen.findByRole("dialog", { name: /^Pedido #/ })).toBeInTheDocument()
  })

  test("os detalhes abertos na fila herdam a permissão da fila: nada habilitado para quem só vê", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    renderizar()

    const detalhes = await abrirDetalhesDoPrimeiroNovo(usuario)

    expect(detalhes.getByRole("button", { name: "Iniciar preparo" })).toBeDisabled()
    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeDisabled()
    expect(detalhes.getByRole("button", { name: /cupom$/ })).toBeEnabled()
  })

  test("a fila não tem excluir: quem edita na fila também cancela pelos detalhes", async () => {
    verComoPerfil({ ...somenteVer(), fila: ["ver", "editar"] })
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")
    expect(screen.getByRole("switch", { name: "Entrega" })).toBeEnabled()
    expect(screen.getByRole("switch", { name: "Loja aberta" })).toBeEnabled()

    const detalhes = await abrirDetalhesDoPrimeiroNovo(usuario)

    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeEnabled()
    expect(detalhes.getByRole("button", { name: "Iniciar preparo" })).toBeEnabled()
  })

  test("a permissão vale a da tela onde os detalhes estão: editar em pedidos não libera a fila", async () => {
    verComoPerfil({ ...somenteVer(), pedidos: ["ver", "editar", "excluir"] })
    const usuario = userEvent.setup()
    renderizar()

    const detalhes = await abrirDetalhesDoPrimeiroNovo(usuario)

    expect(detalhes.getByRole("button", { name: "Iniciar preparo" })).toBeDisabled()
  })

  test("com o perfil completo, tudo continua como antes", async () => {
    verComoPerfil(permissoesCompletas())
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")
    expect(screen.getByRole("switch", { name: "Entrega" })).toBeEnabled()
    expect(screen.getByRole("switch", { name: "Loja aberta" })).toBeEnabled()

    const detalhes = await abrirDetalhesDoPrimeiroNovo(usuario)

    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono desliga a entrega como sempre", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await coluna("Novos")

    await usuario.click(screen.getByRole("switch", { name: "Entrega" }))

    expect(await screen.findByRole("switch", { name: "Entrega" })).not.toBeChecked()
  })
})
