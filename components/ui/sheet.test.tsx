import { render, screen } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "./sheet"

describe("SheetContent", () => {
  test("todo sheet desfoca o fundo por padrão", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Painel</SheetTitle>
            <SheetDescription>Descrição</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>,
    )

    expect(screen.getByRole("dialog", { name: "Painel" })).toBeInTheDocument()
    expect(document.querySelector('[data-slot="sheet-overlay"]')?.className).toContain(
      "backdrop-blur",
    )
  })
})
