import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test } from "vitest"
import type { Alerta } from "@/lib/admin/regras/dashboard/alertas"
import { FaixaAtencao } from "./faixa-atencao"

const alerta = (id: Alerta["id"], texto: string): Alerta => ({
  id,
  texto,
  acao: { rotulo: `Abrir ${id}`, href: `/admin/${id}` },
})

const CINCO = [
  alerta("receitas", "7 receitas esperando conferência"),
  alerta("lotes", "6 lotes vencendo"),
  alerta("estoque-baixo", "3 produtos com estoque baixo"),
  alerta("estoque-zerado", "2 produtos zerados"),
  alerta("atrasados", "1 pedido atrasado"),
]

describe("FaixaAtencao", () => {
  test("com cinco alertas, mostra os três mais urgentes e oferece ver os outros dois", () => {
    render(<FaixaAtencao alertas={CINCO} />)

    const itens = screen.getAllByRole("listitem")
    expect(itens.slice(0, 3).map((item) => item.textContent)).toEqual([
      "1 pedido atrasadoAbrir atrasados",
      "2 produtos zeradosAbrir estoque-zerado",
      "7 receitas esperando conferênciaAbrir receitas",
    ])
    expect(screen.getByRole("button", { name: "+2 ver todos" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    expect(screen.queryByText("6 lotes vencendo")).not.toBeInTheDocument()
  })

  test("ver todos revela o resto e o botão vira recolher", async () => {
    const usuario = userEvent.setup()
    render(<FaixaAtencao alertas={CINCO} />)

    await usuario.click(screen.getByRole("button", { name: "+2 ver todos" }))

    expect(screen.getByText("6 lotes vencendo")).toBeVisible()
    expect(screen.getByRole("button", { name: "Mostrar menos" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
  })

  test("até três alertas, não há botão", () => {
    render(<FaixaAtencao alertas={CINCO.slice(0, 3)} />)

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  test("sem alertas, a faixa some", () => {
    const { container } = render(<FaixaAtencao alertas={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
