import { act, render, screen } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, test } from "vitest"
import { useSacola } from "@/lib/sacola"
import { Toaster } from "./sonner"

const ITEM = {
  chave: "a",
  produtoId: "a",
  nome: "A",
  imagem: { src: "/a.jpg", width: 1, height: 1 },
  precoUnitario: 10,
  quantidade: 1,
  resumo: [],
}

function deslocamentoInferior() {
  const lista = document.querySelector<HTMLElement>("[data-sonner-toaster]")
  return lista?.style.getPropertyValue("--offset-bottom") ?? ""
}

beforeEach(() => {
  toast.dismiss()
  useSacola.setState({ ...useSacola.getInitialState(), hidratada: true }, true)
})

describe("Toaster", () => {
  test("aparece embaixo, no centro", async () => {
    render(<Toaster />)
    act(() => void toast("Oi"))
    await screen.findByText("Oi")
    const lista = document.querySelector("[data-sonner-toaster]")
    expect(lista).toHaveAttribute("data-y-position", "bottom")
    expect(lista).toHaveAttribute("data-x-position", "center")
  })

  test("com itens na sacola, sobe para não cobrir a barra da sacola", async () => {
    render(<Toaster />)
    act(() => void toast("Sem itens"))
    await screen.findByText("Sem itens")
    const semItens = deslocamentoInferior()
    toast.dismiss()

    act(() => useSacola.setState({ itens: [ITEM] }))
    act(() => void toast("Com itens"))
    await screen.findByText("Com itens")

    expect(Number.parseInt(deslocamentoInferior(), 10)).toBeGreaterThan(
      Number.parseInt(semItens, 10),
    )
  })
})
