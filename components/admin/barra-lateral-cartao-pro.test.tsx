import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { useConfig } from "@/lib/admin/config"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { ShellAdmin } from "./shell-admin"

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/fila",
  useRouter: () => ({ push: () => {} }),
}))

function renderizar() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <ShellAdmin>
          <h1>Página</h1>
        </ShellAdmin>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useConfig.setState({ ...useConfig.getInitialState(), hidratada: true }, true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Plano Pro na barra lateral com permissões", () => {
  test("sem editar nenhuma seção, Liberar todos fica desabilitado, com cadeado e tooltip", async () => {
    verComoPerfil(somenteVer())
    renderizar()

    const liberar = screen.getByRole("button", { name: "Liberar todos" })
    expect(liberar).toBeDisabled()
    expect(liberar.querySelector("[data-cadeado]")).toBeInTheDocument()
    await userEvent.hover(liberar.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("sem editar nenhuma seção, Bloquear de novo fica desabilitado", () => {
    verComoPerfil(somenteVer())
    act(() => useConfig.getState().definirPro(true))
    renderizar()

    expect(screen.getByRole("button", { name: "Bloquear de novo" })).toBeDisabled()
  })

  test("o Dono libera todos como antes", () => {
    renderizar()

    expect(screen.getByRole("button", { name: "Liberar todos" })).toBeEnabled()
  })
})
