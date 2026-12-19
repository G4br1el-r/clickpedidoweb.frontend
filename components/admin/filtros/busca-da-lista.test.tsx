import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, test, vi } from "vitest"
import { BuscaDaLista } from "./busca-da-lista"

function BuscaControlada({ aoMudar }: { aoMudar?: (valor: string) => void }) {
  const [valor, setValor] = useState("")
  return (
    <BuscaDaLista
      rotulo="Buscar pedido"
      placeholder="Nº, cliente ou item"
      valor={valor}
      aoMudar={(novo) => {
        setValor(novo)
        aoMudar?.(novo)
      }}
    />
  )
}

describe("BuscaDaLista", () => {
  test("é um campo de busca com o rótulo e o texto de exemplo", () => {
    render(<BuscaControlada />)

    const campo = screen.getByRole("searchbox", { name: "Buscar pedido" })
    expect(campo).toHaveAttribute("placeholder", "Nº, cliente ou item")
    expect(campo).toHaveAttribute("data-busca-do-painel")
  })

  test("avisa cada mudança do texto", async () => {
    const aoMudar = vi.fn()
    render(<BuscaControlada aoMudar={aoMudar} />)

    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar pedido" }), "ana")

    expect(aoMudar).toHaveBeenLastCalledWith("ana")
  })

  test("o botão de limpar só aparece com texto e esvazia o campo", async () => {
    render(<BuscaControlada />)
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument()

    const campo = screen.getByRole("searchbox", { name: "Buscar pedido" })
    await userEvent.type(campo, "ana")
    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }))

    expect(campo).toHaveValue("")
    expect(campo).toHaveFocus()
  })

  test("Esc com texto limpa a busca", async () => {
    render(<BuscaControlada />)
    const campo = screen.getByRole("searchbox", { name: "Buscar pedido" })

    await userEvent.type(campo, "ana{Escape}")

    expect(campo).toHaveValue("")
  })
})
