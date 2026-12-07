import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "next-themes"
import { renderToString } from "react-dom/server"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AlternarTema } from "./alternar-tema"

function abrir(tema: "light" | "dark") {
  localStorage.setItem("theme", tema)
  render(
    <ThemeProvider attribute="class" defaultTheme={tema} enableSystem={false}>
      <TooltipProvider delayDuration={0}>
        <AlternarTema />
      </TooltipProvider>
    </ThemeProvider>,
  )
  return screen.getByRole("button", { name: "Alternar tema claro e escuro" })
}

beforeEach(() => localStorage.clear())

describe("AlternarTema", () => {
  test("no tema escuro, o botão está pressionado", () => {
    expect(abrir("dark")).toHaveAttribute("aria-pressed", "true")
  })

  test("no tema claro, o botão não está pressionado", () => {
    expect(abrir("light")).toHaveAttribute("aria-pressed", "false")
  })

  test("o servidor e o primeiro render do cliente produzem o mesmo aria-pressed", () => {
    localStorage.setItem("theme", "dark")
    const html = renderToString(
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
        <TooltipProvider>
          <AlternarTema />
        </TooltipProvider>
      </ThemeProvider>,
    )
    expect(html).not.toContain("aria-pressed")
  })

  test("a dica diz qual tema está ativo", async () => {
    const botao = abrir("dark")
    await userEvent.hover(botao)
    expect(await screen.findAllByText("Tema escuro ativo")).not.toHaveLength(0)
  })

  test("clicar troca o tema e o estado do botão", async () => {
    const botao = abrir("dark")
    await userEvent.click(botao)
    expect(botao).toHaveAttribute("aria-pressed", "false")
  })
})

describe("AlternarTema com troca própria", () => {
  test("entrega o tema seguinte a quem quiser trocar de outro jeito", async () => {
    localStorage.setItem("theme", "light")
    const trocar = vi.fn()
    render(
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
        <TooltipProvider delayDuration={0}>
          <AlternarTema aoTrocar={trocar} />
        </TooltipProvider>
      </ThemeProvider>,
    )

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Alternar tema claro e escuro" }))

    expect(trocar).toHaveBeenCalledWith("dark")
  })
})
