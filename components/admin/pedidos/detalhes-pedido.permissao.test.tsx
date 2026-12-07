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
import { semAcoes, somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { DetalhesPedido } from "./detalhes-pedido"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

function Provedores({ children, pedido }: { children: ReactNode; pedido: number }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams={{ pedido: String(pedido) }}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function pedidoAPagar() {
  const pedidos = await servidorDo("pizzaria").pedidos.listar()
  const pedido = pedidos.find(
    (item) =>
      item.tipo === "entrega" && item.status === "em-preparo" && item.situacaoPagamento !== "pago",
  )
  if (!pedido) throw new Error("A demonstração devia ter uma entrega em preparo a pagar")
  return pedido
}

async function abrir(pedido: Pedido) {
  render(
    <Provedores pedido={pedido.id}>
      <ProvedorDeTela tela="pedidos">
        <DetalhesPedido />
      </ProvedorDeTela>
    </Provedores>,
  )
  return within(
    await screen.findByRole("dialog", { name: `Pedido #${pedido.numero}` }, { timeout: 8000 }),
  )
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("DetalhesPedido com permissões", () => {
  test("quem só vê não avança, não marca como pago e não cancela", async () => {
    verComoPerfil(somenteVer())
    const detalhes = await abrir(await pedidoAPagar())

    for (const nome of ["Marcar como pronto", "Marcar como pago", "Cancelar pedido"]) {
      const botao = detalhes.getByRole("button", { name: nome })
      expect(botao).toBeDisabled()
      expect(botao.querySelector("[data-cadeado]")).toBeInTheDocument()
    }
  })

  test("quem só vê não troca o motoboy", async () => {
    verComoPerfil(somenteVer())
    const detalhes = await abrir(await pedidoAPagar())

    expect(detalhes.getByRole("combobox", { name: "Motoboy" })).toBeDisabled()
  })

  test("o tooltip do avançar fala em editar", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    const detalhes = await abrir(await pedidoAPagar())

    await usuario.hover(
      detalhes.getByRole("button", { name: "Marcar como pronto" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("o tooltip do cancelar fala em excluir", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    const detalhes = await abrir(await pedidoAPagar())

    await usuario.hover(
      detalhes.getByRole("button", { name: "Cancelar pedido" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para excluir")
  })

  test("quem só vê continua imprimindo o cupom e usando os links", async () => {
    verComoPerfil(somenteVer())
    const detalhes = await abrir(await pedidoAPagar())

    expect(detalhes.getByRole("button", { name: /cupom$/ })).toBeEnabled()
    expect(detalhes.getByRole("link", { name: "Avisar no WhatsApp" })).toBeInTheDocument()
  })

  test("com editar e sem excluir, só o cancelar fica bloqueado", async () => {
    verComoPerfil(semAcoes(permissoesCompletas(), "pedidos", ["excluir"]))
    const detalhes = await abrir(await pedidoAPagar())

    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeDisabled()
    expect(detalhes.getByRole("button", { name: "Marcar como pronto" })).toBeEnabled()
    expect(detalhes.getByRole("button", { name: "Marcar como pago" })).toBeEnabled()
    expect(detalhes.getByRole("combobox", { name: "Motoboy" })).toBeEnabled()
  })

  test("com o perfil completo, avança como sempre", async () => {
    verComoPerfil(permissoesCompletas())
    const usuario = userEvent.setup()
    const detalhes = await abrir(await pedidoAPagar())

    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeEnabled()
    await usuario.click(detalhes.getByRole("button", { name: "Marcar como pronto" }))

    expect(await detalhes.findByRole("button", { name: "Saiu para entrega" })).toBeInTheDocument()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, tem tudo liberado", async () => {
    const detalhes = await abrir(await pedidoAPagar())

    expect(detalhes.getByRole("button", { name: "Marcar como pago" })).toBeEnabled()
    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeEnabled()
    expect(detalhes.getByRole("combobox", { name: "Motoboy" })).toBeEnabled()
  })
})
