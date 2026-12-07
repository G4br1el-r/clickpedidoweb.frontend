import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaFiliais } from "./pagina-filiais"

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <ProvedorDeTela tela="filiais">
          <PaginaFiliais />
        </ProvedorDeTela>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

const linha = (nome: string) => within(screen.getByRole("row", { name: new RegExp(nome) }))

const perfilDeFiliais = (acoes: ("ver" | "criar" | "editar")[]) => ({
  ...somenteVer(),
  filiais: acoes,
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.setState({ hidratado: true })
  useEquipe.setState({ hidratado: true })
  useUsuarioAtual.setState({ hidratado: true })
  useSegmentoAtual.setState({ hidratado: true })
  useFilialAtual.setState({ hidratado: true })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaFiliais com permissões", () => {
  test("só ver: Nova filial, Editar e a chave ficam desabilitados, e Ver painel segue livre", () => {
    verComoPerfil(perfilDeFiliais(["ver"]))
    renderizar()

    const nova = screen.getByRole("button", { name: "Nova filial" })
    expect(nova).toBeDisabled()
    expect(nova.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(linha("Zona Sul").getByRole("button", { name: "Editar Zona Sul" })).toBeDisabled()
    expect(linha("Zona Sul").getByRole("switch", { name: "Zona Sul ativa" })).toBeDisabled()
    expect(linha("Zona Sul").getByRole("button", { name: "Ver painel da Zona Sul" })).toBeEnabled()
  })

  test("só ver: o tooltip de Nova filial explica o bloqueio", async () => {
    verComoPerfil(perfilDeFiliais(["ver"]))
    renderizar()

    await userEvent.hover(
      screen.getByRole("button", { name: "Nova filial" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("o Dono continua com tudo liberado", () => {
    renderizar()

    expect(screen.getByRole("button", { name: "Nova filial" })).toBeEnabled()
    expect(linha("Zona Sul").getByRole("button", { name: "Editar Zona Sul" })).toBeEnabled()
    expect(linha("Zona Sul").getByRole("switch", { name: "Zona Sul ativa" })).toBeEnabled()
  })

  test("ver e editar sem criar: só Nova filial fica bloqueada e Salvar filial vale editar", async () => {
    verComoPerfil(perfilDeFiliais(["ver", "editar"]))
    renderizar()

    expect(screen.getByRole("button", { name: "Nova filial" })).toBeDisabled()
    expect(linha("Zona Sul").getByRole("switch", { name: "Zona Sul ativa" })).toBeEnabled()
    await userEvent.click(linha("Zona Sul").getByRole("button", { name: "Editar Zona Sul" }))
    expect(
      await screen.findByRole("button", { name: "Salvar filial" }, { timeout: 8000 }),
    ).toBeEnabled()
  })

  test("ver e criar sem editar: Nova filial abre e salva, mas Editar e a chave ficam bloqueados", async () => {
    verComoPerfil(perfilDeFiliais(["ver", "criar"]))
    renderizar()

    expect(linha("Zona Sul").getByRole("button", { name: "Editar Zona Sul" })).toBeDisabled()
    expect(linha("Zona Sul").getByRole("switch", { name: "Zona Sul ativa" })).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "Nova filial" }))
    expect(await screen.findByRole("button", { name: "Salvar filial" })).toBeEnabled()
  })
})
