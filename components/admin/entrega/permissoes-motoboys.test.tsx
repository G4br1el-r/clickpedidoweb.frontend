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
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaMotoboys } from "./pagina-motoboys"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function abrir() {
  render(
    <Provedores>
      <ProvedorDeTela tela="motoboys">
        <PaginaMotoboys />
      </ProvedorDeTela>
    </Provedores>,
  )
  await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
  return within(screen.getByRole("row", { name: /Diego Ramos/ }))
}

const perfilDeMotoboys = (acoes: ("ver" | "criar" | "editar" | "excluir")[]) => ({
  ...somenteVer(),
  motoboys: acoes,
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaMotoboys com permissões", () => {
  test("só ver: novo, editar, ativo e excluir ficam desabilitados, e chamar no WhatsApp segue livre", async () => {
    verComoPerfil(perfilDeMotoboys(["ver"]))
    const diego = await abrir()

    const novo = screen.getByRole("button", { name: "Novo motoboy" })
    expect(novo).toBeDisabled()
    expect(novo.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(diego.getByRole("button", { name: "Editar Diego Ramos" })).toBeDisabled()
    expect(diego.getByRole("switch", { name: "Diego Ramos ativo" })).toBeDisabled()
    expect(diego.getByRole("button", { name: "Excluir Diego Ramos" })).toBeDisabled()
    expect(diego.getByRole("link", { name: "Chamar Diego Ramos no WhatsApp" })).toBeInTheDocument()
  })

  test("só ver: o tooltip do Novo motoboy explica o bloqueio", async () => {
    verComoPerfil(perfilDeMotoboys(["ver"]))
    await abrir()

    await userEvent.hover(
      screen.getByRole("button", { name: "Novo motoboy" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("o Dono continua com tudo liberado", async () => {
    const diego = await abrir()

    expect(screen.getByRole("button", { name: "Novo motoboy" })).toBeEnabled()
    expect(diego.getByRole("button", { name: "Editar Diego Ramos" })).toBeEnabled()
    expect(diego.getByRole("switch", { name: "Diego Ramos ativo" })).toBeEnabled()
    expect(diego.getByRole("button", { name: "Excluir Diego Ramos" })).toBeEnabled()
  })

  test("criar e editar sem excluir: só Excluir fica bloqueado", async () => {
    verComoPerfil(perfilDeMotoboys(["ver", "criar", "editar"]))
    const diego = await abrir()

    expect(screen.getByRole("button", { name: "Novo motoboy" })).toBeEnabled()
    expect(diego.getByRole("button", { name: "Editar Diego Ramos" })).toBeEnabled()
    expect(diego.getByRole("switch", { name: "Diego Ramos ativo" })).toBeEnabled()
    expect(diego.getByRole("button", { name: "Excluir Diego Ramos" })).toBeDisabled()
  })

  test("ver e editar sem criar: só Novo motoboy fica bloqueado", async () => {
    verComoPerfil(perfilDeMotoboys(["ver", "editar", "excluir"]))
    const diego = await abrir()

    expect(screen.getByRole("button", { name: "Novo motoboy" })).toBeDisabled()
    expect(diego.getByRole("button", { name: "Editar Diego Ramos" })).toBeEnabled()
    expect(diego.getByRole("button", { name: "Excluir Diego Ramos" })).toBeEnabled()
  })
})
