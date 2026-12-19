import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { FormularioProduto } from "./formulario-produto"

function Provedores({
  children,
  produto,
  aoMudarUrl,
}: {
  children: ReactNode
  produto: string
  aoMudarUrl?: OnUrlUpdateFunction
}) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory searchParams={{ produto }} onUrlUpdate={aoMudarUrl}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          {/* No app, o Toaster vem dos provedores da raiz. */}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function abrir(segmento: SegmentoPainelId, produto = "novo", aoMudarUrl?: OnUrlUpdateFunction) {
  useSegmentoAtual.setState({ segmento })
  render(
    <Provedores produto={produto} aoMudarUrl={aoMudarUrl}>
      <FormularioProduto />
    </Provedores>,
  )
}

/** O painel abre com o esqueleto; espera o formulário carregar. */
async function formulario() {
  const painel = within(await screen.findByRole("dialog", { name: /produto/i }, { timeout: 8000 }))
  await painel.findByRole("button", { name: "Salvar produto" }, { timeout: 8000 })
  return painel
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("FormularioProduto: campos por filial", () => {
  test("filial de lanchonete dentro da pizzaria segue as regras da lanchonete", async () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialAtual.setState({ escolha: "pizzaria-burger-house" })
    abrir("pizzaria")

    expect((await formulario()).queryByLabelText("Preço de balcão")).not.toBeInTheDocument()
  })

  test("filial de pizzaria dentro da mesma loja mantém o preço de balcão", async () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialAtual.setState({ escolha: "pizzaria-centro" })
    abrir("pizzaria")

    expect((await formulario()).getByLabelText("Preço de balcão")).toBeInTheDocument()
  })
})

describe("FormularioProduto: campos por segmento", () => {
  test("pizzaria: preço de balcão e grupos de opções, sem duração", async () => {
    abrir("pizzaria")
    const campos = await formulario()
    expect(campos.getByLabelText("Preço de balcão")).toBeInTheDocument()
    expect(campos.getByRole("group", { name: "Grupos de opções" })).toBeInTheDocument()
    expect(campos.queryByLabelText("Duração (minutos)")).not.toBeInTheDocument()
  })

  test("salão: duração e vídeo, sem grupos de opções", async () => {
    abrir("salao")
    const campos = await formulario()
    expect(campos.getByLabelText("Duração (minutos)")).toBeInTheDocument()
    expect(campos.getByLabelText("Link do vídeo")).toBeInTheDocument()
    expect(campos.queryByRole("group", { name: "Grupos de opções" })).not.toBeInTheDocument()
  })

  test("açougue escolhe unidade ou quilo; lanchonete não tem balcão", async () => {
    abrir("acougue")
    expect((await formulario()).getByRole("radio", { name: "Por quilo" })).toBeInTheDocument()
  })

  test("lanchonete não tem preço de balcão", async () => {
    abrir("lanchonete")
    expect((await formulario()).queryByLabelText("Preço de balcão")).not.toBeInTheDocument()
  })
})

describe("FormularioProduto: salvar", () => {
  test("sem preencher, mostra o que falta", async () => {
    const usuario = userEvent.setup()
    abrir("pizzaria")
    const campos = await formulario()
    await usuario.click(campos.getByRole("button", { name: "Salvar produto" }))

    expect(await campos.findByText("Informe o nome do produto.")).toBeInTheDocument()
    expect(campos.getByText("Escolha a categoria.")).toBeInTheDocument()
    expect(campos.getByText("Informe o preço.")).toBeInTheDocument()
    // Perto do botão, o resumo: o painel é longo e o erro pode estar fora da vista.
    expect(campos.getByText("Confira 3 campos antes de salvar.")).toBeInTheDocument()
  })

  test("cria um produto com grupo de opções", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    abrir("pizzaria", "novo", aoMudar)
    const campos = await formulario()

    await usuario.type(campos.getByLabelText("Nome"), "Pizza da casa")
    await usuario.click(campos.getByRole("combobox", { name: "Categoria" }))
    await usuario.click(await screen.findByRole("option", { name: "Tradicionais" }))
    await usuario.type(campos.getByLabelText("Preço"), "59,90")

    await usuario.click(campos.getByRole("button", { name: "Adicionar grupo" }))
    const grupo = within(campos.getByRole("group", { name: "Grupo 1" }))
    await usuario.type(grupo.getByLabelText("Nome do grupo"), "Borda")
    await usuario.type(grupo.getByLabelText("Nome da opção 1"), "Catupiry")
    await usuario.type(grupo.getByLabelText("Preço da opção 1"), "8")

    await usuario.click(campos.getByRole("button", { name: "Salvar produto" }))

    expect(await screen.findByText("Produto salvo.")).toBeInTheDocument()
    expect(aoMudar.mock.lastCall?.[0].searchParams.get("produto")).toBeNull()
    const salvo = (await servidorDo("pizzaria").produtos.listar()).find(
      (p) => p.nome === "Pizza da casa",
    )
    expect(salvo?.preco).toBe(59.9)
    expect(salvo?.grupos[0]).toMatchObject({
      nome: "Borda",
      itens: [{ nome: "Catupiry", precoAdicional: 8 }],
    })
  })

  test("Salvar e criar outro grava e deixa o formulário limpo, na mesma categoria", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    abrir("pizzaria", "novo", aoMudar)
    const campos = await formulario()

    await usuario.type(campos.getByLabelText("Nome"), "Pizza da casa")
    await usuario.click(campos.getByRole("combobox", { name: "Categoria" }))
    await usuario.click(await screen.findByRole("option", { name: "Tradicionais" }))
    await usuario.type(campos.getByLabelText("Preço"), "59,90")
    await usuario.click(campos.getByRole("button", { name: "Salvar e criar outro" }))

    expect(await screen.findByText("Produto salvo. Pode criar o próximo.")).toBeInTheDocument()
    expect(aoMudar).not.toHaveBeenCalled()
    expect(campos.getByLabelText("Nome")).toHaveValue("")
    await waitFor(() => expect(campos.getByLabelText("Nome")).toHaveFocus())
    expect(campos.getByLabelText("Preço")).toHaveValue("")
    expect(campos.getByRole("combobox", { name: "Categoria" })).toHaveTextContent("Tradicionais")
    const nomes = (await servidorDo("pizzaria").produtos.listar()).map((p) => p.nome)
    expect(nomes).toContain("Pizza da casa")
  })

  test("editar não oferece Salvar e criar outro", async () => {
    const [primeiro] = await servidorDo("pizzaria").produtos.listar()
    abrir("pizzaria", primeiro.id)
    const campos = await formulario()
    expect(campos.queryByRole("button", { name: "Salvar e criar outro" })).not.toBeInTheDocument()
  })

  test("Duplicar cria a cópia e abre a cópia no formulário", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    const [primeiro] = await servidorDo("pizzaria").produtos.listar()
    abrir("pizzaria", primeiro.id, aoMudar)
    const campos = await formulario()

    await usuario.click(campos.getByRole("button", { name: "Duplicar" }))

    expect(await screen.findByText("Cópia criada.")).toBeInTheDocument()
    const copia = (await servidorDo("pizzaria").produtos.listar()).find(
      (p) => p.nome === `${primeiro.nome} (Cópia)`,
    )
    expect(copia).toBeDefined()
    expect(aoMudar.mock.lastCall?.[0].searchParams.get("produto")).toBe(copia?.id)
  })

  test("com mudanças por salvar, Duplicar fica travado e diz por quê", async () => {
    const usuario = userEvent.setup()
    const [primeiro] = await servidorDo("pizzaria").produtos.listar()
    abrir("pizzaria", primeiro.id)
    const campos = await formulario()
    await usuario.type(campos.getByLabelText("Nome"), " grande")

    const duplicar = campos.getByRole("button", { name: "Duplicar" })
    expect(duplicar).toBeDisabled()
    expect(duplicar).toHaveAccessibleDescription("Salve as mudanças antes de duplicar.")
  })

  test("Usar na categoria toda salva o que mudou antes de copiar as opções", async () => {
    const usuario = userEvent.setup()
    const produtos = await servidorDo("pizzaria").produtos.listar()
    const origem = produtos.find(
      (p) =>
        p.grupos.length > 0 &&
        produtos.some((outro) => outro.id !== p.id && outro.categoriaId === p.categoriaId),
    )
    if (!origem) throw new Error("A demonstração precisa de um produto com opções")
    abrir("pizzaria", origem.id)
    const campos = await formulario()

    const grupo = within(campos.getByRole("group", { name: "Grupo 1" }))
    const nomeDoGrupo = grupo.getByLabelText("Nome do grupo")
    await usuario.clear(nomeDoGrupo)
    await usuario.type(nomeDoGrupo, "Borda recheada")
    await usuario.click(campos.getByRole("button", { name: "Usar na categoria toda" }))
    const confirmacao = await screen.findByRole("alertdialog")
    expect(confirmacao).toHaveTextContent("As mudanças deste produto são salvas antes.")
    await usuario.click(
      within(confirmacao).getByRole("button", { name: "Salvar e usar na categoria" }),
    )

    await screen.findByText(/^Produto salvo e opções copiadas para \d+ produtos\.$/)
    const depois = await servidorDo("pizzaria").produtos.listar()
    const daCategoria = depois.filter((p) => p.categoriaId === origem.categoriaId)
    expect(daCategoria.every((p) => p.grupos[0]?.nome === "Borda recheada")).toBe(true)
    expect(campos.getByRole("button", { name: "Duplicar" })).toBeEnabled()
  })

  test("mínimo maior que o máximo avisa no próprio grupo", async () => {
    const usuario = userEvent.setup()
    abrir("pizzaria")
    const campos = await formulario()
    await usuario.click(campos.getByRole("button", { name: "Adicionar grupo" }))
    const grupo = within(campos.getByRole("group", { name: "Grupo 1" }))
    await usuario.clear(grupo.getByLabelText("Mínimo"))
    await usuario.type(grupo.getByLabelText("Mínimo"), "3")
    await usuario.click(campos.getByRole("button", { name: "Salvar produto" }))

    expect(await grupo.findByText("O mínimo não pode passar do máximo.")).toBeInTheDocument()
  })

  test("os grupos sobem e descem com os botões", async () => {
    const usuario = userEvent.setup()
    abrir("pizzaria")
    const campos = await formulario()
    await usuario.click(campos.getByRole("button", { name: "Adicionar grupo" }))
    await usuario.type(
      within(campos.getByRole("group", { name: "Grupo 1" })).getByLabelText("Nome do grupo"),
      "Sabor",
    )
    await usuario.click(campos.getByRole("button", { name: "Adicionar grupo" }))
    await usuario.type(
      within(campos.getByRole("group", { name: "Grupo 2" })).getByLabelText("Nome do grupo"),
      "Borda",
    )

    await usuario.click(
      within(campos.getByRole("group", { name: "Grupo 2" })).getByRole("button", {
        name: "Subir grupo",
      }),
    )
    expect(
      within(campos.getByRole("group", { name: "Grupo 1" })).getByLabelText("Nome do grupo"),
    ).toHaveValue("Borda")
  })

  test("o custo é opcional, entra no produto salvo e volta ao editar", async () => {
    const usuario = userEvent.setup()
    abrir("pizzaria", "novo")
    const campos = await formulario()
    expect(
      campos.getByText("Para a margem. Em branco, o produto fica sem custo."),
    ).toBeInTheDocument()

    await usuario.type(campos.getByLabelText("Nome"), "Pizza da casa")
    await usuario.click(campos.getByRole("combobox", { name: "Categoria" }))
    await usuario.click(await screen.findByRole("option", { name: "Tradicionais" }))
    await usuario.type(campos.getByLabelText("Preço"), "59,90")
    await usuario.type(campos.getByLabelText("Custo"), "22,50")
    await usuario.click(campos.getByRole("button", { name: "Salvar produto" }))

    expect(await screen.findByText("Produto salvo.")).toBeInTheDocument()
    const salvo = (await servidorDo("pizzaria").produtos.listar()).find(
      (p) => p.nome === "Pizza da casa",
    )
    expect(salvo?.custo).toBe(22.5)
  })

  test("salvar não apaga o que o formulário não edita: estoque e dados do medicamento", async () => {
    const usuario = userEvent.setup()
    const remedio = (await servidorDo("farmacia").produtos.listar()).find(
      (produto) => produto.medicamento,
    )
    if (!remedio) throw new Error("A farmácia de demonstração devia ter medicamento")
    await servidorDo("farmacia").estoque.configurar(remedio.id, {
      controlar: true,
      minimo: 3,
      esgotarAoZerar: true,
    })
    const antes = (await servidorDo("farmacia").produtos.listar()).find(
      (produto) => produto.id === remedio.id,
    )
    abrir("farmacia", remedio.id)
    const campos = await formulario()

    await usuario.click(campos.getByRole("button", { name: "Salvar produto" }))

    expect(await screen.findByText("Produto salvo.")).toBeInTheDocument()
    const depois = (await servidorDo("farmacia").produtos.listar()).find(
      (produto) => produto.id === remedio.id,
    )
    expect(depois?.medicamento).toEqual(remedio.medicamento)
    expect(depois?.estoque).toEqual(antes?.estoque)
  })

  test("editar carrega o produto", async () => {
    const [primeiro] = await servidorDo("pizzaria").produtos.listar()
    abrir("pizzaria", primeiro.id)
    expect(await (await formulario()).findByDisplayValue(primeiro.nome)).toBeInTheDocument()
  })
})

describe("FormularioProduto: fechar sem salvar", () => {
  test("sem mudanças, Esc fecha direto", async () => {
    const usuario = userEvent.setup()
    abrir("pizzaria")
    await formulario()

    await usuario.keyboard("{Escape}")

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /produto/i })).not.toBeInTheDocument(),
    )
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  test("com mudanças, Esc e Cancelar perguntam antes de perder o que foi digitado", async () => {
    const usuario = userEvent.setup()
    abrir("pizzaria")
    const painel = await formulario()
    await usuario.type(painel.getByRole("textbox", { name: "Nome" }), "Pizza da casa")

    await usuario.keyboard("{Escape}")
    expect(screen.getByRole("alertdialog", { name: "Descartar as mudanças?" })).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Continuar editando" }))
    expect(painel.getByRole("textbox", { name: "Nome" })).toHaveValue("Pizza da casa")

    await usuario.click(painel.getByRole("button", { name: "Cancelar" }))
    await usuario.click(screen.getByRole("button", { name: "Descartar" }))
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /produto/i })).not.toBeInTheDocument(),
    )
  })
})

describe("FormularioProduto: combos da adega", () => {
  const COMBO = "prod-master-black-combo-2-gelo"
  const opcoesDoCombo = async () =>
    (await servidorDo("adega").produtos.listar()).find((produto) => produto.id === COMBO)?.grupos ??
    []

  test("as chaves do produto usam o interruptor da casa", async () => {
    abrir("lanchonete")
    const painel = await formulario()
    const chaves = painel.getAllByRole("switch")
    expect(chaves.length).toBeGreaterThan(0)
    for (const chave of chaves) expect(chave).toHaveAttribute("data-slot", "interruptor")
  })

  test("a opção ligada mostra o produto e continua ligada ao salvar", async () => {
    const usuario = userEvent.setup()
    abrir("adega", COMBO)
    const painel = await formulario()
    const gelos = within(painel.getByRole("group", { name: "Grupo 2" }))
    expect(gelos.getByText("Ligada a GELO DE COCO")).toBeInTheDocument()

    await usuario.click(painel.getByRole("button", { name: "Salvar produto" }))
    await screen.findByText("Produto salvo.")
    const coco = (await opcoesDoCombo())[1].itens.find((item) => item.nome === "Gelo de Coco")
    expect(coco?.produtoId).toBe("prod-gelo-de-coco")
  })

  test("adicionar um produto como opção cria a opção já ligada", async () => {
    const usuario = userEvent.setup()
    abrir("adega", COMBO)
    const painel = await formulario()
    const energetico = within(painel.getByRole("group", { name: "Grupo 1" }))
    await usuario.click(energetico.getByRole("button", { name: "Adicionar produto como opção" }))
    await usuario.type(await screen.findByRole("combobox", { name: "Buscar produto" }), "red bull")
    await usuario.click(await screen.findByRole("option", { name: /ENERGETICO RED BULL 250ML/ }))

    expect(energetico.getByDisplayValue("ENERGETICO RED BULL 250ML")).toBeInTheDocument()
    expect(energetico.getByText("Ligada a ENERGETICO RED BULL 250ML")).toBeInTheDocument()
    await usuario.click(painel.getByRole("button", { name: "Salvar produto" }))
    // O aviso de salvo pode ser o do teste anterior: confere no servidor.
    await waitFor(async () =>
      expect((await opcoesDoCombo())[0].itens.at(-1)).toMatchObject({
        nome: "ENERGETICO RED BULL 250ML",
        produtoId: "prod-energetico-red-bull-250ml",
      }),
    )
  })

  test("fora da adega não tem opção ligada a produto", async () => {
    abrir("pizzaria")
    const painel = await formulario()
    await userEvent.setup().click(painel.getByRole("button", { name: "Adicionar grupo" }))
    expect(
      painel.queryByRole("button", { name: "Adicionar produto como opção" }),
    ).not.toBeInTheDocument()
  })
})

describe("FormularioProduto: carregamento", () => {
  test("enquanto o painel abre, o esqueleto tem a forma dos campos", async () => {
    abrir("lanchonete", "novo")
    expect(await screen.findAllByTestId("esqueleto-campo")).not.toHaveLength(0)
    await formulario()
    expect(screen.queryByRole("status", { name: "Carregando o produto" })).not.toBeInTheDocument()
  })

  test("Salvar produto mostra o carregamento enquanto grava", async () => {
    const usuario = userEvent.setup()
    abrir("lanchonete", "novo")
    const campos = await formulario()
    await usuario.type(campos.getByLabelText("Nome"), "Pastel de teste")
    await usuario.click(campos.getByRole("combobox", { name: "Categoria" }))
    await usuario.click((await screen.findAllByRole("option"))[0])
    await usuario.type(campos.getByLabelText("Preço"), "7")

    const clique = usuario.click(campos.getByRole("button", { name: "Salvar produto" }))
    // O carregamento dura só o tempo da gravação: basta vê-lo aparecer.
    await screen.findByRole("status", { name: "Salvando produto" })
    await clique
    expect(await screen.findByText("Produto salvo.")).toBeInTheDocument()
  })
})
