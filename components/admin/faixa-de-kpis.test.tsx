import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { FaixaDeKpis } from "./faixa-de-kpis"

const ITENS = [
  { status: "recebido", titulo: "Novos", total: 3 },
  { status: "em-preparo", titulo: "Em preparo", total: 5 },
  { status: "concluido", titulo: "Concluídos hoje", total: 12 },
] as const

describe("FaixaDeKpis", () => {
  test("mostra um número para cada etapa, com o nome dela", () => {
    render(<FaixaDeKpis itens={ITENS} />)

    const faixa = screen.getByRole("region", { name: "Resumo por status" })
    expect(within(faixa).getByRole("img", { name: "Novos 3" })).toBeInTheDocument()
    expect(within(faixa).getByRole("img", { name: "Em preparo 5" })).toBeInTheDocument()
    expect(within(faixa).getByRole("img", { name: "Concluídos hoje 12" })).toBeInTheDocument()
  })

  test("com aoEscolher, cada número vira um botão que marca o escolhido", async () => {
    const aoEscolher = vi.fn()
    render(<FaixaDeKpis itens={ITENS} aoEscolher={aoEscolher} escolhido="em-preparo" />)

    expect(screen.getByRole("button", { name: "Em preparo 5" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(screen.getByRole("button", { name: "Novos 3" })).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(screen.getByRole("button", { name: "Novos 3" }))

    expect(aoEscolher).toHaveBeenCalledWith("recebido")
  })

  test("sem aoEscolher, não há botões", () => {
    render(<FaixaDeKpis itens={ITENS} />)

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
