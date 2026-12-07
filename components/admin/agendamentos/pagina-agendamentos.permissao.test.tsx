import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { semAcoes, somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaAgendamentos } from "./pagina-agendamentos"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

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

const api = () => servidorDo("salao")

const terca = (hora: number) => new Date(2026, 11, 1, hora, 0).toISOString()

async function marcar(nome: string, inicio: string) {
  const [servico] = (await api().produtos.listar()).filter(
    (produto) => produto.disponivel && produto.duracaoMin === 60,
  )
  return api().agendamentos.criar({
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
      <ProvedorDeTela tela="agendamentos">
        <PaginaAgendamentos />
      </ProvedorDeTela>
    </Provedores>,
  )
  await screen.findByRole("region", { name: "Agenda do dia" }, { timeout: 8000 })
  return usuario
}

async function abrirDetalhesDe(usuario: ReturnType<typeof userEvent.setup>, cliente: string) {
  const dia = within(screen.getByRole("region", { name: "Agenda do dia" }))
  await usuario.click(await dia.findByRole("button", { name: new RegExp(`^10:00 · ${cliente}`) }))
  return within(await screen.findByRole("dialog", { name: /^Pedido #|#\d+/ }))
}

async function selecionarDois(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.click(screen.getByRole("tab", { name: "Lista" }))
  await usuario.click(await screen.findByRole("checkbox", { name: "Selecionar Bruna Alves" }))
  await usuario.click(screen.getByRole("checkbox", { name: "Selecionar Carla Dias" }))
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "salao" }, true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("PaginaAgendamentos com permissões", () => {
  test("quem só vê não cria agendamento e vê o cadeado", async () => {
    verComoPerfil(somenteVer(), "salao")
    await abrir()

    const botao = screen.getByRole("button", { name: "Novo agendamento" })
    expect(botao).toBeDisabled()
    expect(botao.querySelector("[data-cadeado]")).toBeInTheDocument()
  })

  test("o tooltip do novo agendamento fala em criar", async () => {
    verComoPerfil(somenteVer(), "salao")
    const usuario = await abrir()

    await usuario.hover(
      screen.getByRole("button", { name: "Novo agendamento" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("quem só edita não cria agendamento", async () => {
    verComoPerfil(semAcoes(permissoesCompletas(), "agendamentos", ["criar"]), "salao")
    await abrir()

    expect(screen.getByRole("button", { name: "Novo agendamento" })).toBeDisabled()
  })

  test("quem só vê abre os detalhes, mas não remarca nem avança", async () => {
    verComoPerfil(somenteVer(), "salao")
    await marcar("Bruna Alves", terca(10))
    const usuario = await abrir()

    const detalhes = await abrirDetalhesDe(usuario, "Bruna Alves")

    expect(detalhes.getByRole("button", { name: "Remarcar" })).toBeDisabled()
    expect(detalhes.getByRole("button", { name: "Iniciar atendimento" })).toBeDisabled()
    expect(detalhes.getByRole("button", { name: "Imprimir comprovante" })).toBeEnabled()
  })

  test("quem só vê não avança nem cancela em lote, mas seleciona e limpa", async () => {
    verComoPerfil(somenteVer(), "salao")
    await marcar("Bruna Alves", terca(10))
    await marcar("Carla Dias", terca(15))
    const usuario = await abrir()
    await selecionarDois(usuario)

    const barra = within(screen.getByRole("region", { name: "Ações em lote" }))
    expect(barra.getByRole("button", { name: "Iniciar 2 atendimentos" })).toBeDisabled()
    expect(barra.getByRole("button", { name: "Cancelar 2 atendimentos" })).toBeDisabled()
    expect(barra.getByRole("button", { name: "Limpar seleção" })).toBeEnabled()
  })

  test("com editar e sem excluir, só o cancelar em lote fica bloqueado", async () => {
    verComoPerfil(semAcoes(permissoesCompletas(), "agendamentos", ["excluir"]), "salao")
    await marcar("Bruna Alves", terca(10))
    await marcar("Carla Dias", terca(15))
    const usuario = await abrir()
    await selecionarDois(usuario)

    const barra = within(screen.getByRole("region", { name: "Ações em lote" }))
    expect(barra.getByRole("button", { name: "Cancelar 2 atendimentos" })).toBeDisabled()
    expect(barra.getByRole("button", { name: "Iniciar 2 atendimentos" })).toBeEnabled()
  })

  test("com o perfil completo, tudo continua como antes", async () => {
    verComoPerfil(permissoesCompletas(), "salao")
    await marcar("Bruna Alves", terca(10))
    await marcar("Carla Dias", terca(15))
    const usuario = await abrir()

    expect(screen.getByRole("button", { name: "Novo agendamento" })).toBeEnabled()
    await selecionarDois(usuario)
    const barra = within(screen.getByRole("region", { name: "Ações em lote" }))
    expect(barra.getByRole("button", { name: "Cancelar 2 atendimentos" })).toBeEnabled()
    expect(barra.getByRole("button", { name: "Iniciar 2 atendimentos" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono remarca e cancela como sempre", async () => {
    await marcar("Bruna Alves", terca(10))
    const usuario = await abrir()

    const detalhes = await abrirDetalhesDe(usuario, "Bruna Alves")

    expect(detalhes.getByRole("button", { name: "Remarcar" })).toBeEnabled()
    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeEnabled()
  })

  test("os detalhes na agenda valem a permissão de agendamentos: excluir libera o cancelar", async () => {
    verComoPerfil({ ...somenteVer(), agendamentos: ["ver", "editar"] }, "salao")
    await marcar("Bruna Alves", terca(10))
    const usuario = await abrir()

    const detalhes = await abrirDetalhesDe(usuario, "Bruna Alves")

    expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeDisabled()
    expect(detalhes.getByRole("button", { name: "Remarcar" })).toBeEnabled()
  })
})
