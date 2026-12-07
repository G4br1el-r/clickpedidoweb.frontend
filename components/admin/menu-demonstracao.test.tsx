import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { MenuDemonstracao } from "./menu-demonstracao"
import { PainelToaster } from "./painel-toaster"

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

function renderizar() {
  return render(
    <>
      <MenuDemonstracao />
      <PainelToaster />
    </>,
  )
}

describe("MenuDemonstracao", () => {
  test("um botão só junta os controles de demonstração", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Demonstração" }))

    expect(screen.getByText("Ver como")).toBeInTheDocument()
    expect(screen.getByText("Segmento")).toBeInTheDocument()
    expect(screen.getByRole("menuitemradio", { name: /Marcos Duarte/ })).toBeChecked()
    expect(screen.getByRole("menuitemradio", { name: /Pizzaria/ })).toBeChecked()
  })

  test("lista os seis segmentos com a loja de cada um", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Demonstração" }))

    expect(screen.getByRole("menuitemradio", { name: /Salão de beleza/ })).toHaveTextContent(
      "Empório das Deusas",
    )
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(12)
  })

  test("escolher outro segmento troca o painel e avisa", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Demonstração" }))
    await usuario.click(screen.getByRole("menuitemradio", { name: /Salão de beleza/ }))

    expect(useSegmentoAtual.getState().segmento).toBe("salao")
    expect(
      await screen.findByText("Agora vendo Empório das Deusas · Salão de beleza"),
    ).toBeInTheDocument()
  })

  test("escolher outra pessoa em Ver como troca o usuário", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Demonstração" }))
    await usuario.click(screen.getByRole("menuitemradio", { name: /Rafael Ribeiro/ }))

    expect(useUsuarioAtual.getState().funcionarioId).toBe("pizzaria-caixa")
  })
})
