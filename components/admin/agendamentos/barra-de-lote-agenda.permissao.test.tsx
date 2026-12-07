import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { semAcoes, somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { BarraDeLoteAgenda } from "./barra-de-lote-agenda"

const marcado = { id: 1, numero: 501, status: "recebido", tipo: "atendimento" } as Pedido

function renderizar() {
  const aoAvancar = vi.fn()
  const aoCancelar = vi.fn()
  const aoLimpar = vi.fn()
  render(
    <TooltipProvider>
      <ProvedorDeTela tela="agendamentos">
        <BarraDeLoteAgenda
          selecionados={[marcado]}
          aoAvancar={aoAvancar}
          aoCancelar={aoCancelar}
          aoLimpar={aoLimpar}
        />
      </ProvedorDeTela>
    </TooltipProvider>,
  )
  return { aoAvancar, aoCancelar, aoLimpar }
}

const botaoDeAvancar = () => screen.getByRole("button", { name: /^Iniciar 1 atendimento/ })
const botaoDeCancelar = () => screen.getByRole("button", { name: "Cancelar 1 atendimento" })

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("BarraDeLoteAgenda com permissões", () => {
  it("quem só vê não avança nem cancela, e vê os cadeados", async () => {
    verComoPerfil(somenteVer())
    const { aoAvancar, aoCancelar } = renderizar()

    expect(botaoDeAvancar()).toBeDisabled()
    expect(botaoDeCancelar()).toBeDisabled()
    expect(botaoDeAvancar().querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(botaoDeCancelar().querySelector("[data-cadeado]")).toBeInTheDocument()
    await userEvent.click(botaoDeAvancar())
    await userEvent.click(botaoDeCancelar())
    expect(aoAvancar).not.toHaveBeenCalled()
    expect(aoCancelar).not.toHaveBeenCalled()
  })

  it("o tooltip do cancelar fala em excluir", async () => {
    verComoPerfil(somenteVer())
    renderizar()

    await userEvent.hover(botaoDeCancelar().parentElement as HTMLElement)

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para excluir")
  })

  it("o tooltip do avançar fala em editar", async () => {
    verComoPerfil(somenteVer())
    renderizar()

    await userEvent.hover(botaoDeAvancar().parentElement as HTMLElement)

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  it("com editar e sem excluir, só o cancelar fica bloqueado", async () => {
    verComoPerfil(semAcoes(permissoesCompletas(), "agendamentos", ["excluir"]))
    const { aoAvancar } = renderizar()

    expect(botaoDeCancelar()).toBeDisabled()
    expect(botaoDeAvancar()).toBeEnabled()
    await userEvent.click(botaoDeAvancar())
    expect(aoAvancar).toHaveBeenCalledWith([marcado])
  })

  it("limpar a seleção continua liberado para quem só vê", async () => {
    verComoPerfil(somenteVer())
    const { aoLimpar } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: "Limpar seleção" }))

    expect(aoLimpar).toHaveBeenCalledOnce()
  })

  it("com o perfil completo, cancela depois de confirmar", async () => {
    verComoPerfil(permissoesCompletas())
    const { aoCancelar } = renderizar()

    await userEvent.click(botaoDeCancelar())
    await userEvent.click(screen.getByRole("button", { name: "Cancelar atendimentos" }))

    expect(aoCancelar).toHaveBeenCalledWith([marcado])
  })

  it("o Dono avança como sempre", async () => {
    const { aoAvancar } = renderizar()

    await userEvent.click(botaoDeAvancar())

    expect(aoAvancar).toHaveBeenCalledWith([marcado])
  })
})
