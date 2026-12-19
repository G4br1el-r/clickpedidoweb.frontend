import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test } from "vitest"
import { Dica, ProvedorDeDicas } from "./dica"

describe("Dica", () => {
  test("mostra o texto ao passar o mouse, mesmo sem um provedor por perto", async () => {
    render(
      <Dica texto="Limpar período">
        <button type="button" aria-label="Limpar período">
          x
        </button>
      </Dica>,
    )

    await userEvent.hover(screen.getByRole("button", { name: "Limpar período" }))

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Limpar período")
  })

  test("também funciona dentro do provedor do app", async () => {
    render(
      <ProvedorDeDicas>
        <Dica texto="Mais ações">
          <button type="button" aria-label="Mais ações">
            x
          </button>
        </Dica>
      </ProvedorDeDicas>,
    )

    await userEvent.hover(screen.getByRole("button", { name: "Mais ações" }))

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Mais ações")
  })
})
