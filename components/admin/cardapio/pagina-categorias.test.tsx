import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaCategorias } from "./pagina-categorias"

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

const nomes = () => screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label"))

async function abrir() {
  render(
    <Provedores>
      <ProvedorDeTela tela="categorias">
        <PaginaCategorias />
      </ProvedorDeTela>
    </Provedores>,
  )
  await screen.findByRole("listitem", { name: "Pastéis" }, { timeout: 8000 })
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "lanchonete" }, true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaCategorias", () => {
  test("cria uma categoria no fim e sobe ela com o botão", async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.type(screen.getByLabelText("Nova categoria"), "Promoções{Enter}")
    expect((await screen.findAllByRole("listitem")).at(-1)).toHaveAccessibleName("Promoções")

    const antes = nomes()
    const promocoes = within(screen.getByRole("listitem", { name: "Promoções" }))
    await usuario.click(promocoes.getByRole("button", { name: "Subir" }))
    expect(nomes()).toEqual([...antes.slice(0, -2), "Promoções", antes.at(-2)])
    // A lanchonete tem 12 categorias; com a nova, 13. O leitor de tela ouve a nova posição.
    expect(await screen.findByText("Promoções subiu para a posição 12 de 13.")).toBeInTheDocument()
  })

  test("cada linha mostra a posição na ordem das abas", async () => {
    await abrir()
    const pasteis = within(screen.getByRole("listitem", { name: "Pastéis" }))
    expect(pasteis.getByText("1")).toBeInTheDocument()
  })

  test("renomeia na linha e oculta pela chave", async () => {
    const usuario = userEvent.setup()
    await abrir()
    const pasteis = within(screen.getByRole("listitem", { name: "Pastéis" }))
    const nome = pasteis.getByRole("textbox", { name: "Nome da categoria" })
    await usuario.clear(nome)
    await usuario.type(nome, "Pastéis fritos{Enter}")
    expect(await screen.findByText("Categoria salva.")).toBeInTheDocument()

    const visivel = within(screen.getByRole("listitem", { name: "Pastéis fritos" })).getByRole(
      "switch",
      {
        name: "Visível",
      },
    )
    await usuario.click(visivel)
    expect(visivel).not.toBeChecked()
  })

  test("ocultar a categoria avisa e o Desfazer torna ela visível de novo", async () => {
    const usuario = userEvent.setup()
    await abrir()
    const visivel = within(screen.getByRole("listitem", { name: "Pastéis" })).getByRole("switch", {
      name: "Visível",
    })

    await usuario.click(visivel)
    expect(await screen.findByText("Pastéis oculta do cardápio.")).toBeInTheDocument()
    expect(visivel).not.toBeChecked()

    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    await waitFor(() => expect(visivel).toBeChecked())
  })

  test("só exclui categoria vazia, com confirmação", async () => {
    const usuario = userEvent.setup()
    await abrir()
    expect(
      within(screen.getByRole("listitem", { name: "Pastéis" })).getByRole("button", {
        name: "Excluir",
      }),
    ).toBeDisabled()

    await usuario.type(screen.getByLabelText("Nova categoria"), "Vazia{Enter}")
    const vazia = within(await screen.findByRole("listitem", { name: "Vazia" }))
    await usuario.click(vazia.getByRole("button", { name: "Excluir" }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir a categoria Vazia?" })).getByRole(
        "button",
        {
          name: "Sim, excluir",
        },
      ),
    )
    expect(await screen.findByText("Categoria excluída.")).toBeInTheDocument()
    expect(screen.queryByRole("listitem", { name: "Vazia" })).not.toBeInTheDocument()
  })
})

describe("PaginaCategorias: carregamento e movimento", () => {
  test("se a carga falha, mostra o erro e Tentar de novo traz as categorias", async () => {
    const usuario = userEvent.setup()
    vi.spyOn(servidorDo("lanchonete").categorias, "listar").mockRejectedValueOnce(
      new Error("sem rede"),
    )
    render(
      <Provedores>
        <PaginaCategorias />
      </Provedores>,
    )

    const alerta = await screen.findByRole("alert", {}, { timeout: 8000 })
    expect(alerta).toHaveTextContent("Não foi possível carregar as categorias")

    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))
    await screen.findByRole("listitem", { name: "Pastéis" }, { timeout: 8000 })
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  test("enquanto busca, mostra o esqueleto das categorias", async () => {
    render(
      <Provedores>
        <PaginaCategorias />
      </Provedores>,
    )
    expect(screen.getByRole("status", { name: "Carregando as categorias" })).toBeInTheDocument()
    await screen.findByRole("listitem", { name: "Pastéis" }, { timeout: 8000 })
    expect(
      screen.queryByRole("status", { name: "Carregando as categorias" }),
    ).not.toBeInTheDocument()
  })

  test("Adicionar mostra o carregamento enquanto cria e volta ao normal", async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.type(screen.getByLabelText("Nova categoria"), "Sobremesas")
    const clique = usuario.click(screen.getByRole("button", { name: "Adicionar" }))
    // O carregamento dura só o tempo da gravação: basta vê-lo aparecer.
    await screen.findByRole("status", { name: "Adicionando a categoria" })
    await clique
    await screen.findByRole("listitem", { name: "Sobremesas" })
    await waitFor(() =>
      expect(
        screen.queryByRole("status", { name: "Adicionando a categoria" }),
      ).not.toBeInTheDocument(),
    )
  })

  test("a categoria excluída some da tela depois do fade, sem deixar a linha para trás", async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.type(screen.getByLabelText("Nova categoria"), "Vazia{Enter}")
    const vazia = within(await screen.findByRole("listitem", { name: "Vazia" }))
    await usuario.click(vazia.getByRole("button", { name: "Excluir" }))
    await usuario.click(screen.getByRole("button", { name: "Sim, excluir" }))
    await waitFor(() => expect(document.querySelector('li[aria-label="Vazia"]')).toBeNull(), {
      timeout: 3000,
    })
  })
})

const perfilDeCategorias = (acoes: ("ver" | "criar" | "editar" | "excluir")[]) => ({
  ...somenteVer(),
  categorias: acoes,
})

describe("PaginaCategorias com permissões", () => {
  test("só ver: nova categoria, nome, chave e reordenação ficam desabilitados", async () => {
    verComoPerfil(perfilDeCategorias(["ver"]), "lanchonete")
    await abrir()
    const pasteis = within(screen.getByRole("listitem", { name: "Pastéis" }))

    const adicionar = screen.getByRole("button", { name: "Adicionar" })
    expect(adicionar).toBeDisabled()
    expect(adicionar.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(screen.getByLabelText("Nova categoria")).toBeDisabled()
    expect(pasteis.getByRole("textbox", { name: "Nome da categoria" })).toBeDisabled()
    expect(pasteis.getByRole("switch", { name: "Visível" })).toBeDisabled()
    expect(pasteis.getByRole("button", { name: "Arrastar para reordenar" })).toBeDisabled()
    const descer = pasteis.getByRole("button", { name: "Descer" })
    expect(descer).toBeDisabled()
    expect(descer.parentElement?.tagName).toBe("SPAN")
  })

  test("só ver: o tooltip da reordenação explica o bloqueio", async () => {
    verComoPerfil(perfilDeCategorias(["ver"]), "lanchonete")
    await abrir()
    const pasteis = within(screen.getByRole("listitem", { name: "Pastéis" }))

    await userEvent.hover(
      pasteis.getByRole("button", { name: "Descer" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("o Dono continua com tudo liberado", async () => {
    await abrir()
    const pasteis = within(screen.getByRole("listitem", { name: "Pastéis" }))

    expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled()
    expect(pasteis.getByRole("textbox", { name: "Nome da categoria" })).toBeEnabled()
    expect(pasteis.getByRole("switch", { name: "Visível" })).toBeEnabled()
    expect(pasteis.getByRole("button", { name: "Descer" })).toBeEnabled()
  })

  test("editar sem excluir: só o Excluir de uma categoria vazia fica bloqueado", async () => {
    const usuario = userEvent.setup()
    await abrir()
    await usuario.type(screen.getByLabelText("Nova categoria"), "Promoções{Enter}")
    const promocoes = within(await screen.findByRole("listitem", { name: "Promoções" }))

    verComoPerfil(perfilDeCategorias(["ver", "criar", "editar"]), "lanchonete")

    expect(await promocoes.findByRole("button", { name: "Excluir" })).toBeDisabled()
    expect(promocoes.getByRole("switch", { name: "Visível" })).toBeEnabled()
    expect(promocoes.getByRole("button", { name: "Subir" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled()
  })

  test("ver e editar sem criar: só a nova categoria fica bloqueada", async () => {
    verComoPerfil(perfilDeCategorias(["ver", "editar", "excluir"]), "lanchonete")
    await abrir()
    const pasteis = within(screen.getByRole("listitem", { name: "Pastéis" }))

    expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled()
    expect(pasteis.getByRole("textbox", { name: "Nome da categoria" })).toBeEnabled()
    expect(pasteis.getByRole("switch", { name: "Visível" })).toBeEnabled()
  })
})
