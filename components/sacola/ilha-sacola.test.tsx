import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ID_AVISO_ADICAO } from "@/lib/aviso-adicao"
import { useSacola } from "@/lib/sacola"
import { IconeSacola, ID_COLUNA_SACOLA, useIlhaSacola } from "./ilha-sacola"

const { toastDispensar } = vi.hoisted(() => ({ toastDispensar: vi.fn() }))

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { dismiss: toastDispensar }) }))

function montar() {
  render(
    <TooltipProvider>
      <IconeSacola />
      <aside id={ID_COLUNA_SACOLA} tabIndex={-1} aria-label="Sua sacola">
        coluna
      </aside>
    </TooltipProvider>,
  )
}

describe("IconeSacola", () => {
  beforeEach(() => {
    useIlhaSacola.setState(useIlhaSacola.getInitialState(), true)
    useSacola.setState(useSacola.getInitialState(), true)
    Element.prototype.scrollIntoView = vi.fn()
    toastDispensar.mockClear()
  })

  test("sem coluna à vista, abre o painel da sacola", async () => {
    montar()

    await userEvent.click(screen.getByRole("button", { name: "Abrir sacola" }))

    expect(useIlhaSacola.getState().aberta).toBe(true)
  })

  test("abrir a sacola recolhe o aviso de item adicionado, que só cobriria o total", async () => {
    montar()

    await userEvent.click(screen.getByRole("button", { name: "Abrir sacola" }))

    expect(toastDispensar).toHaveBeenCalledWith(ID_AVISO_ADICAO)
  })

  test("com a coluna à vista, vira atalho: rola e foca a coluna, sem abrir painel", async () => {
    useIlhaSacola.setState({ colunaVisivel: true })
    montar()
    const botao = screen.getByRole("button", { name: "Ir para a sacola" })

    await userEvent.click(botao)

    expect(useIlhaSacola.getState().aberta).toBe(false)
    expect(screen.getByRole("complementary", { name: "Sua sacola" })).toHaveFocus()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(botao).not.toHaveAttribute("aria-haspopup")
  })
})
