import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { MotionGlobalConfig } from "motion/react"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { FiliaisDaLoja } from "./filiais-da-loja"
import { PaginaLoja } from "./pagina-loja"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const PRAZO_DA_TELA = 15_000

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

const servidor = (id: string) => servidorDa(filial(id))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        {children}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  )
}

const cartao = async (nome: string) =>
  within(await screen.findByRole("listitem", { name: nome }, { timeout: 8000 }))

beforeEach(async () => {
  MotionGlobalConfig.skipAnimations = true
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "pizzaria" }, true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  MotionGlobalConfig.skipAnimations = false
  vi.useRealTimers()
})

describe("FiliaisDaLoja", { timeout: PRAZO_DA_TELA }, () => {
  test("um cartão por filial, com segmento, endereço e telefone da loja dela", async () => {
    render(
      <Provedores>
        <FiliaisDaLoja />
      </Provedores>,
    )
    const centro = await cartao("Centro")
    expect(centro.getByText("Pizzaria")).toBeInTheDocument()
    expect(await centro.findByText("Av. da Tradição Italiana, 120, Centro")).toBeInTheDocument()
    expect(centro.getByText("(12) 99888-7766")).toBeInTheDocument()

    const zonaSul = await cartao("Zona Sul")
    expect(await zonaSul.findByText("Rua dos Sabiás, 455, Jardim Satélite")).toBeInTheDocument()
    expect(zonaSul.getByText("(12) 99777-1203")).toBeInTheDocument()

    const burger = await cartao("Burger House")
    expect(burger.getByText("Lanchonete")).toBeInTheDocument()
    expect(await burger.findByText("(12) 99655-4410")).toBeInTheDocument()
  })

  test("mostra se cada filial está aberta ou fechada agora", async () => {
    await servidor(ZONA_SUL).definirAberta(false)
    await servidor(CENTRO).definirAberta(true)
    render(
      <Provedores>
        <FiliaisDaLoja />
      </Provedores>,
    )
    expect(await (await cartao("Zona Sul")).findByText("Fechada")).toBeInTheDocument()
    expect(await (await cartao("Centro")).findByText("Aberta")).toBeInTheDocument()
  })

  test("Configurar troca a filial do painel para a do cartão", async () => {
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <FiliaisDaLoja />
      </Provedores>,
    )
    const zonaSul = await cartao("Zona Sul")

    await usuario.click(zonaSul.getByRole("button", { name: "Configurar" }))
    expect(useFilialAtual.getState().escolha).toBe(ZONA_SUL)
  })
})

describe("PaginaLoja consolidada", { timeout: PRAZO_DA_TELA }, () => {
  test("em vez do formulário, mostra os cartões das filiais", async () => {
    render(
      <Provedores>
        <PaginaLoja />
      </Provedores>,
    )
    await cartao("Centro")
    expect(screen.getAllByRole("listitem")).toHaveLength(3)
    expect(screen.queryByRole("textbox", { name: "Nome da loja" })).not.toBeInTheDocument()
  })

  test("Configurar abre o formulário da filial escolhida, com o endereço dela", async () => {
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <PaginaLoja />
      </Provedores>,
    )
    await usuario.click((await cartao("Zona Sul")).getByRole("button", { name: "Configurar" }))

    expect(
      await screen.findByRole("textbox", { name: "Nome da loja" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Endereço" })).toHaveValue(
      "Rua dos Sabiás, 455, Jardim Satélite",
    )
    expect(screen.queryByRole("listitem", { name: "Centro" })).not.toBeInTheDocument()
  })

  test("trocar de filial com o formulário aberto troca os dados do formulário", async () => {
    useFilialAtual.setState({ escolha: ZONA_SUL })
    render(
      <Provedores>
        <PaginaLoja />
      </Provedores>,
    )
    const endereco = await screen.findByRole("textbox", { name: "Endereço" }, { timeout: 8000 })
    expect(endereco).toHaveValue("Rua dos Sabiás, 455, Jardim Satélite")

    act(() => useFilialAtual.getState().escolher(CENTRO))
    await vi.waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Endereço" })).toHaveValue(
        "Av. da Tradição Italiana, 120, Centro",
      ),
    )
  })

  test("com uma filial escolhida, o formulário abre direto, sem cartões", async () => {
    useFilialAtual.setState({ escolha: CENTRO })
    render(
      <Provedores>
        <PaginaLoja />
      </Provedores>,
    )
    expect(
      await screen.findByRole("textbox", { name: "Nome da loja" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Configurar" })).not.toBeInTheDocument()
  })
})
