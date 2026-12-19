import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useVisaoDoCatalogo } from "@/lib/admin/visao-do-catalogo"
import { AlternarVisao } from "./alternar-visao"

beforeEach(() => {
  localStorage.clear()
  useVisaoDoCatalogo.setState(useVisaoDoCatalogo.getInitialState(), true)
})

describe("AlternarVisao", () => {
  test("mostra cards e lista, com cards marcado de início", () => {
    render(
      <TooltipProvider>
        <AlternarVisao />
      </TooltipProvider>,
    )

    expect(screen.getByRole("radio", { name: "Cards" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "Lista" })).not.toBeChecked()
  })

  test("escolher lista muda a visão guardada", async () => {
    render(
      <TooltipProvider>
        <AlternarVisao />
      </TooltipProvider>,
    )

    await userEvent.click(screen.getByRole("radio", { name: "Lista" }))

    expect(useVisaoDoCatalogo.getState().visao).toBe("lista")
    expect(screen.getByRole("radio", { name: "Lista" })).toBeChecked()
  })
})
