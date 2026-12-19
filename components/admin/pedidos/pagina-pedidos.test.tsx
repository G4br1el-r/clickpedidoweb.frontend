import "fake-indexeddb/auto"
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { capturarCsv } from "../visao-geral/csv-de-teste"
import { PaginaPedidos } from "./pagina-pedidos"

const imprimir = vi.fn()
vi.mock("react-to-print", () => ({ useReactToPrint: () => imprimir }))

function Provedores({
  children,
  busca,
}: {
  children: ReactNode
  busca: string | Record<string, string>
}) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams={busca}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(busca: string) {
  return render(
    <Provedores busca={busca}>
      <PaginaPedidos />
    </Provedores>,
  )
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaPedidos", () => {
  test("mostra o esqueleto e depois a lista do período", async () => {
    renderizar("")
    expect(screen.getByRole("heading", { level: 1, name: "Pedidos" })).toBeInTheDocument()
    expect(screen.getByRole("status", { name: "Carregando pedidos" })).toBeInTheDocument()
    expect(await screen.findByRole("table", {}, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /07\/11 a 13\/11 · 7 dias/ })).toBeInTheDocument()
  })

  test("se os pedidos não carregam, mostra a falha e Tentar de novo recarrega", async () => {
    const usuario = userEvent.setup({ advanceTimers: () => {} })
    const listar = vi
      .spyOn(servidorDo("pizzaria").pedidos, "listar")
      .mockRejectedValueOnce(new Error("Sem conexão"))
    renderizar("")

    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Não deu para carregar os pedidos",
    )
    listar.mockRestore()
    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))

    expect(await screen.findByRole("table", {}, { timeout: 8000 })).toBeInTheDocument()
  })

  test("vindo do gráfico da visão geral, mostra só o dia escolhido", async () => {
    renderizar("?data=2026-11-12")
    expect(await screen.findByRole("button", { name: /12\/11 · 1 dia/ })).toBeInTheDocument()
  })
})

describe("PaginaPedidos ao vivo", () => {
  test("com o período chegando até hoje, mostra o selo ao vivo e avisa o pedido que chegou", async () => {
    const aviso = vi.spyOn(toast, "info")
    renderizar("")
    await screen.findByRole("table", {}, { timeout: 8000 })
    expect(screen.getByText("Ao vivo")).toBeInTheDocument()
    expect(screen.getByText("Atualizado agora")).toBeInTheDocument()

    const novo = await servidorDo(useSegmentoAtual.getState().segmento).pedidos.simular()
    focusManager.setFocused(false)
    focusManager.setFocused(true)

    await vi.waitFor(() =>
      expect(aviso).toHaveBeenCalledWith(`Pedido novo: #${novo.numero}`, expect.anything()),
    )
    focusManager.setFocused(undefined)
  })

  test("num período que já terminou, a lista não finge estar ao vivo", async () => {
    renderizar("?data=2026-11-10")
    await screen.findByRole("table", {}, { timeout: 8000 })
    expect(screen.queryByText("Ao vivo")).not.toBeInTheDocument()
  })
})

describe("PaginaPedidos: exportar", () => {
  test("o CSV leva só os pedidos filtrados, com o período no nome do arquivo", async () => {
    const csv = capturarCsv()
    try {
      renderizar("?status=cancelado")
      await screen.findByRole("table", {}, { timeout: 8000 })
      const linhas = screen.getAllByRole("row").length - 1
      fireEvent.click(screen.getByRole("button", { name: "Baixar CSV: Pedidos" }))

      expect(csv.nome()).toBe("casa-da-pizza-pedidos-2026-11-07-a-2026-11-13.csv")
      const [cabecalho, ...corpo] = ((await csv.texto()) ?? "").trimEnd().split("\r\n")
      expect(cabecalho).toBe("\uFEFFNº;Data;Hora;Cliente;Telefone;Canal;Status;Pagamento;Total")
      expect(corpo).toHaveLength(linhas)
      for (const linha of corpo) expect(linha.split(";")[6]).toBe("Cancelado")
    } finally {
      csv.soltar()
    }
  })
})

describe("PaginaPedidos em lote", () => {
  test("marcar todos os pedidos em preparo e avançar tira todos do filtro", async () => {
    const usuario = userEvent.setup({ advanceTimers: () => {} })
    renderizar("?status=em-preparo&periodo=30d")
    await screen.findByRole("table", {}, { timeout: 8000 })
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    await usuario.click(screen.getByRole("button", { name: /^Avançar \d+ pedidos?$/ }))
    expect(
      await screen.findByText("Nenhum pedido com esses filtros", {}, { timeout: 8000 }),
    ).toBeInTheDocument()
  })

  test("cancelar o lote em preparo, com motivo, tira todos do filtro e grava o motivo", async () => {
    const usuario = userEvent.setup({ advanceTimers: () => {} })
    renderizar("?status=em-preparo&periodo=30d")
    await screen.findByRole("table", {}, { timeout: 8000 })
    const numero = screen.getAllByRole("button", { name: /^Abrir o pedido #/ })[0].textContent
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    await usuario.click(screen.getByRole("button", { name: "Mais ações do lote" }))
    await usuario.click(screen.getByRole("menuitem", { name: /^Cancelar \d+ pedidos?$/ }))
    await usuario.click(screen.getByRole("radio", { name: "Demora" }))
    await usuario.click(screen.getByRole("button", { name: "Sim, cancelar" }))

    expect(
      await screen.findByText("Nenhum pedido com esses filtros", {}, { timeout: 8000 }),
    ).toBeInTheDocument()
    const pedidos = await servidorDo(useSegmentoAtual.getState().segmento).pedidos.listar()
    const cancelado = pedidos.find((pedido) => `#${pedido.numero}` === numero)
    expect(cancelado).toMatchObject({ status: "cancelado", motivoCancelamento: "demora" })
  })

  test("o motoboy escolhido para o lote fica anotado em cada entrega marcada", async () => {
    const usuario = userEvent.setup({ advanceTimers: () => {} })
    const servidor = servidorDo(useSegmentoAtual.getState().segmento)
    const [motoboy] = (await servidor.motoboys.listar()).filter((item) => item.ativo)
    renderizar("?canal=entrega&status=em-preparo&periodo=30d")
    await screen.findByRole("table", {}, { timeout: 8000 })
    const numeros = screen
      .getAllByRole("button", { name: /^Abrir o pedido #/ })
      .map((botao) => botao.textContent)
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    await usuario.click(screen.getByRole("button", { name: "Mais ações do lote" }))
    screen.getByRole("menuitem", { name: /^Motoboy da/ }).focus()
    await usuario.keyboard("{ArrowRight}")
    await vi.waitFor(() =>
      expect(screen.getByRole("menuitem", { name: motoboy.nome })).toHaveFocus(),
    )
    await usuario.keyboard("{Enter}")

    await vi.waitFor(async () => {
      const pedidos = await servidor.pedidos.listar()
      const marcados = pedidos.filter((pedido) => numeros.includes(`#${pedido.numero}`))
      expect(marcados.map((pedido) => pedido.motoboyId)).toEqual(marcados.map(() => motoboy.id))
    })
  })

  test("imprimir o lote manda o cupom de cada pedido marcado e anota que foi impresso", async () => {
    const usuario = userEvent.setup({ advanceTimers: () => {} })
    const servidor = servidorDo(useSegmentoAtual.getState().segmento)
    renderizar("?status=em-preparo&periodo=30d")
    await screen.findByRole("table", {}, { timeout: 8000 })
    const numeros = screen
      .getAllByRole("button", { name: /^Abrir o pedido #/ })
      .slice(0, 2)
      .map((botao) => botao.textContent)
    for (const numero of numeros) {
      await usuario.click(screen.getByRole("checkbox", { name: `Selecionar o pedido ${numero}` }))
    }
    await usuario.click(screen.getByRole("button", { name: "Mais ações do lote" }))
    await usuario.click(screen.getByRole("menuitem", { name: "Imprimir 2 cupons" }))

    await vi.waitFor(() => expect(imprimir).toHaveBeenCalledTimes(2))
    await vi.waitFor(async () => {
      const pedidos = await servidor.pedidos.listar()
      for (const numero of numeros) {
        expect(
          pedidos.find((pedido) => `#${pedido.numero}` === numero)?.impressoEm,
          numero ?? "",
        ).toBeTruthy()
      }
    })
  })
})
