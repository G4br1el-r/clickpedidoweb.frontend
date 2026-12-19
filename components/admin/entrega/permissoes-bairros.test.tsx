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
import { PaginaBairros } from "./pagina-bairros"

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
      <ProvedorDeTela tela="bairros">
        <PaginaBairros />
      </ProvedorDeTela>
    </Provedores>,
  )
  const tabela = await screen.findByRole("table", { name: "Bairros" }, { timeout: 8000 })
  return within(within(tabela).getAllByRole("row")[1])
}

const perfilDeBairros = (acoes: ("ver" | "criar" | "editar" | "excluir")[]) => ({
  ...somenteVer(),
  bairros: acoes,
})

const botaoDaLinha = (linha: ReturnType<typeof within>, prefixo: string) =>
  linha.getAllByRole("button", { name: new RegExp(`^${prefixo} `) })[0]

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

describe("PaginaBairros com permissões", () => {
  test("só ver: novo, taxa, ativo, editar e excluir ficam desabilitados", async () => {
    verComoPerfil(perfilDeBairros(["ver"]))
    const primeira = await abrir()

    const novo = screen.getByRole("button", { name: "Novo bairro" })
    expect(novo).toBeDisabled()
    expect(novo.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(primeira.getByRole("textbox", { name: /^Taxa de / })).toBeDisabled()
    expect(primeira.getByRole("switch", { name: / ativo$/ })).toBeDisabled()
    expect(botaoDaLinha(primeira, "Editar")).toBeDisabled()
    expect(botaoDaLinha(primeira, "Excluir")).toBeDisabled()
  })

  test("só ver: o tooltip do Novo bairro explica o bloqueio", async () => {
    verComoPerfil(perfilDeBairros(["ver"]))
    await abrir()

    await userEvent.hover(
      screen.getByRole("button", { name: "Novo bairro" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("só ver: o menu de ações do celular bloqueia Editar e Excluir", async () => {
    verComoPerfil(perfilDeBairros(["ver"]))
    const primeira = await abrir()

    await userEvent.click(primeira.getByRole("button", { name: /^Ações de / }))

    expect(screen.getByRole("menuitem", { name: "Editar" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    expect(screen.getByRole("menuitem", { name: "Excluir" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  test("só ver: as ações em lote ficam desabilitadas e Limpar seleção segue livre", async () => {
    verComoPerfil(perfilDeBairros(["ver"]))
    await abrir()

    await userEvent.click(screen.getByRole("checkbox", { name: "Selecionar todos" }))

    const barra = within(screen.getByRole("toolbar"))
    expect(barra.getByRole("button", { name: "Mudar taxa" })).toBeDisabled()
    expect(barra.getByRole("button", { name: "Ativar" })).toBeDisabled()
    expect(barra.getByRole("button", { name: "Desativar" })).toBeDisabled()
    expect(barra.getByRole("button", { name: "Limpar seleção" })).toBeEnabled()
  })

  test("o Dono continua com tudo liberado", async () => {
    const primeira = await abrir()

    expect(screen.getByRole("button", { name: "Novo bairro" })).toBeEnabled()
    expect(primeira.getByRole("textbox", { name: /^Taxa de / })).toBeEnabled()
    expect(primeira.getByRole("switch", { name: / ativo$/ })).toBeEnabled()
    expect(botaoDaLinha(primeira, "Editar")).toBeEnabled()
    expect(botaoDaLinha(primeira, "Excluir")).toBeEnabled()
    await userEvent.click(screen.getByRole("checkbox", { name: "Selecionar todos" }))
    expect(
      within(screen.getByRole("toolbar")).getByRole("button", { name: "Mudar taxa" }),
    ).toBeEnabled()
  })

  test("criar e editar sem excluir: só Excluir fica bloqueado", async () => {
    verComoPerfil(perfilDeBairros(["ver", "criar", "editar"]))
    const primeira = await abrir()

    expect(screen.getByRole("button", { name: "Novo bairro" })).toBeEnabled()
    expect(primeira.getByRole("textbox", { name: /^Taxa de / })).toBeEnabled()
    expect(botaoDaLinha(primeira, "Editar")).toBeEnabled()
    expect(botaoDaLinha(primeira, "Excluir")).toBeDisabled()
    await userEvent.click(screen.getByRole("checkbox", { name: "Selecionar todos" }))
    expect(
      within(screen.getByRole("toolbar")).getByRole("button", { name: "Mudar taxa" }),
    ).toBeEnabled()
  })

  test("ver e editar sem criar: só Novo bairro fica bloqueado", async () => {
    verComoPerfil(perfilDeBairros(["ver", "editar", "excluir"]))
    const primeira = await abrir()

    expect(screen.getByRole("button", { name: "Novo bairro" })).toBeDisabled()
    expect(primeira.getByRole("switch", { name: / ativo$/ })).toBeEnabled()
    expect(botaoDaLinha(primeira, "Excluir")).toBeEnabled()
  })
})
