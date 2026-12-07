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
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaAgendamentos } from "./pagina-agendamentos"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

const TEMPO_DAS_BASES_EM_MS = 30_000
vi.setConfig({ testTimeout: TEMPO_DAS_BASES_EM_MS })

const filial = (id: string) => {
  const encontrada = FILIAIS_DEMO.find((candidata) => candidata.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}
const centro = () => servidorDa(filial("salao-centro"))
const shopping = () => servidorDa(filial("salao-shopping"))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter searchParams="?dia=2026-12-01" hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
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

const terca = (hora: number, minuto = 0) => new Date(2026, 11, 1, hora, minuto).toISOString()

async function marcar(servidor: ReturnType<typeof centro>, nome: string, inicio: string) {
  const [servico] = (await servidor.produtos.listar()).filter(
    (produto) => produto.disponivel && produto.duracaoMin === 60,
  )
  return servidor.agendamentos.criar({
    cliente: { nome, telefone: "12991110000" },
    servicos: [servico.id],
    inicio,
    pagamento: "pix",
  })
}

async function abrir() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaAgendamentos />
    </Provedores>,
  )
  await screen.findByRole("region", { name: "Agenda do dia" }, { timeout: TEMPO_DAS_BASES_EM_MS })
  return usuario
}

const dia = () => within(screen.getByRole("region", { name: "Agenda do dia" }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "salao" }, true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("PaginaAgendamentos consolidada", () => {
  test("o dia mostra os atendimentos das duas filiais, cada um com a etiqueta dela", async () => {
    await marcar(centro(), "Bruna Alves", terca(10))
    await marcar(shopping(), "Carla Dias", terca(10))
    await abrir()

    const bruna = await dia().findByRole("button", { name: /^10:00 · Bruna Alves/ })
    const carla = dia().getByRole("button", { name: /^10:00 · Carla Dias/ })
    expect(within(bruna).getByText("Centro")).toBeInTheDocument()
    expect(within(carla).getByText("Shopping")).toBeInTheDocument()
  })

  test("tocar no atendimento abre os detalhes da filial dele, mesmo com o mesmo id em outra", async () => {
    await marcar(centro(), "Bruna Alves", terca(10))
    await marcar(shopping(), "Carla Dias", terca(10))
    const usuario = await abrir()

    await usuario.click(await dia().findByRole("button", { name: /^10:00 · Carla Dias/ }))

    const detalhes = await screen.findByRole("dialog", { name: /^Pedido #/ })
    expect(detalhes).toHaveTextContent("Carla Dias")
    expect(detalhes).toHaveTextContent("Shopping")
  })

  test("iniciar um atendimento marcado na lista avança só o da filial escolhida", async () => {
    const daBruna = await marcar(centro(), "Bruna Alves", terca(10))
    const daCarla = await marcar(shopping(), "Carla Dias", terca(10))
    const usuario = await abrir()
    await usuario.click(screen.getByRole("tab", { name: "Lista" }))

    await usuario.click(await screen.findByRole("checkbox", { name: "Selecionar Carla Dias" }))
    await usuario.click(screen.getByRole("button", { name: "Iniciar 1 atendimento" }))

    await waitFor(async () =>
      expect((await shopping().pedidos.buscar(daCarla.id))?.status).toBe("em-preparo"),
    )
    expect((await centro().pedidos.buscar(daBruna.id))?.status).toBe("recebido")
  })

  test("remarcar pelos detalhes muda o horário só na filial do atendimento", async () => {
    const daBruna = await marcar(centro(), "Bruna Alves", terca(10))
    const daCarla = await marcar(shopping(), "Carla Dias", terca(10))
    const usuario = await abrir()
    await usuario.click(await dia().findByRole("button", { name: /^10:00 · Carla Dias/ }))
    const detalhes = within(await screen.findByRole("dialog", { name: /^Pedido #/ }))

    await usuario.click(detalhes.getByRole("button", { name: "Remarcar" }))
    const janela = within(
      screen.getByRole("dialog", { name: `Remarcar o agendamento #${daCarla.numero}` }),
    )
    await usuario.click(janela.getByRole("button", { name: /^terça-feira, 1 de dezembro/ }))
    const horarios = within(await janela.findByRole("radiogroup", { name: "Horário" }))
    await usuario.click(await horarios.findByRole("radio", { name: "15:00" }))
    await usuario.click(janela.getByRole("button", { name: "Remarcar" }))

    await waitFor(async () =>
      expect((await shopping().pedidos.buscar(daCarla.id))?.agendamento?.inicio).toBe(terca(15)),
    )
    expect((await centro().pedidos.buscar(daBruna.id))?.agendamento?.inicio).toBe(terca(10))
  })

  test("novo agendamento pergunta a filial e só marca na escolhida", async () => {
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo agendamento" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo agendamento" }))
    expect(janela.queryByRole("checkbox")).not.toBeInTheDocument()

    await usuario.click(janela.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(await screen.findByRole("option", { name: "Shopping" }))

    await usuario.type(janela.getByRole("textbox", { name: "Nome da cliente" }), "Elisa Rocha")
    const [servico] = (await shopping().produtos.listar()).filter(
      (produto) => produto.disponivel && produto.duracaoMin === 60,
    )
    await usuario.click(
      await janela.findByRole("checkbox", { name: new RegExp(`^${servico.nome}`) }),
    )
    await usuario.click(janela.getByRole("button", { name: /^terça-feira, 1 de dezembro/ }))
    const horarios = within(await janela.findByRole("radiogroup", { name: "Horário" }))
    await usuario.click(await horarios.findByRole("radio", { name: "11:00" }))
    await usuario.click(janela.getByRole("radio", { name: "Pix" }))
    await usuario.click(janela.getByRole("button", { name: "Marcar" }))

    expect(
      await screen.findByText("Marcado para terça-feira, 01/12, às 11:00."),
    ).toBeInTheDocument()
    const noShopping = await shopping().pedidos.listar()
    const noCentro = await centro().pedidos.listar()
    expect(noShopping.some((pedido) => pedido.cliente.nome === "Elisa Rocha")).toBe(true)
    expect(noCentro.some((pedido) => pedido.cliente.nome === "Elisa Rocha")).toBe(false)
  })

  test("com uma filial escolhida, o novo agendamento não pergunta a filial", async () => {
    useFilialAtual.setState({ escolha: "salao-centro" })
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo agendamento" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo agendamento" }))
    expect(janela.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
    expect(await janela.findAllByRole("checkbox")).not.toHaveLength(0)
  })
})
