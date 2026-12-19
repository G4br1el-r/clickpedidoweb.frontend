import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useFarmacia } from "@/lib/admin/farmacia-estado"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaControlados } from "./pagina-controlados"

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

async function abrir() {
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaControlados />
    </Provedores>,
  )
  await screen.findByRole("table", { name: "Saldo por medicamento" }, { timeout: 8000 })
  return usuario
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  localStorage.clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
  useFarmacia.setState(useFarmacia.getInitialState(), true)
})

const saldo = () => within(screen.getByRole("table", { name: "Saldo por medicamento" }))
const linhaSaldo = (nome: string) => within(saldo().getByRole("row", { name: new RegExp(nome) }))

describe("PaginaControlados", () => {
  test("mostra o saldo de cada controlado e antimicrobiano pela escrituração", async () => {
    await abrir()
    expect(screen.getByRole("heading", { level: 1, name: "Controlados" })).toBeInTheDocument()
    expect(saldo().getAllByRole("row")).toHaveLength(9)
    expect(linhaSaldo("Clonazepam 2 mg").getByText("B1")).toBeInTheDocument()
    expect(linhaSaldo("Clonazepam 2 mg").getByText("28")).toBeInTheDocument()
    expect(linhaSaldo("Fluoxetina 20 mg").getByText("23")).toBeInTheDocument()
    expect(linhaSaldo("Amoxicilina 500 mg").getByText("ATM")).toBeInTheDocument()
  })

  test("as movimentações têm busca e folha de filtros", async () => {
    const usuario = await abrir()
    const movimentos = () => within(screen.getByRole("table", { name: "Movimentações" }))

    await usuario.type(screen.getByRole("searchbox", { name: "Buscar movimentação" }), "clonaz")
    await waitFor(() => {
      for (const linha of movimentos().getAllByRole("row").slice(1)) {
        expect(linha).toHaveTextContent("Clonazepam")
      }
    })
    await usuario.clear(screen.getByRole("searchbox", { name: "Buscar movimentação" }))

    await usuario.click(screen.getByRole("button", { name: "Filtros" }))
    await usuario.click(screen.getByRole("checkbox", { name: /^Perda, \d+$/ }))
    await usuario.click(screen.getByRole("button", { name: /^Ver \d+ movimentaç(ão|ões)$/ }))
    await waitFor(() => {
      for (const linha of movimentos().getAllByRole("row").slice(1)) {
        expect(linha).toHaveTextContent("Perda")
      }
    })
    expect(saldo().getAllByRole("row")).toHaveLength(9)
    expect(
      screen.getByRole("button", { name: "Tirar o filtro Movimento: Perda" }),
    ).toBeInTheDocument()
  })

  test("a receita aprovada entra como saída e baixa o saldo", async () => {
    useFarmacia.setState({
      decisoes: {
        "rec-1002": { situacao: "aprovada", em: "2026-11-13T23:20:00.000Z", retida: true },
      },
    })
    await abrir()
    expect(linhaSaldo("Clonazepam 2 mg").getByText("27")).toBeInTheDocument()
    const movimentos = within(screen.getByRole("table", { name: "Movimentações" }))
    const saida = within(movimentos.getByRole("row", { name: /Bruno Carvalho/ }))
    expect(saida.getByText("Saída")).toBeInTheDocument()
    expect(saida.getByText("Notificação de receita B rec-1002")).toBeInTheDocument()
  })

  test("o tipo do movimento é um traço no tom: entrada, saída e perda", async () => {
    await abrir()
    const movimentos = within(screen.getByRole("table", { name: "Movimentações" }))
    const perda = movimentos.getByRole("row", { name: /Embalagem avariada/ })
    expect(within(perda).getByText("Perda")).toBeInTheDocument()
    expect(perda.querySelector("[data-traco]")).toHaveAttribute("data-tom", "cancelado")
    const entrada = movimentos
      .getAllByRole("row")
      .find((linha) => linha.textContent?.includes("Entrada"))
    expect(entrada?.querySelector("[data-traco]")).toHaveAttribute("data-tom", "pronto")
  })

  test("gera o arquivo do SNGPC", async () => {
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Exportar para o SNGPC" }))
    expect(await screen.findByText(/Arquivo do SNGPC gerado/)).toBeInTheDocument()
  })
})

describe("PaginaControlados: filtro sem resultado", () => {
  test("a busca que não acha movimentação avisa, e Limpar filtros traz o livro de volta", async () => {
    const usuario = await abrir()
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar movimentação" }), "zzz")

    expect(await screen.findByText("Nenhuma movimentação com esses filtros")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Limpar filtros" }))

    expect(screen.getByRole("searchbox", { name: "Buscar movimentação" })).toHaveValue("")
  })
})

describe("PaginaControlados: carregamento", () => {
  test("enquanto carrega, mostra o esqueleto da escrituração", async () => {
    render(
      <Provedores>
        <PaginaControlados />
      </Provedores>,
    )
    const aviso = screen.getByRole("status", { name: "Carregando a escrituração" })
    expect(within(aviso).getAllByTestId("esqueleto-linha").length).toBeGreaterThan(0)
    await screen.findByRole("table", { name: "Saldo por medicamento" }, { timeout: 8000 })
    expect(
      screen.queryByRole("status", { name: "Carregando a escrituração" }),
    ).not.toBeInTheDocument()
  })

  test("gerar o arquivo do SNGPC mostra o radar até terminar", async () => {
    const usuario = await abrir()
    const botao = screen.getByRole("button", { name: "Exportar para o SNGPC" })
    await usuario.click(botao)
    expect(botao).toHaveAttribute("aria-busy", "true")
    expect(botao).toBeDisabled()
    expect(screen.getByRole("status", { name: "Gerando o arquivo do SNGPC" })).toBeInTheDocument()
    expect(await screen.findByText(/Arquivo do SNGPC gerado/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Exportar para o SNGPC" })).toBeEnabled()
  })
})

describe("PaginaControlados: falha ao carregar", () => {
  test("mostra a falha e Tentar de novo recarrega", async () => {
    const usuario = userEvent.setup()
    const listar = vi
      .spyOn(servidorDo("farmacia").produtos, "listar")
      .mockRejectedValueOnce(new Error("Sem conexão"))
    render(
      <Provedores>
        <PaginaControlados />
      </Provedores>,
    )
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Não deu para carregar os controlados",
    )
    listar.mockRestore()
    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))
    expect(
      await screen.findByRole("table", { name: "Saldo por medicamento" }, { timeout: 8000 }),
    ).toBeVisible()
  })
})
