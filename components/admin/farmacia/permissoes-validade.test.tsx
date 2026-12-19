import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useFarmacia } from "@/lib/admin/farmacia-estado"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaValidade } from "./pagina-validade"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          <ProvedorDeTela tela="validade">{children}</ProvedorDeTela>
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function abrir() {
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaValidade />
    </Provedores>,
  )
  await screen.findByRole("table", { name: "Lotes" }, { timeout: 8000 })
  return usuario
}

async function filtrarPelaFolha(
  usuario: ReturnType<typeof userEvent.setup>,
  opcao: string,
  resultado: RegExp,
) {
  await usuario.click(screen.getByRole("button", { name: "Filtros" }))
  await usuario.click(screen.getByRole("checkbox", { name: opcao }))
  await usuario.click(screen.getByRole("button", { name: resultado }))
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
}

const lotes = () => within(screen.getByRole("table", { name: "Lotes" }))
const temCadeado = (elemento: HTMLElement) => elemento.querySelector("[data-cadeado]") !== null

async function marcarTodos(
  usuario: ReturnType<typeof userEvent.setup>,
  filtro: string,
  linhas: number,
) {
  await filtrarPelaFolha(usuario, filtro, /^Ver \d+ lotes?$/)
  await waitFor(() => expect(lotes().getAllByRole("row")).toHaveLength(linhas))
  await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos os lotes da lista" }))
  return screen.findByRole("region", { name: "Ações em lote" })
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  localStorage.clear()
  useFarmacia.setState(useFarmacia.getInitialState(), true)
  reiniciarServidores()
  useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Lotes e validade: permissões", () => {
  test("só com ver, descartar vencidos fica travado com cadeado e motivo", async () => {
    verComoPerfil(somenteVer(), "farmacia")
    const usuario = await abrir()
    const barra = await marcarTodos(usuario, "Vencidos, 2", 3)

    const descartar = within(barra).getByRole("button", { name: "Descartar 2 vencidos" })
    expect(descartar).toBeDisabled()
    expect(temCadeado(descartar)).toBe(true)
    await usuario.hover(descartar.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
    expect(useFarmacia.getState().lotes).toEqual({})
  })

  test("só com ver, devolver lotes fica travado", async () => {
    verComoPerfil(somenteVer(), "farmacia")
    const usuario = await abrir()
    const barra = await marcarTodos(usuario, "Vencem em 30 dias, 4", 5)

    const devolver = within(barra).getByRole("button", { name: "Devolver 4 lotes" })
    expect(devolver).toBeDisabled()
    expect(temCadeado(devolver)).toBe(true)
  })

  test("com editar, devolver e descartar ficam liberados", async () => {
    verComoPerfil(permissoesCompletas(), "farmacia")
    const usuario = await abrir()
    const barra = await marcarTodos(usuario, "Vencidos, 2", 3)

    expect(within(barra).getByRole("button", { name: "Descartar 2 vencidos" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, continua separando lotes", async () => {
    const usuario = await abrir()
    const barra = await marcarTodos(usuario, "Vencem em 30 dias, 4", 5)

    expect(within(barra).getByRole("button", { name: "Devolver 4 lotes" })).toBeEnabled()
  })
})
