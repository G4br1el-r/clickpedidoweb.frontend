import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { FiltroPeriodo } from "./filtro-periodo"

const AGORA = new Date(2026, 11, 12, 10, 0, 0)

function abrirCalendario(busca: Record<string, string>) {
  render(
    <NuqsTestingAdapter hasMemory searchParams={busca}>
      <TooltipProvider>
        <FiltroPeriodo />
      </TooltipProvider>
    </NuqsTestingAdapter>,
  )
  return userEvent.setup()
}

function dia(data: string) {
  const botao = document.querySelector<HTMLElement>(`button[data-day="${data}"]`)
  if (!botao)
    throw new Error(
      `dia ${data} fora; há: ${[...document.querySelectorAll("button[data-day]")]
        .slice(0, 3)
        .map((b) => b.getAttribute("data-day"))
        .join(",")}`,
    )
  return botao
}

describe("FiltroPeriodo, calendário", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: AGORA })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  test("ao abrir, o período escolhido já aparece marcado: começo, caminho e fim", async () => {
    const usuario = abrirCalendario({ de: "2026-11-10", ate: "2026-11-26" })

    await usuario.click(await screen.findByRole("button", { name: /10\/11 a 26\/11/ }))

    expect(dia("10/11/2026")).toHaveAttribute("data-range-start", "true")
    expect(dia("15/11/2026")).toHaveAttribute("data-range-middle", "true")
    expect(dia("26/11/2026")).toHaveAttribute("data-range-end", "true")
    expect(dia("09/11/2026")).not.toHaveAttribute("data-range-middle", "true")
    expect(dia("27/11/2026")).not.toHaveAttribute("data-range-middle", "true")
  })

  test("com um período já escolhido, o primeiro clique só marca o começo e o segundo fecha", async () => {
    const usuario = abrirCalendario({ de: "2026-11-10", ate: "2026-11-26" })
    await usuario.click(await screen.findByRole("button", { name: /10\/11 a 26\/11/ }))

    await usuario.click(dia("01/12/2026"))
    expect(dia("01/12/2026")).toHaveAttribute("data-range-start", "true")
    expect(dia("26/11/2026")).not.toHaveAttribute("data-range-end", "true")

    await usuario.click(dia("05/12/2026"))
    expect(await screen.findByRole("button", { name: /01\/12 a 05\/12/ })).toBeInTheDocument()
  })

  test("clicar duas vezes no mesmo dia escolhe só aquele dia", async () => {
    const usuario = abrirCalendario({})
    await usuario.click(await screen.findByRole("button", { name: /7 dias/ }))

    await usuario.click(dia("03/12/2026"))
    await usuario.click(dia("03/12/2026"))

    expect(await screen.findByRole("button", { name: /^03\/12/ })).toBeInTheDocument()
  })

  test("com o período padrão de 7 dias, não há o que limpar", async () => {
    abrirCalendario({})

    expect(await screen.findByRole("button", { name: /7 dias/ })).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Voltar para os últimos 7 dias" }),
    ).not.toBeInTheDocument()
  })

  test("com um período escolhido, o X volta ao padrão de 7 dias, sem cara de apagar", async () => {
    const usuario = abrirCalendario({ de: "2026-11-10", ate: "2026-11-26" })

    const voltar = await screen.findByRole("button", { name: "Voltar para os últimos 7 dias" })
    expect(voltar.querySelector(".lucide-trash-2")).toBeNull()
    await usuario.click(voltar)

    expect(
      await screen.findByRole("button", { name: /06\/12 a 12\/12 · 7 dias/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Voltar para os últimos 7 dias" }),
    ).not.toBeInTheDocument()
  })
})
