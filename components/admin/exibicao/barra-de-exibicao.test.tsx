import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { BarraDeExibicao } from "./barra-de-exibicao"

beforeEach(() => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
})

const renderizar = (naTv = false) =>
  render(
    <TooltipProvider>
      <BarraDeExibicao naTv={naTv} />
    </TooltipProvider>,
  )

describe("BarraDeExibicao", () => {
  test("escolhe entre cards e tabela", async () => {
    renderizar()
    expect(screen.getByRole("radio", { name: "Cards" })).toBeChecked()

    await userEvent.click(screen.getByRole("radio", { name: "Tabela" }))

    expect(useExibicaoDePedidos.getState().visao).toBe("tabela")
  })

  test("na tela normal o modo é rolar, e escolher mexe só no da tela", async () => {
    renderizar()
    expect(screen.getByRole("radio", { name: "Rolar" })).toBeChecked()

    await userEvent.click(screen.getByRole("radio", { name: "Tudo junto" }))

    expect(useExibicaoDePedidos.getState().modoDaTela).toBe("junto")
    expect(useExibicaoDePedidos.getState().modoDaTv).toBe("paginar")
  })

  test("na televisão o modo é paginar, e escolher mexe só no da televisão", async () => {
    renderizar(true)
    expect(screen.getByRole("radio", { name: "Paginar" })).toBeChecked()

    await userEvent.click(screen.getByRole("radio", { name: "Rolar" }))

    expect(useExibicaoDePedidos.getState().modoDaTv).toBe("rolar")
  })

  test("'passar sozinho' só aparece no modo paginar e liga e desliga", async () => {
    renderizar()
    expect(screen.queryByRole("switch", { name: "Passar sozinho" })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("radio", { name: "Paginar" }))
    await userEvent.click(screen.getByRole("switch", { name: "Passar sozinho" }))

    expect(useExibicaoDePedidos.getState().passarSozinho).toBe(true)
  })

  test("mostra o tempo que o pronto fica na tela", () => {
    renderizar()

    expect(screen.getByRole("combobox", { name: "Tempo dos prontos na tela" })).toHaveTextContent(
      "90 s",
    )
  })
})
