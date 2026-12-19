import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import type { Categoria, Produto } from "@/lib/admin/dados/tipos"
import { useRodapeReservado } from "@/lib/admin/rodape-reservado"
import { BarraDeLoteCardapio } from "./barra-de-lote-cardapio"

function produto(id: string, extras: Partial<Produto> = {}) {
  return { id, nome: `Produto ${id}`, disponivel: true, ativo: true, ...extras } as Produto
}

const normal = produto("a")
const esgotado = produto("b", { disponivel: false })
const oculto = produto("c", { ativo: false })

const CATEGORIAS = [
  { id: "cat-pizzas", nome: "Pizzas" },
  { id: "cat-doces", nome: "Doces" },
] as Categoria[]

async function abrirMenu() {
  await userEvent.click(screen.getByRole("button", { name: "Mais ações do lote" }))
  return screen.findByRole("menu")
}

function renderizar(
  selecionados: Produto[],
  extras: Partial<Parameters<typeof BarraDeLoteCardapio>[0]> = {},
) {
  const aoAplicar = vi.fn()
  const aoLimpar = vi.fn()
  const aoAjustarPreco = vi.fn()
  const aoOfertar = vi.fn()
  render(
    <BarraDeLoteCardapio
      selecionados={selecionados}
      categorias={CATEGORIAS}
      aoAplicar={aoAplicar}
      aoAjustarPreco={aoAjustarPreco}
      aoOfertar={aoOfertar}
      aoLimpar={aoLimpar}
      {...extras}
    />,
  )
  return { aoAplicar, aoLimpar, aoAjustarPreco, aoOfertar }
}

describe("BarraDeLoteCardapio", () => {
  it("com produtos marcados, reserva o rodapé para os avisos subirem", () => {
    useRodapeReservado.setState(useRodapeReservado.getInitialState(), true)
    renderizar([normal])
    expect(useRodapeReservado.getState().reservas).toBe(1)
  })

  it("sem produtos marcados, não aparece", () => {
    renderizar([])
    expect(screen.queryByRole("region", { name: "Ações em lote" })).not.toBeInTheDocument()
  })

  it("diz quantos produtos estão marcados", () => {
    renderizar([normal, esgotado])
    expect(screen.getByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      "2 produtos selecionados",
    )
  })

  it("Indisponível manda só quem está disponível", async () => {
    const { aoAplicar } = renderizar([normal, esgotado])
    await userEvent.click(screen.getByRole("button", { name: "Indisponível" }))
    expect(aoAplicar).toHaveBeenCalledWith("indisponivel", [normal])
  })

  it("Disponível manda só quem está esgotado", async () => {
    const { aoAplicar } = renderizar([normal, esgotado])
    await userEvent.click(screen.getByRole("button", { name: "Disponível" }))
    expect(aoAplicar).toHaveBeenCalledWith("disponivel", [esgotado])
  })

  it("Oculto e Visível seguem o campo de visibilidade", async () => {
    const { aoAplicar } = renderizar([normal, oculto])
    await userEvent.click(screen.getByRole("button", { name: "Oculto" }))
    expect(aoAplicar).toHaveBeenLastCalledWith("oculto", [normal])
    await userEvent.click(screen.getByRole("button", { name: "Visível" }))
    expect(aoAplicar).toHaveBeenLastCalledWith("visivel", [oculto])
  })

  it("a ação que não muda ninguém fica desligada", () => {
    renderizar([normal])
    expect(screen.getByRole("button", { name: "Disponível" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Visível" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Indisponível" })).toBeEnabled()
  })

  it("excluir pede confirmação antes de mandar", async () => {
    const { aoAplicar } = renderizar([normal, esgotado])
    await userEvent.click(screen.getByRole("button", { name: "Excluir" }))
    expect(aoAplicar).not.toHaveBeenCalled()

    const dialogo = screen.getByRole("alertdialog", { name: "Excluir 2 produtos?" })
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sim, excluir" }))
    expect(aoAplicar).toHaveBeenCalledWith("excluir", [normal, esgotado])
  })

  it("voltar na confirmação não exclui", async () => {
    const { aoAplicar } = renderizar([normal])
    await userEvent.click(screen.getByRole("button", { name: "Excluir" }))
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }))
    expect(aoAplicar).not.toHaveBeenCalled()
  })

  it("limpa a seleção", async () => {
    const { aoLimpar } = renderizar([normal])
    await userEvent.click(screen.getByRole("button", { name: "Limpar seleção" }))
    expect(aoLimpar).toHaveBeenCalledOnce()
  })

  it("enquanto aplica, mostra o carregamento na ação e não aceita outro clique", async () => {
    const { aoAplicar } = renderizar([normal, esgotado], { aplicando: "indisponivel" })
    expect(screen.getByRole("status", { name: "Aplicando no cardápio" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Indisponível/ }))
    await userEvent.click(screen.getByRole("button", { name: "Disponível" }))
    expect(aoAplicar).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Limpar seleção" })).toBeDisabled()
  })
})

describe("BarraDeLoteCardapio: mais ações", () => {
  const pizza = produto("p", {
    categoriaId: "cat-pizzas",
    preco: 45,
    destaque: false,
    oferta: false,
  })
  const doce = produto("d", {
    categoriaId: "cat-doces",
    preco: 20,
    destaque: true,
    oferta: true,
    precoOriginal: 25,
  })

  it("Destacar manda só quem não é destaque, e Tirar destaque só quem é", async () => {
    const { aoAplicar } = renderizar([pizza, doce])
    await userEvent.click(within(await abrirMenu()).getByRole("menuitem", { name: "Destacar" }))
    expect(aoAplicar).toHaveBeenCalledWith("destacar", [pizza])
    await userEvent.click(
      within(await abrirMenu()).getByRole("menuitem", { name: "Tirar destaque" }),
    )
    expect(aoAplicar).toHaveBeenLastCalledWith("tirar-destaque", [doce])
  })

  it("Tirar da oferta manda só quem está em oferta", async () => {
    const { aoAplicar } = renderizar([pizza, doce])
    await userEvent.click(
      within(await abrirMenu()).getByRole("menuitem", { name: "Tirar da oferta" }),
    )
    expect(aoAplicar).toHaveBeenCalledWith("tirar-oferta", [doce])
  })

  it("Mover para categoria manda quem está em outra categoria", async () => {
    const usuario = userEvent.setup()
    const { aoAplicar } = renderizar([pizza, doce])
    await usuario.click(screen.getByRole("button", { name: "Mais ações do lote" }))
    screen.getByRole("menuitem", { name: "Mover para categoria" }).focus()
    await usuario.keyboard("{ArrowRight}")
    const pizzas = await screen.findByRole("menuitem", { name: "Pizzas" })
    await waitFor(() => expect(pizzas).toHaveFocus())
    await usuario.keyboard("{ArrowDown}")
    expect(screen.getByRole("menuitem", { name: "Doces" })).toHaveFocus()
    await usuario.keyboard("{Enter}")
    expect(aoAplicar).toHaveBeenCalledWith({ mover: "cat-doces" }, [pizza])
  })

  it("Ajustar preço mostra um exemplo e manda o ajuste escolhido", async () => {
    const usuario = userEvent.setup()
    const { aoAjustarPreco } = renderizar([pizza, doce])
    await usuario.click(within(await abrirMenu()).getByRole("menuitem", { name: "Ajustar preço" }))
    const janela = await screen.findByRole("dialog", { name: "Ajustar o preço de 2 produtos" })

    await usuario.type(within(janela).getByLabelText("Quanto"), "10")
    expect(janela).toHaveTextContent("Produto p: de R$ 45,00 para R$ 49,50")
    await usuario.click(within(janela).getByRole("button", { name: "Aplicar em 2 produtos" }))

    expect(aoAjustarPreco).toHaveBeenCalledWith([pizza, doce], {
      modo: "percentual",
      direcao: "aumentar",
      quanto: 10,
    })
  })

  it("ajuste que zeraria algum preço trava o botão e diz por quê", async () => {
    const usuario = userEvent.setup()
    renderizar([pizza, doce])
    await usuario.click(within(await abrirMenu()).getByRole("menuitem", { name: "Ajustar preço" }))
    const janela = await screen.findByRole("dialog")
    await usuario.click(within(janela).getByRole("radio", { name: "Diminuir" }))
    await usuario.click(within(janela).getByRole("radio", { name: "Em reais" }))
    await usuario.type(within(janela).getByLabelText("Quanto"), "20")

    expect(janela).toHaveTextContent("1 produto ficaria com preço zerado ou negativo.")
    expect(within(janela).getByRole("button", { name: "Aplicar em 2 produtos" })).toBeDisabled()
  })

  it("Colocar em oferta pede o desconto e manda", async () => {
    const usuario = userEvent.setup()
    const { aoOfertar } = renderizar([pizza])
    await usuario.click(
      within(await abrirMenu()).getByRole("menuitem", { name: "Colocar em oferta" }),
    )
    const janela = await screen.findByRole("dialog", { name: "Colocar 1 produto em oferta" })
    await usuario.type(within(janela).getByLabelText("Desconto"), "20")
    expect(janela).toHaveTextContent("Produto p: de R$ 45,00 para R$ 36,00")
    await usuario.click(within(janela).getByRole("button", { name: "Colocar em oferta" }))
    expect(aoOfertar).toHaveBeenCalledWith([pizza], 20)
  })
})
