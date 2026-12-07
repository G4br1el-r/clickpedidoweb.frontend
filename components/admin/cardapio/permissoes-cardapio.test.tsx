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
import { PaginaCardapio } from "./pagina-cardapio"

function Provedores({ children, produto }: { children: ReactNode; produto?: string }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams={produto ? { produto } : undefined}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(produto?: string) {
  return render(
    <Provedores produto={produto}>
      <ProvedorDeTela tela="cardapio">
        <PaginaCardapio />
      </ProvedorDeTela>
    </Provedores>,
  )
}

const linha = async (nome: string) =>
  within(await screen.findByRole("listitem", { name: nome }, { timeout: 8000 }))

const itemDoMenu = async (nome: string) => {
  const pastel = await linha("Pastel de Carne")
  await userEvent.click(pastel.getByRole("button", { name: "Mais ações" }))
  return screen.getByRole("menuitem", { name: nome })
}

const perfilDoCardapio = (acoes: ("ver" | "criar" | "editar" | "excluir")[]) => ({
  ...somenteVer(),
  cardapio: acoes,
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "lanchonete" }, true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaCardapio com permissões", { timeout: 15_000 }, () => {
  test("só ver: Novo produto fica desabilitado, com cadeado e tooltip", async () => {
    verComoPerfil(somenteVer(), "lanchonete")
    renderizar()
    await linha("Pastel de Carne")

    const novo = screen.getByRole("button", { name: "Novo produto" })
    expect(novo).toBeDisabled()
    expect(novo.querySelector("[data-cadeado]")).toBeInTheDocument()

    await userEvent.hover(novo.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("só ver: preço e chaves da linha ficam desabilitados, e Editar continua aberto", async () => {
    verComoPerfil(perfilDoCardapio(["ver"]), "lanchonete")
    renderizar()
    const pastel = await linha("Pastel de Carne")

    expect(pastel.getByRole("textbox", { name: "Preço" })).toBeDisabled()
    expect(pastel.getByRole("switch", { name: "Disponível" })).toBeDisabled()
    expect(pastel.getByRole("switch", { name: "Visível" })).toBeDisabled()
    expect(pastel.getByRole("button", { name: "Editar" })).toBeEnabled()
  })

  test("só ver: Copiar e Excluir do menu ficam desabilitados", async () => {
    verComoPerfil(perfilDoCardapio(["ver"]), "lanchonete")
    renderizar()

    expect(await itemDoMenu("Copiar")).toHaveAttribute("aria-disabled", "true")
    expect(screen.getByRole("menuitem", { name: "Excluir" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  test("só ver: selecionar produtos deixa as ações em lote desabilitadas", async () => {
    verComoPerfil(perfilDoCardapio(["ver"]), "lanchonete")
    renderizar()
    const pastel = await linha("Pastel de Carne")

    await userEvent.click(pastel.getByRole("checkbox", { name: "Selecionar Pastel de Carne" }))

    const lote = within(screen.getByRole("region", { name: "Ações em lote" }))
    expect(lote.getByRole("button", { name: "Indisponível" })).toBeDisabled()
    expect(lote.getByRole("button", { name: "Oculto" })).toBeDisabled()
    expect(lote.getByRole("button", { name: "Excluir" })).toBeDisabled()
    expect(lote.getByRole("button", { name: "Limpar seleção" })).toBeEnabled()
  })

  test("perfil completo: tudo liberado", async () => {
    verComoPerfil(perfilDoCardapio(["ver", "criar", "editar", "excluir"]), "lanchonete")
    renderizar()
    const pastel = await linha("Pastel de Carne")

    expect(screen.getByRole("button", { name: "Novo produto" })).toBeEnabled()
    expect(pastel.getByRole("textbox", { name: "Preço" })).toBeEnabled()
    expect(pastel.getByRole("switch", { name: "Disponível" })).toBeEnabled()
    expect(await itemDoMenu("Copiar")).not.toHaveAttribute("aria-disabled", "true")
    expect(screen.getByRole("menuitem", { name: "Excluir" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  test("o Dono continua com tudo liberado", async () => {
    renderizar()
    const pastel = await linha("Pastel de Carne")

    expect(screen.getByRole("button", { name: "Novo produto" })).toBeEnabled()
    expect(pastel.getByRole("textbox", { name: "Preço" })).toBeEnabled()
    expect(pastel.getByRole("switch", { name: "Visível" })).toBeEnabled()
  })

  test("editar sem excluir: só Excluir fica bloqueado, na linha e no lote", async () => {
    verComoPerfil(perfilDoCardapio(["ver", "criar", "editar"]), "lanchonete")
    renderizar()
    const pastel = await linha("Pastel de Carne")

    expect(pastel.getByRole("textbox", { name: "Preço" })).toBeEnabled()
    expect(pastel.getByRole("switch", { name: "Disponível" })).toBeEnabled()
    expect(await itemDoMenu("Copiar")).not.toHaveAttribute("aria-disabled", "true")
    expect(screen.getByRole("menuitem", { name: "Excluir" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )

    await userEvent.keyboard("{Escape}")
    await userEvent.click(pastel.getByRole("checkbox", { name: "Selecionar Pastel de Carne" }))
    const lote = within(screen.getByRole("region", { name: "Ações em lote" }))
    expect(lote.getByRole("button", { name: "Indisponível" })).toBeEnabled()
    expect(lote.getByRole("button", { name: "Excluir" })).toBeDisabled()
  })

  test("ver e editar sem criar: Novo produto e Copiar ficam bloqueados", async () => {
    verComoPerfil(perfilDoCardapio(["ver", "editar"]), "lanchonete")
    renderizar()
    const pastel = await linha("Pastel de Carne")

    expect(screen.getByRole("button", { name: "Novo produto" })).toBeDisabled()
    expect(pastel.getByRole("textbox", { name: "Preço" })).toBeEnabled()
    expect(pastel.getByRole("switch", { name: "Disponível" })).toBeEnabled()
    expect(await itemDoMenu("Copiar")).toHaveAttribute("aria-disabled", "true")
  })
})

describe("FormularioProduto com permissões", { timeout: 15_000 }, () => {
  const abrirOExistente = async () => {
    const pastel = await linha("Pastel de Carne")
    await userEvent.click(pastel.getByRole("button", { name: "Editar" }))
    return within(await screen.findByRole("dialog", { name: /Editar produto/ }, { timeout: 8000 }))
  }

  test("só ver: o formulário abre com os campos e o salvar desabilitados e um aviso", async () => {
    verComoPerfil(perfilDoCardapio(["ver"]), "lanchonete")
    renderizar()
    const painel = await abrirOExistente()

    const salvar = await painel.findByRole("button", { name: "Salvar produto" })
    expect(salvar).toBeDisabled()
    expect(salvar.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(painel.getByLabelText("Nome")).toBeDisabled()
    expect(painel.getByText("Você só pode ver este produto")).toBeInTheDocument()
  })

  test("editar libera o formulário de um produto existente", async () => {
    verComoPerfil(perfilDoCardapio(["ver", "editar"]), "lanchonete")
    renderizar()
    const painel = await abrirOExistente()

    expect(await painel.findByRole("button", { name: "Salvar produto" })).toBeEnabled()
    expect(painel.getByLabelText("Nome")).toBeEnabled()
    expect(painel.queryByText("Você só pode ver este produto")).not.toBeInTheDocument()
  })

  test("produto novo pede criar: só editar não basta", async () => {
    verComoPerfil(perfilDoCardapio(["ver", "editar", "excluir"]), "lanchonete")
    renderizar("novo")

    const painel = within(await screen.findByRole("dialog", { name: "Novo produto" }))
    expect(
      await painel.findByRole("button", { name: "Salvar produto" }, { timeout: 8000 }),
    ).toBeDisabled()
    expect(painel.getByLabelText("Nome")).toBeDisabled()
  })

  test("produto novo com criar e sem editar fica liberado", async () => {
    verComoPerfil(perfilDoCardapio(["ver", "criar"]), "lanchonete")
    renderizar("novo")

    const painel = within(await screen.findByRole("dialog", { name: "Novo produto" }))
    expect(
      await painel.findByRole("button", { name: "Salvar produto" }, { timeout: 8000 }),
    ).toBeEnabled()
    expect(painel.getByLabelText("Nome")).toBeEnabled()
  })

  test("o Dono edita normalmente", async () => {
    renderizar()
    const painel = await abrirOExistente()

    expect(await painel.findByRole("button", { name: "Salvar produto" })).toBeEnabled()
    expect(painel.getByLabelText("Nome")).toBeEnabled()
  })
})
