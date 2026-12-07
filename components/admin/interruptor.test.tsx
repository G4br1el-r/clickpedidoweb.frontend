import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { Interruptor } from "./interruptor"

const DEPOIS_DA_RECUSA_EM_MS = 700
const ROTULOS = { ligado: "Ativa", desligado: "Inativa" }

function Controlado({
  inicial = true,
  aoMudar,
  aoRecusar,
}: {
  inicial?: boolean
  aoMudar: (proximo: boolean) => string | null
  aoRecusar?: (motivo: string) => void
}) {
  const [marcado, setMarcado] = useState(inicial)
  return (
    <Interruptor
      aria-label="Centro ativa"
      marcado={marcado}
      rotulos={ROTULOS}
      aoRecusar={aoRecusar}
      aoMudar={(proximo) => {
        const motivo = aoMudar(proximo)
        if (!motivo) setMarcado(proximo)
        return motivo
      }}
    />
  )
}

describe("Interruptor", () => {
  afterEach(() => vi.useRealTimers())

  test("mostra o estado no rótulo ao lado e na chave", () => {
    render(<Controlado aoMudar={() => null} />)

    expect(screen.getByRole("switch", { name: "Centro ativa" })).toBeChecked()
    expect(screen.getByText("Ativa")).not.toHaveAttribute("aria-hidden")
    expect(screen.getByText("Inativa")).toHaveAttribute("aria-hidden", "true")
  })

  test("o clique avisa o próximo valor e o rótulo troca", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<(proximo: boolean) => string | null>(() => null)
    render(<Controlado aoMudar={aoMudar} />)

    await usuario.click(screen.getByRole("switch", { name: "Centro ativa" }))

    expect(aoMudar).toHaveBeenCalledWith(false)
    expect(screen.getByRole("switch", { name: "Centro ativa" })).not.toBeChecked()
    expect(screen.getByText("Inativa")).not.toHaveAttribute("aria-hidden")
    expect(screen.getByText("Ativa")).toHaveAttribute("aria-hidden", "true")
  })

  test("o espaço alterna pelo teclado", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<(proximo: boolean) => string | null>(() => null)
    render(<Controlado aoMudar={aoMudar} />)

    await usuario.tab()
    await usuario.keyboard(" ")

    expect(aoMudar).toHaveBeenCalledWith(false)
  })

  test("quando a mudança é recusada, a chave volta e avisa o motivo", async () => {
    const usuario = userEvent.setup()
    const aoRecusar = vi.fn<(motivo: string) => void>()
    render(<Controlado aoMudar={() => "Precisa de uma ativa."} aoRecusar={aoRecusar} />)

    await usuario.click(screen.getByRole("switch", { name: "Centro ativa" }))

    expect(screen.getByRole("switch", { name: "Centro ativa" })).toBeChecked()
    expect(aoRecusar).toHaveBeenCalledWith("Precisa de uma ativa.")
    expect(screen.getByRole("switch", { name: "Centro ativa" })).toHaveAttribute(
      "data-recusando",
      "",
    )
  })

  test("a marca de recusa some sozinha", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const usuario = userEvent.setup({ delay: null })
    render(<Controlado aoMudar={() => "Não."} />)

    await usuario.click(screen.getByRole("switch", { name: "Centro ativa" }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DEPOIS_DA_RECUSA_EM_MS)
    })

    expect(screen.getByRole("switch", { name: "Centro ativa" })).not.toHaveAttribute(
      "data-recusando",
    )
  })

  test("desabilitado, não reage", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<(proximo: boolean) => string | null>(() => null)
    render(<Interruptor aria-label="X" marcado disabled aoMudar={aoMudar} rotulos={ROTULOS} />)

    await usuario.click(screen.getByRole("switch", { name: "X" }))

    expect(aoMudar).not.toHaveBeenCalled()
  })
})
