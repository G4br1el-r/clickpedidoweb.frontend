import { act, render, screen } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, test } from "vitest"
import { useRodapeReservado } from "@/lib/admin/rodape-reservado"
import { useSacola } from "@/lib/sacola"
import { PainelToaster } from "./painel-toaster"

const ITEM = {
  chave: "a",
  produtoId: "a",
  nome: "A",
  imagem: { src: "/a.jpg", width: 1, height: 1 },
  precoUnitario: 10,
  quantidade: 1,
  resumo: [],
}

function lista() {
  return document.querySelector<HTMLElement>("[data-sonner-toaster]")
}

beforeEach(() => {
  toast.dismiss()
  useSacola.setState({ ...useSacola.getInitialState(), hidratada: true }, true)
  useRodapeReservado.setState(useRodapeReservado.getInitialState(), true)
})

describe("PainelToaster", () => {
  test("aparece embaixo, à direita", async () => {
    render(<PainelToaster />)
    act(() => void toast("Oi"))
    await screen.findByText("Oi")

    expect(lista()).toHaveAttribute("data-y-position", "bottom")
    expect(lista()).toHaveAttribute("data-x-position", "right")
  })

  test("não sobe por causa da sacola do cliente", async () => {
    act(() => useSacola.setState({ itens: [ITEM] }))
    render(<PainelToaster />)
    act(() => void toast("Com itens"))
    await screen.findByText("Com itens")

    expect(lista()?.style.getPropertyValue("--offset-bottom")).toBe("16px")
  })

  test("com uma barra de lote no rodapé, o aviso sobe para não cobrir a barra", async () => {
    act(() => useRodapeReservado.setState({ reservas: 1 }))
    render(<PainelToaster />)
    act(() => void toast("Por cima"))
    await screen.findByText("Por cima")

    expect(lista()?.style.getPropertyValue("--offset-bottom")).toBe("112px")
    expect(lista()?.style.getPropertyValue("--mobile-offset-bottom")).toBe("152px")
  })

  test("o botão de ação tem os cantos do painel e área de toque de 44 px", async () => {
    render(<PainelToaster />)
    act(() => void toast("Trocou", { action: { label: "Desfazer", onClick: () => {} } }))
    const botao = await screen.findByRole("button", { name: "Desfazer" })

    expect(botao.className).toContain("!h-11")
    expect(botao.className).toContain("!rounded-md")
    expect(botao.className).not.toContain("rounded-full")
  })

  test("sucesso e erro usam as cores do painel", async () => {
    render(<PainelToaster />)
    act(() => {
      toast.success("Salvo")
      toast.error("Falhou")
    })
    await screen.findByText("Salvo")

    const icones = Array.from(document.querySelectorAll("[data-icon]"))
    expect(icones.map((icone) => icone.getAttribute("data-icon"))).toEqual(
      expect.arrayContaining(["sucesso", "perigo"]),
    )
  })
})
