import type { MouseEvent } from "react"
import { type Action, toast } from "sonner"
import { describe, expect, it, vi } from "vitest"
import { avisarComDesfazer, DESFAZER_EM_MS } from "./avisar-com-desfazer"

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))

describe("avisarComDesfazer", () => {
  it("avisa com a mensagem, dura seis segundos e oferece Desfazer", () => {
    const desfazer = vi.fn()

    avisarComDesfazer("Perfil excluído.", desfazer)

    expect(DESFAZER_EM_MS).toBe(6000)
    expect(toast.success).toHaveBeenCalledWith(
      "Perfil excluído.",
      expect.objectContaining({
        duration: 6000,
        action: expect.objectContaining({ label: "Desfazer" }),
      }),
    )
  })

  it("o botão Desfazer chama a função de desfazer", () => {
    const desfazer = vi.fn()
    avisarComDesfazer("Feito.", desfazer)
    const opcoes = vi.mocked(toast.success).mock.calls.at(-1)?.[1]
    const acao = opcoes?.action as Action

    acao.onClick({} as MouseEvent<HTMLButtonElement>)

    expect(desfazer).toHaveBeenCalledTimes(1)
  })

  it("repassa a descrição quando houver", () => {
    avisarComDesfazer("Feito.", vi.fn(), "Mais detalhe.")

    expect(toast.success).toHaveBeenLastCalledWith(
      "Feito.",
      expect.objectContaining({ description: "Mais detalhe." }),
    )
  })
})
