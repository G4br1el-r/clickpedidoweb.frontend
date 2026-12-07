import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Toaster, toast } from "sonner"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { lerRascunho } from "@/lib/checkout"
import { lojaAtual } from "@/lib/loja-atual"
import { type ItemSacola, useSacola } from "@/lib/sacola"
import type { Produto } from "@/lib/tipos"
import { ConteudoSacola } from "./sacola-sheet"

const FOTO = {
  src: "/foto.jpg",
  width: 800,
  height: 533,
  blurDataURL: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
}

function item(parcial: Partial<ItemSacola> & Pick<ItemSacola, "chave" | "nome">): ItemSacola {
  return {
    produtoId: parcial.chave,
    imagem: FOTO,
    precoUnitario: 15,
    quantidade: 1,
    resumo: [],
    ...parcial,
  }
}

const COLA = item({ chave: "cola", nome: "Refrigerante de cola 2L", quantidade: 2 })
const GUARANA = item({ chave: "guarana", nome: "Refrigerante de guaraná 2L", precoUnitario: 13 })

const SUGESTAO_A = {
  id: "batata",
  tipo: "produto",
  nome: "Batata",
  descricao: "",
  preco: 8,
  imagem: FOTO,
} as Produto
const SUGESTAO_B = { ...SUGESTAO_A, id: "pao", nome: "Pão", preco: 5 } as Produto

type OpcoesAbrir = Partial<React.ComponentProps<typeof ConteudoSacola>>

function abrir(itens: ItemSacola[], sugestoes: Produto[] = [], opcoes: OpcoesAbrir = {}) {
  useSacola.setState({ itens, hidratada: true })
  const aoContinuar = vi.fn()
  const usuario = userEvent.setup()
  render(
    <TooltipProvider>
      <ConteudoSacola aoContinuar={aoContinuar} sugestoes={sugestoes} {...opcoes} />
      <Toaster />
    </TooltipProvider>,
  )
  return { usuario, aoContinuar }
}

const linha = (nome: string) =>
  screen
    .getAllByRole("listitem")
    .find((elemento) => within(elemento).queryByText(nome, { exact: true })) as HTMLElement

describe("ConteudoSacola", () => {
  beforeEach(() => {
    useSacola.setState(useSacola.getInitialState(), true)
    sessionStorage.clear()
    toast.dismiss()
  })

  test("com mais de um item, dá para esvaziar a sacola de uma vez e desfazer", async () => {
    const { usuario } = abrir([COLA, GUARANA])

    await usuario.click(screen.getByRole("button", { name: "Esvaziar sacola" }))

    expect(await screen.findByText("Sua sacola está vazia")).toBeInTheDocument()
    expect(useSacola.getState().itens).toEqual([])
    expect(await screen.findAllByText("Sacola esvaziada")).not.toHaveLength(0)

    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))

    expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["cola", "guarana"])
    expect(await screen.findByText("Refrigerante de cola 2L")).toBeInTheDocument()
    expect(screen.getByText("Refrigerante de guaraná 2L")).toBeInTheDocument()
  })

  test("com um item só, o botão de esvaziar não aparece: o item já sai com um toque", () => {
    abrir([COLA])

    expect(screen.queryByRole("button", { name: "Esvaziar sacola" })).not.toBeInTheDocument()
  })

  test("cada item é uma linha com nome, quantidade e o total da linha", () => {
    abrir([COLA, GUARANA])

    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    const cola = linha("Refrigerante de cola 2L")
    expect(within(cola).getByText("R$ 30,00")).toBeInTheDocument()
    expect(
      within(cola).getByRole("group", { name: "Quantidade de Refrigerante de cola 2L" }),
    ).toHaveTextContent("2")
  })

  test("com mais de uma unidade, mostra o preço de cada uma", () => {
    abrir([COLA, GUARANA])

    expect(within(linha("Refrigerante de cola 2L")).getByText("2 × R$ 15,00")).toBeInTheDocument()
    expect(within(linha("Refrigerante de guaraná 2L")).queryByText(/×/)).not.toBeInTheDocument()
  })

  test("item por peso mostra o peso somado em kg, não o ×", () => {
    abrir([item({ chave: "picanha", nome: "Picanha", pesoGramas: 500, quantidade: 3 })])

    const picanha = linha("Picanha")
    expect(within(picanha).getByText("1,5 kg")).toBeInTheDocument()
    expect(within(picanha).queryByText(/×/)).not.toBeInTheDocument()
  })

  test("mostra a opção escolhida e a observação de cada item", () => {
    abrir([
      item({
        chave: "pizza",
        nome: "Pizza meio a meio",
        resumo: ["Calabresa", "Borda de catupiry"],
        observacao: "Bem assada",
      }),
    ])

    const pizza = linha("Pizza meio a meio")
    expect(within(pizza).getByText("Calabresa · Borda de catupiry")).toBeInTheDocument()
    expect(within(pizza).getByText("Observação: Bem assada")).toBeInTheDocument()
  })

  test("soma o total dos itens sem a entrega, que mostra só a faixa", () => {
    abrir([COLA, GUARANA])

    expect(screen.queryByText("Subtotal")).not.toBeInTheDocument()
    expect(screen.getByText("Total sem entrega").nextElementSibling).toHaveTextContent("R$ 43,00")
    expect(screen.getByText("Entrega").nextElementSibling).toHaveTextContent("conforme o bairro")
  })

  test("aumentar a quantidade atualiza a linha e o total", async () => {
    const { usuario } = abrir([GUARANA])

    await usuario.click(
      screen.getByRole("button", { name: "Aumentar quantidade de Refrigerante de guaraná 2L" }),
    )

    expect(useSacola.getState().itens[0].quantidade).toBe(2)
    expect(within(linha("Refrigerante de guaraná 2L")).getByText("R$ 26,00")).toBeInTheDocument()
  })

  describe("pedido mínimo", () => {
    test("abaixo do mínimo, diz quanto falta e mostra o progresso", () => {
      abrir([GUARANA])

      expect(screen.getByText("Faltam R$ 17,00 para o pedido mínimo")).toBeInTheDocument()
      expect(
        screen.getByRole("progressbar", { name: "Progresso até o pedido mínimo" }),
      ).toBeInTheDocument()
    })

    test("abaixo do mínimo, o botão continua ativo e convida a adicionar o que falta", async () => {
      const aoAdicionarMais = vi.fn()
      const { usuario, aoContinuar } = abrir([GUARANA], [], { aoAdicionarMais })

      const botao = screen.getByRole("button", { name: /^Adicionar mais R\$\s17,00$/ })
      expect(botao).toBeEnabled()
      const aviso = document.getElementById(botao.getAttribute("aria-describedby") ?? "")
      expect(aviso).toHaveTextContent("Faltam R$ 17,00 para o pedido mínimo")
      await usuario.click(botao)

      expect(aoAdicionarMais).toHaveBeenCalledOnce()
      expect(aoContinuar).not.toHaveBeenCalled()
    })

    test("abaixo do mínimo, sugere dois itens baratos para completar e adiciona com um toque", async () => {
      const { usuario } = abrir([GUARANA], [SUGESTAO_A, SUGESTAO_B])

      const lista = screen.getByRole("list", { name: "Adicionar mais" })
      expect(within(lista).getAllByRole("listitem")).toHaveLength(2)
      await usuario.click(within(lista).getByRole("button", { name: "Adicionar Batata" }))

      expect(useSacola.getState().itens.map(({ produtoId }) => produtoId)).toEqual([
        "guarana",
        "batata",
      ])
    })

    test("com o mínimo atingido, segue sugerindo dois itens em 'Combina com seu pedido'", () => {
      abrir([COLA], [SUGESTAO_A, SUGESTAO_B])

      const lista = screen.getByRole("list", { name: "Combina com seu pedido" })
      expect(within(lista).getAllByRole("listitem")).toHaveLength(2)
      expect(screen.queryByRole("list", { name: "Adicionar mais" })).not.toBeInTheDocument()
    })

    test("destaca a sugestão que sozinha completa o mínimo", () => {
      abrir([GUARANA], [SUGESTAO_A, { ...SUGESTAO_B, preco: 20 }])

      const lista = screen.getByRole("list", { name: "Adicionar mais" })
      const completa = within(lista).getByText("Pão").closest("li") as HTMLElement
      expect(within(completa).getByText("Completa o mínimo")).toBeInTheDocument()
      const outra = within(lista).getByText("Batata").closest("li") as HTMLElement
      expect(within(outra).queryByText("Completa o mínimo")).not.toBeInTheDocument()
    })

    test("depois de adicionar, o + vira um check por instantes e o leitor ouve a confirmação", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      useSacola.setState({ itens: [GUARANA], hidratada: true })
      render(
        <TooltipProvider>
          <ConteudoSacola aoContinuar={vi.fn()} sugestoes={[SUGESTAO_A, SUGESTAO_B]} />
        </TooltipProvider>,
      )

      await usuario.click(screen.getByRole("button", { name: "Adicionar Batata" }))

      expect(screen.getByRole("button", { name: "Batata adicionada" })).toBeInTheDocument()
      const secao = screen.getByRole("list", { name: "Adicionar mais" }).closest("section")
      expect(within(secao as HTMLElement).getByRole("status")).toHaveTextContent(
        "Batata adicionada",
      )
      await act(() => vi.advanceTimersByTimeAsync(1_300))
      expect(screen.getByRole("button", { name: "Adicionar Batata" })).toBeInTheDocument()
      vi.useRealTimers()
    })

    test("com o mínimo atingido, continuar avança", async () => {
      const { usuario, aoContinuar } = abrir([COLA])

      expect(screen.getByText("Pedido mínimo atingido")).toBeInTheDocument()
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
      await usuario.click(screen.getByRole("button", { name: "Continuar" }))

      expect(aoContinuar).toHaveBeenCalledOnce()
    })
  })

  test("o resumo mostra a faixa da entrega da loja", () => {
    abrir([COLA])

    expect(screen.getByText("R$ 6,00 a R$ 12,00, conforme o bairro")).toBeInTheDocument()
  })

  test("a observação do pedido fica recolhida até a pessoa abrir", async () => {
    const { usuario } = abrir([COLA])

    expect(screen.queryByRole("textbox", { name: "Observação do pedido" })).not.toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Adicionar observação ao pedido" }))
    await usuario.type(screen.getByRole("textbox", { name: "Observação do pedido" }), "Sem gelo")

    expect(screen.getByRole("textbox", { name: "Observação do pedido" })).toHaveValue("Sem gelo")
  })

  test("a observação digitada vai para o rascunho do checkout", async () => {
    const { usuario } = abrir([COLA])

    await usuario.click(screen.getByRole("button", { name: "Adicionar observação ao pedido" }))
    await usuario.type(screen.getByRole("textbox", { name: "Observação do pedido" }), "Sem gelo")

    expect(lerRascunho(lojaAtual().id)?.observacao).toBe("Sem gelo")
  })

  test("uma observação já guardada reaparece aberta ao reabrir a sacola", () => {
    sessionStorage.setItem(
      `checkout-rascunho:${lojaAtual().id}`,
      JSON.stringify({ observacao: "Tocar a campainha" }),
    )
    abrir([COLA])

    expect(screen.getByRole("textbox", { name: "Observação do pedido" })).toHaveValue(
      "Tocar a campainha",
    )
  })

  test("remover tira o item, avisa e deixa desfazer", async () => {
    const { usuario } = abrir([COLA, GUARANA])

    await usuario.click(screen.getByRole("button", { name: "Remover Refrigerante de guaraná 2L" }))

    expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["cola"])
    expect(
      await screen.findAllByText("Refrigerante de guaraná 2L saiu da sacola"),
    ).not.toHaveLength(0)
    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["cola", "guarana"])
  })

  test("remover dois itens seguidos mantém um só aviso com Desfazer, sem empilhar", async () => {
    const { usuario } = abrir([GUARANA, item({ chave: "suco", nome: "Suco de laranja" })])

    await usuario.click(screen.getByRole("button", { name: "Remover Refrigerante de guaraná 2L" }))
    await usuario.click(screen.getByRole("button", { name: "Remover Suco de laranja" }))

    expect(await screen.findAllByRole("button", { name: "Desfazer" })).toHaveLength(1)
  })

  describe("desfazer dentro da folha", () => {
    const naFolha = { desfazer: "inline" } as const

    test("remover mostra o desfazer na própria linha, sem toast", async () => {
      const { usuario } = abrir([COLA, GUARANA], [], naFolha)

      await usuario.click(
        screen.getByRole("button", { name: "Remover Refrigerante de guaraná 2L" }),
      )

      expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["cola"])
      expect(await screen.findByText("Refrigerante de guaraná 2L")).toBeInTheDocument()
      expect(screen.getByText("removido")).toBeInTheDocument()
      expect(document.querySelector("[data-sonner-toast]")).toBeNull()
      expect(screen.getAllByRole("listitem")).toHaveLength(2)
    })

    test("o foco vai para o desfazer e desfazer devolve o item ao lugar", async () => {
      const { usuario } = abrir([GUARANA, COLA], [], naFolha)

      await usuario.click(
        screen.getByRole("button", { name: "Remover Refrigerante de guaraná 2L" }),
      )
      const desfazer = await screen.findByRole("button", {
        name: "Desfazer: Refrigerante de guaraná 2L removido",
      })
      expect(desfazer).toHaveFocus()
      await usuario.click(desfazer)

      expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["guarana", "cola"])
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: /^Desfazer/ })).not.toBeInTheDocument(),
      )
    })

    test("some sozinho depois de 5 segundos", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      useSacola.setState({ itens: [COLA, GUARANA], hidratada: true })
      render(
        <TooltipProvider>
          <ConteudoSacola aoContinuar={vi.fn()} desfazer="inline" />
        </TooltipProvider>,
      )

      await usuario.click(
        screen.getByRole("button", { name: "Remover Refrigerante de guaraná 2L" }),
      )
      expect(screen.getByText("removido")).toBeInTheDocument()
      await act(() => vi.advanceTimersByTimeAsync(5_100))

      await waitFor(() => expect(screen.queryByText("removido")).not.toBeInTheDocument())
      expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["cola"])
      vi.useRealTimers()
    })

    test("esvaziar mostra o desfazer no topo e restaura tudo", async () => {
      const { usuario } = abrir([COLA, GUARANA], [], naFolha)

      await usuario.click(screen.getByRole("button", { name: "Esvaziar sacola" }))

      expect(await screen.findByText("Sacola esvaziada")).toBeInTheDocument()
      expect(document.querySelector("[data-sonner-toast]")).toBeNull()
      await usuario.click(screen.getByRole("button", { name: "Desfazer: Sacola esvaziada" }))
      expect(useSacola.getState().itens.map(({ chave }) => chave)).toEqual(["cola", "guarana"])
    })
  })

  test("vazia, convida a escolher no cardápio", () => {
    abrir([])

    expect(screen.getByText("Sua sacola está vazia")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Continuar" })).not.toBeInTheDocument()
  })
})
