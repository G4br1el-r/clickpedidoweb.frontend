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
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Produto } from "@/lib/admin/dados/tipos"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { usePreferenciasFila } from "@/lib/admin/preferencias-fila"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaCozinha } from "./pagina-cozinha"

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

function telaGrande() {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta.includes("min-width"),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const api = () => servidorDo("pizzaria")

async function comandaNaMesa(numero: number) {
  const lista = await api().produtos.listar()
  const produto = lista.find((item) => item.grupos.length === 0 && item.disponivel) as Produto
  const mesa = await api().mesas.criar({ numero })
  await api().mesas.lancar({
    mesaId: mesa.id,
    garcom: "Rafa",
    enviarParaCozinha: true,
    itens: [{ produtoId: produto.id, escolhas: {}, quantidade: 1 }],
  })
}

async function abrir() {
  telaGrande()
  await comandaNaMesa(50)
  render(
    <Provedores>
      <ProvedorDeTela tela="cozinha">
        <PaginaCozinha intervalo={60_000} />
      </ProvedorDeTela>
    </Provedores>,
  )
  return within(await screen.findByRole("article", { name: /^Mesa 50 ·/ }, { timeout: 8000 }))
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
})

describe("PaginaCozinha com permissões", () => {
  test("quem só vê não inicia o preparo, mas o alerta sonoro e o modo televisão seguem livres", async () => {
    verComoPerfil(somenteVer())
    const doTicket = await abrir()

    expect(doTicket.getByRole("button", { name: "Iniciar preparo" })).toBeDisabled()
    expect(screen.getByRole("switch", { name: "Alerta sonoro" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Modo televisão" })).toBeEnabled()
  })

  test("com o perfil completo, inicia o preparo e o ticket anda", async () => {
    verComoPerfil(permissoesCompletas())
    const usuario = userEvent.setup()
    const doTicket = await abrir()

    await usuario.click(doTicket.getByRole("button", { name: "Iniciar preparo" }))

    const preparando = within(
      await screen.findByRole("region", { name: /^Preparando/ }, { timeout: 8000 }),
    )
    expect(await preparando.findByRole("article", { name: /^Mesa 50 ·/ })).toBeInTheDocument()
  })

  test("o Dono inicia o preparo como sempre", async () => {
    const doTicket = await abrir()

    expect(doTicket.getByRole("button", { name: "Iniciar preparo" })).toBeEnabled()
  })
})
