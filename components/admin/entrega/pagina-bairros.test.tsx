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
import { useRodapeReservado } from "@/lib/admin/rodape-reservado"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { PaginaBairros } from "./pagina-bairros"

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
      <PaginaBairros />
    </Provedores>,
  )
  await screen.findByRole("table", { name: "Bairros" }, { timeout: 8000 })
  return usuario
}

async function filtrarPelaFolha(
  usuario: ReturnType<typeof userEvent.setup>,
  opcao: string,
  resultado: string,
) {
  await usuario.click(screen.getByRole("button", { name: "Filtros" }))
  await usuario.click(screen.getByRole("checkbox", { name: opcao }))
  await usuario.click(screen.getByRole("button", { name: resultado }))
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
}

const linha = (nome: string) =>
  within(screen.getByRole("row", { name: new RegExp(`^Selecionar ${nome}\\b`) }))
const taxaNoServidor = async (nome: string) =>
  (await api().bairros.listar()).find((bairro) => bairro.nome === nome)?.taxa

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

describe("PaginaBairros", () => {
  test("busca pelo nome e filtra pela cidade", async () => {
    await api().bairros.salvar({ cidade: "Lorena", nome: "Vila Nunes", taxa: 9, ativo: true })
    const usuario = await abrir()

    expect(screen.queryByRole("combobox", { name: "Cidade" })).not.toBeInTheDocument()
    await filtrarPelaFolha(usuario, "Lorena, 1", "Ver 1 bairro")
    const linhas = within(screen.getByRole("table", { name: "Bairros" })).getAllByRole("row")
    // Cabeçalho e o bairro de Lorena.
    expect(linhas).toHaveLength(2)
    expect(linhas[1]).toHaveTextContent("Vila Nunes")

    await usuario.click(screen.getByRole("button", { name: "Tirar o filtro Cidade: Lorena" }))
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar bairro" }), "nunes")
    expect(within(screen.getByRole("table", { name: "Bairros" })).getAllByRole("row")).toHaveLength(
      2,
    )
  })

  test("novo bairro; repetido na mesma cidade mostra o erro", async () => {
    const [existente] = await api().bairros.listar()
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo bairro" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo bairro" }))
    await usuario.type(janela.getByRole("textbox", { name: "Cidade" }), existente.cidade)
    await usuario.type(janela.getByRole("textbox", { name: "Bairro" }), "Jardim Novo")
    await usuario.type(janela.getByRole("textbox", { name: "Taxa" }), "7")
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))
    expect(await screen.findByRole("row", { name: /^Selecionar Jardim Novo/ })).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Novo bairro" }))
    const outra = within(screen.getByRole("dialog", { name: "Novo bairro" }))
    await usuario.type(outra.getByRole("textbox", { name: "Cidade" }), existente.cidade)
    await usuario.type(outra.getByRole("textbox", { name: "Bairro" }), existente.nome.toUpperCase())
    await usuario.type(outra.getByRole("textbox", { name: "Taxa" }), "7")
    await usuario.click(outra.getByRole("button", { name: "Salvar" }))
    expect(
      await screen.findByText(`Já existe o bairro ${existente.nome} em ${existente.cidade}.`),
    ).toBeInTheDocument()
  })

  test("a taxa muda na própria linha", async () => {
    const [bairro] = await api().bairros.listar()
    const usuario = await abrir()
    const taxa = linha(bairro.nome).getByRole("textbox", { name: `Taxa de ${bairro.nome}` })
    await usuario.clear(taxa)
    await usuario.type(taxa, "11{Enter}")
    await waitFor(async () => expect(await taxaNoServidor(bairro.nome)).toBe(11))
  })

  test("selecionar vários e mudar a taxa ou desativar de uma vez", async () => {
    const [primeiro, segundo] = await api().bairros.listar()
    const usuario = await abrir()
    await usuario.click(linha(primeiro.nome).getByRole("checkbox"))
    await usuario.click(linha(segundo.nome).getByRole("checkbox"))
    const acoes = within(screen.getByRole("toolbar", { name: "2 bairros selecionados" }))
    expect(useRodapeReservado.getState().reservas).toBe(1)

    await usuario.click(acoes.getByRole("button", { name: "Mudar taxa" }))
    const janela = within(screen.getByRole("dialog", { name: "Mudar a taxa de 2 bairros" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nova taxa" }), "12")
    await usuario.click(janela.getByRole("button", { name: "Aplicar" }))
    await waitFor(async () => expect(await taxaNoServidor(primeiro.nome)).toBe(12))
    expect(await taxaNoServidor(segundo.nome)).toBe(12)

    // Depois de aplicar, a seleção limpa: escolhe de novo só o segundo.
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument()
    await usuario.click(linha(segundo.nome).getByRole("checkbox"))
    await usuario.click(
      within(screen.getByRole("toolbar", { name: "1 bairro selecionado" })).getByRole("button", {
        name: "Desativar",
      }),
    )
    await waitFor(async () =>
      expect((await api().bairros.listar()).find((item) => item.id === segundo.id)?.ativo).toBe(
        false,
      ),
    )
  })

  test("excluir pede confirmação", async () => {
    const [bairro] = await api().bairros.listar()
    const usuario = await abrir()
    await usuario.click(linha(bairro.nome).getByRole("button", { name: `Excluir ${bairro.nome}` }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: `Excluir ${bairro.nome}?` })).getByRole(
        "button",
        { name: "Excluir" },
      ),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole("row", { name: new RegExp(`^Selecionar ${bairro.nome}\\b`) }),
      ).not.toBeInTheDocument(),
    )
    // A linha some antes de o servidor responder. Sem esperar o aviso, ele chega no teste
    // seguinte, com o Desfazer deste.
    expect(await screen.findByText(`${bairro.nome} excluído.`)).toBeInTheDocument()
  })

  test("o desfazer do aviso traz o bairro excluído de volta, com a mesma taxa", async () => {
    const [bairro] = await api().bairros.listar()
    const usuario = await abrir()
    await usuario.click(linha(bairro.nome).getByRole("button", { name: `Excluir ${bairro.nome}` }))
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: `Excluir ${bairro.nome}?` })).getByRole(
        "button",
        { name: "Excluir" },
      ),
    )
    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    expect(
      await screen.findByRole("row", { name: new RegExp(`^Selecionar ${bairro.nome}\\b`) }),
    ).toBeInTheDocument()
    expect((await api().bairros.listar()).find((item) => item.id === bairro.id)).toEqual(bairro)
  })

  test("sem bairro, o vazio explica a taxa padrão e cadastra dali", async () => {
    for (const bairro of await api().bairros.listar()) await api().bairros.excluir(bairro.id)
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <PaginaBairros />
      </Provedores>,
    )
    expect(await screen.findByText("Nenhum bairro cadastrado", {}, { timeout: 8000 })).toBeVisible()
    await usuario.click(screen.getByRole("button", { name: "Cadastrar o primeiro bairro" }))
    expect(screen.getByRole("dialog", { name: "Novo bairro" })).toBeInTheDocument()
  })
})

describe("PaginaBairros: carregamento e lote", () => {
  test("enquanto carrega, mostra o esqueleto com a forma da lista", async () => {
    render(
      <Provedores>
        <PaginaBairros />
      </Provedores>,
    )
    expect(screen.getByRole("status", { name: "Carregando os bairros" })).toBeInTheDocument()
    expect(screen.getAllByTestId("esqueleto-linha")).toHaveLength(8)
    await screen.findByRole("table", { name: "Bairros" }, { timeout: 8000 })
    expect(screen.queryByRole("status", { name: "Carregando os bairros" })).not.toBeInTheDocument()
  })

  test("Ativar só vale quando há bairro desativado entre os marcados", async () => {
    const [primeiro, segundo] = await api().bairros.listar()
    await api().bairros.mudarVarios([primeiro.id, segundo.id], { ativo: true })
    const usuario = await abrir()
    await usuario.click(linha(primeiro.nome).getByRole("checkbox"))
    await usuario.click(linha(segundo.nome).getByRole("checkbox"))
    const acoes = within(screen.getByRole("toolbar", { name: "2 bairros selecionados" }))
    // Os dois já estão ativos: não há o que ativar, mas há o que desativar.
    expect(acoes.getByRole("button", { name: "Ativar" })).toBeDisabled()
    expect(acoes.getByRole("button", { name: "Desativar" })).toBeEnabled()
  })

  test("o bairro marcado que o filtro escondeu sai do lote", async () => {
    await api().bairros.salvar({ cidade: "Lorena", nome: "Vila Nunes", taxa: 9, ativo: true })
    const [existente] = (await api().bairros.listar()).filter((item) => item.cidade !== "Lorena")
    const usuario = await abrir()
    await usuario.click(linha(existente.nome).getByRole("checkbox"))
    expect(screen.getByRole("toolbar", { name: "1 bairro selecionado" })).toBeInTheDocument()

    await filtrarPelaFolha(usuario, "Lorena, 1", "Ver 1 bairro")
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument()
  })

  test("salvar um bairro mostra o botão ocupado até o servidor responder", async () => {
    let terminar: () => void = () => {}
    const salvar = vi.spyOn(api().bairros, "salvar").mockImplementation(
      () =>
        new Promise((resolver) => {
          terminar = () =>
            resolver({ id: "novo", cidade: "Lorena", nome: "Vila Nunes", taxa: 9, ativo: true })
        }),
    )
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo bairro" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo bairro" }))
    await usuario.type(janela.getByRole("textbox", { name: "Cidade" }), "Lorena")
    await usuario.type(janela.getByRole("textbox", { name: "Bairro" }), "Vila Nunes")
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))

    expect(await janela.findByRole("status", { name: "Salvando o bairro" })).toBeInTheDocument()
    expect(janela.getByRole("button", { name: /Salvar/ })).toHaveAttribute("aria-busy", "true")
    terminar()
    salvar.mockRestore()
  })

  test("se os bairros não carregam, mostra a falha e Tentar de novo recarrega", async () => {
    const usuario = userEvent.setup()
    const listar = vi.spyOn(api().bairros, "listar").mockRejectedValueOnce(new Error("Sem conexão"))
    render(
      <Provedores>
        <PaginaBairros />
      </Provedores>,
    )
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Não deu para carregar os bairros",
    )
    listar.mockRestore()
    await usuario.click(screen.getByRole("button", { name: "Tentar de novo" }))
    expect(await screen.findByRole("table", { name: "Bairros" }, { timeout: 8000 })).toBeVisible()
  })

  test("a chave é o interruptor da casa e o aviso da troca desfaz", async () => {
    const [bairro] = await api().bairros.listar()
    const usuario = await abrir()
    const chave = screen.getByRole("switch", { name: `${bairro.nome} ativo` })
    expect(chave).toHaveAttribute("data-slot", "interruptor")

    await usuario.click(chave)
    expect(await screen.findByText(`${bairro.nome} desativado.`)).toBeInTheDocument()
    await waitFor(() => expect(chave).not.toBeChecked())
    expect(chave).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    await waitFor(() => expect(chave).toBeChecked())
  })

  test("o aviso da taxa salva desfaz e volta a taxa anterior", async () => {
    const [bairro] = await api().bairros.listar()
    const usuario = await abrir()
    const taxa = linha(bairro.nome).getByRole("textbox", { name: `Taxa de ${bairro.nome}` })
    await usuario.clear(taxa)
    await usuario.type(taxa, "11{Enter}")
    await waitFor(async () => expect(await taxaNoServidor(bairro.nome)).toBe(11))

    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    await waitFor(async () => expect(await taxaNoServidor(bairro.nome)).toBe(bairro.taxa))
  })

  test("ativar e desativar em lote avisa com Desfazer, que volta o estado anterior", async () => {
    const usuario = await abrir()
    const [primeiro] = await api().bairros.listar()
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos" }))
    const antes = (await api().bairros.listar()).filter((item) => item.ativo).length
    await usuario.click(await screen.findByRole("button", { name: /^Desativar/ }))
    await waitFor(async () =>
      expect((await api().bairros.listar()).filter((item) => item.ativo)).toHaveLength(0),
    )

    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    await waitFor(async () =>
      expect((await api().bairros.listar()).filter((item) => item.ativo)).toHaveLength(antes),
    )
    expect(primeiro).toBeDefined()
  })
})
