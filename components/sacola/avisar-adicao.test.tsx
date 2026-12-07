import { render, screen } from "@testing-library/react"
import { Toaster, toast } from "sonner"
import { beforeEach, describe, expect, test } from "vitest"
import { avisarAdicao, reiniciarAvisoDeAdicao } from "./avisar-adicao"
import { useIlhaSacola } from "./ilha-sacola"

const PIZZA = { id: "calabresa", nome: "Pizza Calabresa" }

describe("avisarAdicao", () => {
  beforeEach(() => {
    toast.dismiss()
    reiniciarAvisoDeAdicao()
    useIlhaSacola.setState(useIlhaSacola.getInitialState(), true)
    render(<Toaster />)
  })

  test("sem a coluna da sacola à vista, avisa em toast com o atalho para a sacola", async () => {
    avisarAdicao(PIZZA, [])

    expect(await screen.findByText("Pizza Calabresa adicionado")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ver sacola" })).toBeInTheDocument()
  })

  test("com a coluna à vista, não faz toast: a própria coluna mostra o item novo", async () => {
    useIlhaSacola.setState({ colunaVisivel: true })

    avisarAdicao(PIZZA, [])

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByText("Pizza Calabresa adicionado")).not.toBeInTheDocument()
  })
})
