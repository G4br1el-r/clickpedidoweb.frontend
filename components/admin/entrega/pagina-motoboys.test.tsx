import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaMotoboys } from "./pagina-motoboys"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

const api = () => servidorDo("pizzaria")

async function abrir() {
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaMotoboys />
    </Provedores>,
  )
  await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
  return usuario
}

const linha = (nome: string) => within(screen.getByRole("row", { name: new RegExp(nome) }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaMotoboys", () => {
  test("lista com WhatsApp, entregas de hoje e o link para chamar", async () => {
    const [entrega] = (await api().pedidos.listar({ status: ["concluido"] })).filter(
      (pedido) => pedido.tipo === "entrega",
    )
    await api().pedidos.atribuirMotoboy(entrega.id, "moto-2")
    await abrir()
    const thiago = linha("Thiago Neves")
    expect(thiago.getByText("(12) 99231-8844")).toBeInTheDocument()
    expect(thiago.getByRole("link", { name: "Chamar Thiago Neves no WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/5512992318844"),
    )
    expect(thiago.getByRole("cell", { name: /^\d+$/ })).toBeInTheDocument()
  })

  test("busca pelo nome e a folha separa quem está em rota", async () => {
    const [naRua] = (await api().pedidos.listar({ status: ["saiu-para-entrega"] })).filter(
      (pedido) => pedido.tipo === "entrega",
    )
    await api().pedidos.atribuirMotoboy(naRua.id, "moto-2")
    const usuario = await abrir()

    await usuario.type(screen.getByRole("searchbox", { name: "Buscar motoboy" }), "diego")
    await waitFor(() => expect(screen.getAllByRole("row").slice(1)).toHaveLength(1))
    await usuario.clear(screen.getByRole("searchbox", { name: "Buscar motoboy" }))

    await usuario.click(screen.getByRole("button", { name: "Filtros" }))
    await usuario.click(screen.getByRole("checkbox", { name: /^Em rota, \d+$/ }))
    await usuario.click(screen.getByRole("button", { name: /^Ver \d+ motoboys?$/ }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

    expect(screen.getByRole("row", { name: /Thiago Neves/ })).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /Diego Ramos/ })).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole("button", { name: "Tirar o filtro Agora: Em rota" }),
    ).toBeInTheDocument()
  })

  test("novo motoboy e editar o nome", async () => {
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo motoboy" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo motoboy" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome" }), "Davi Souza")
    await usuario.type(janela.getByRole("textbox", { name: "WhatsApp" }), "12992220000")
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))
    expect(await screen.findByRole("row", { name: /Davi Souza/ })).toBeInTheDocument()

    await usuario.click(linha("Davi Souza").getByRole("button", { name: "Editar Davi Souza" }))
    const editar = within(screen.getByRole("dialog", { name: "Editar motoboy" }))
    const nome = editar.getByRole("textbox", { name: "Nome" })
    await usuario.clear(nome)
    await usuario.type(nome, "Davi Lima")
    await usuario.click(editar.getByRole("button", { name: "Salvar" }))
    expect(await screen.findByRole("row", { name: /Davi Lima/ })).toBeInTheDocument()
  })

  test("desativar pela chave e não excluir quem tem entrega em andamento", async () => {
    const naRua = (
      await api().pedidos.listar({ status: ["recebido", "em-preparo", "pronto"] })
    ).find((pedido) => pedido.tipo === "entrega")
    if (!naRua) throw new Error("A demonstração devia ter uma entrega em andamento")
    await api().pedidos.atribuirMotoboy(naRua.id, "moto-1")
    const usuario = await abrir()

    const chave = linha("Diego Ramos").getByRole("switch", { name: "Diego Ramos ativo" })
    await usuario.click(chave)
    expect(chave).not.toBeChecked()

    await usuario.click(linha("Diego Ramos").getByRole("button", { name: "Excluir Diego Ramos" }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir Diego Ramos?" })).getByRole(
        "button",
        {
          name: "Excluir",
        },
      ),
    )
    expect(
      await screen.findByText("Diego Ramos tem entrega em andamento. Desative em vez de excluir."),
    ).toBeInTheDocument()
    expect(screen.getByRole("row", { name: /Diego Ramos/ })).toBeInTheDocument()
  })

  test("excluir sai da lista e o desfazer do aviso traz o motoboy de volta", async () => {
    const usuario = await abrir()
    await usuario.click(linha("Thiago Neves").getByRole("button", { name: "Excluir Thiago Neves" }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir Thiago Neves?" })).getByRole(
        "button",
        { name: "Excluir" },
      ),
    )
    await waitFor(() =>
      expect(screen.queryByRole("row", { name: /Thiago Neves/ })).not.toBeInTheDocument(),
    )
    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    expect(await screen.findByRole("row", { name: /Thiago Neves/ })).toBeInTheDocument()
    const [thiago] = (await api().motoboys.listar()).filter((item) => item.nome === "Thiago Neves")
    expect(thiago).toMatchObject({ id: "moto-2", telefone: "12992318844" })
  })

  test("sem motoboy, o vazio ensina e cadastra dali", async () => {
    // Quem tem entrega em andamento não sai: cancela essas entregas antes.
    const naRua = (await api().pedidos.listar({})).filter(
      (pedido) => pedido.motoboyId && !["concluido", "cancelado"].includes(pedido.status),
    )
    for (const pedido of naRua) await api().pedidos.cancelar(pedido.id, pedido.status)
    for (const motoboy of await api().motoboys.listar()) await api().motoboys.excluir(motoboy.id)
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    expect(
      await screen.findByText("Nenhum motoboy cadastrado", {}, { timeout: 8000 }),
    ).toBeVisible()
    await usuario.click(screen.getByRole("button", { name: "Cadastrar o primeiro motoboy" }))
    expect(screen.getByRole("dialog", { name: "Novo motoboy" })).toBeInTheDocument()
  })

  test("avisa quando a loja não está aceitando entregas", async () => {
    await api().definirEntrega(false)
    await abrir()
    expect(screen.getByText("A loja não está aceitando entregas agora.")).toBeInTheDocument()
  })
})

describe("PaginaMotoboys: filtro sem resultado", () => {
  test("a busca que não acha ninguém avisa, e Limpar filtros traz a lista de volta", async () => {
    const usuario = await abrir()
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar motoboy" }), "zzz")

    expect(await screen.findByText("Nenhum motoboy com esses filtros")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Limpar filtros" }))

    expect(screen.getByRole("searchbox", { name: "Buscar motoboy" })).toHaveValue("")
    await waitFor(() => expect(screen.getAllByRole("row").length).toBeGreaterThan(1))
  })
})

describe("PaginaMotoboys: carregamento", () => {
  test("enquanto carrega, mostra o esqueleto com a forma da lista", async () => {
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    expect(screen.getByRole("status", { name: "Carregando os motoboys" })).toBeInTheDocument()
    expect(screen.getAllByTestId("esqueleto-linha")).toHaveLength(4)
    await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
    expect(screen.queryByRole("status", { name: "Carregando os motoboys" })).not.toBeInTheDocument()
  })

  test("salvar um motoboy mostra o botão ocupado até o servidor responder", async () => {
    let terminar: () => void = () => {}
    const salvar = vi.spyOn(api().motoboys, "salvar").mockImplementation(
      () =>
        new Promise((resolver) => {
          terminar = () =>
            resolver({ id: "novo", nome: "Caio Lima", telefone: "12991110000", ativo: true })
        }),
    )
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo motoboy" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo motoboy" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome" }), "Caio Lima")
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))

    expect(await janela.findByRole("status", { name: "Salvando o motoboy" })).toBeInTheDocument()
    expect(janela.getByRole("button", { name: /Salvar/ })).toHaveAttribute("aria-busy", "true")
    terminar()
    salvar.mockRestore()
  })

  test("se os motoboys não carregam, mostra a falha e Tentar de novo recarrega", async () => {
    const usuario = userEvent.setup()
    const listar = vi
      .spyOn(api().motoboys, "listar")
      .mockRejectedValueOnce(new Error("Sem conexão"))
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Não deu para carregar os motoboys",
    )
    listar.mockRestore()
    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))
    expect(await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })).toBeVisible()
  })

  test("a chave é o interruptor da casa e o aviso da troca desfaz", async () => {
    const usuario = await abrir()
    const chave = linha("Thiago Neves").getByRole("switch", { name: "Thiago Neves ativo" })
    expect(chave).toHaveAttribute("data-slot", "interruptor")
    expect(chave).toBeChecked()

    await usuario.click(chave)
    expect(await screen.findByText("Thiago Neves desativado.")).toBeInTheDocument()
    expect(chave).not.toBeChecked()

    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    await waitFor(() => expect(chave).toBeChecked())
    const [thiago] = (await api().motoboys.listar()).filter((item) => item.nome === "Thiago Neves")
    expect(thiago.ativo).toBe(true)
  })
})
