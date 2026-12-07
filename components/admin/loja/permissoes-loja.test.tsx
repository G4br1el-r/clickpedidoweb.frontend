import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { MotionGlobalConfig } from "motion/react"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaLoja } from "./pagina-loja"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  )
}

async function abrir() {
  render(
    <Provedores>
      <ProvedorDeTela tela="loja">
        <PaginaLoja />
      </ProvedorDeTela>
    </Provedores>,
  )
  return screen.findByRole("textbox", { name: "Nome da loja" }, { timeout: 8000 })
}

beforeEach(async () => {
  MotionGlobalConfig.skipAnimations = true
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

afterEach(() => {
  MotionGlobalConfig.skipAnimations = false
  vi.useRealTimers()
})

describe("PaginaLoja com permissões", () => {
  test("só ver: os campos e o pagamento online ficam desabilitados, com aviso e cadeado", async () => {
    verComoPerfil({ ...somenteVer(), loja: ["ver"] })
    const nome = await abrir()

    expect(nome).toBeDisabled()
    expect(screen.getByRole("textbox", { name: "Slogan" })).toBeDisabled()
    for (const chave of screen.getAllByRole("switch")) expect(chave).toBeDisabled()
    const conectar = screen.getByRole("button", { name: "Desconectar" })
    expect(conectar).toBeDisabled()
    expect(conectar.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(screen.getByText("Você só pode ver as configurações da loja")).toBeInTheDocument()
  })

  test("só ver: o tooltip do Desconectar explica o bloqueio", async () => {
    verComoPerfil({ ...somenteVer(), loja: ["ver"] })
    await abrir()

    await userEvent.hover(
      screen.getByRole("button", { name: "Desconectar" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("só ver: imprimir cupom de teste e ouvir o som continuam livres", async () => {
    verComoPerfil({ ...somenteVer(), loja: ["ver"] })
    await abrir()

    expect(screen.getByRole("button", { name: "Imprimir cupom de teste" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Ouvir" })).toBeEnabled()
    expect(screen.getByRole("combobox", { name: "Som da loja" })).toBeDisabled()
  })

  test("com editar, tudo fica liberado e sem aviso", async () => {
    verComoPerfil({ ...somenteVer(), loja: ["ver", "editar"] })
    const nome = await abrir()

    expect(nome).toBeEnabled()
    expect(screen.getByRole("button", { name: "Desconectar" })).toBeEnabled()
    expect(screen.getByRole("combobox", { name: "Som da loja" })).toBeEnabled()
    expect(screen.queryByText("Você só pode ver as configurações da loja")).not.toBeInTheDocument()
  })

  test("o Dono continua com tudo liberado", async () => {
    const nome = await abrir()

    expect(nome).toBeEnabled()
    expect(screen.getByRole("button", { name: "Desconectar" })).toBeEnabled()
  })
})
