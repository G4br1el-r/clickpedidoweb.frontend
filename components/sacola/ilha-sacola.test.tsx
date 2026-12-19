import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ID_AVISO_ADICAO } from "@/lib/aviso-adicao"
import { useSacola } from "@/lib/sacola"
import { IconeSacola, useIlhaSacola } from "./ilha-sacola"

const { toastDispensar } = vi.hoisted(() => ({ toastDispensar: vi.fn() }))

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { dismiss: toastDispensar }) }))

function montar() {
  render(
    <TooltipProvider>
      <IconeSacola />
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

  test("abre o painel da sacola e avisa que o ícone abre um diálogo", async () => {
    montar()

    const botao = screen.getByRole("button", { name: "Abrir sacola" })

    await userEvent.click(botao)

    expect(useIlhaSacola.getState().aberta).toBe(true)
    expect(botao).toHaveAttribute("aria-haspopup", "dialog")
  })

  test("abrir a sacola recolhe o aviso de item adicionado, que só cobriria o total", async () => {
    montar()

    await userEvent.click(screen.getByRole("button", { name: "Abrir sacola" }))

    expect(toastDispensar).toHaveBeenCalledWith(ID_AVISO_ADICAO)
  })
})
