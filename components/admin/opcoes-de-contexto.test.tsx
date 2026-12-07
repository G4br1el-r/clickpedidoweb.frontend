import { act, render, renderHook, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { useGruposDeContexto } from "./opcoes-de-contexto"
import { PainelToaster } from "./painel-toaster"

beforeEach(() => {
  toast.dismiss()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

function montar() {
  render(<PainelToaster />)
  return renderHook(() => useGruposDeContexto())
}

describe("grupos de contexto", () => {
  test("o resumo traz o segmento e a filial atuais", () => {
    const { result } = montar()

    expect(result.current.resumo).toEqual({
      segmento: "Pizzaria",
      filial: "Todas as filiais",
      mostraFilial: true,
    })
  })

  test("a loja de uma filial só não mostra o grupo de filial", () => {
    useSegmentoAtual.setState({ segmento: "farmacia" })
    const { result } = montar()

    expect(result.current.filial).toBeNull()
    expect(result.current.resumo.mostraFilial).toBe(false)
  })

  test("trocar de segmento avisa onde você está e desfaz", async () => {
    const usuario = userEvent.setup()
    const { result } = montar()

    act(() => result.current.segmento.escolher("farmacia"))

    expect(await screen.findByText("Agora vendo Drogaria Bem Estar · Farmácia")).toBeInTheDocument()
    expect(useSegmentoAtual.getState().segmento).toBe("farmacia")

    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    expect(useSegmentoAtual.getState().segmento).toBe("pizzaria")
  })

  test("trocar de filial avisa e desfaz", async () => {
    const usuario = userEvent.setup()
    const { result } = montar()

    act(() => result.current.filial?.escolher("pizzaria-zona-sul"))

    expect(await screen.findByText("Agora vendo Zona Sul · Pizzaria")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    expect(useFilialAtual.getState().escolha).toBe("todas")
  })

  test("ver como outra pessoa avisa e desfaz", async () => {
    const usuario = userEvent.setup()
    const { result } = montar()

    act(() => result.current.usuario?.escolher("pizzaria-caixa"))

    expect(await screen.findByText("Agora vendo como Rafael Ribeiro · Caixa")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))
    expect(useUsuarioAtual.getState().funcionarioId).toBeNull()
  })

  test("a troca volta ao topo da página", () => {
    const rolar = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    const { result } = montar()

    act(() => result.current.segmento.escolher("salao"))

    expect(rolar).toHaveBeenCalledWith({ top: 0 })
  })

  test("escolher o que já está escolhido não avisa nada", () => {
    const { result } = montar()

    act(() => result.current.segmento.escolher("pizzaria"))

    expect(screen.queryByText(/Agora vendo/)).not.toBeInTheDocument()
  })
})
