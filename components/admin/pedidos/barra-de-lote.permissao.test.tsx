import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { BarraDeLote } from "./barra-de-lote"

const novo = { id: 1, numero: 401, status: "recebido", tipo: "entrega" } as Pedido

function renderizar() {
  const aoAvancar = vi.fn()
  const aoLimpar = vi.fn()
  render(
    <TooltipProvider>
      <ProvedorDeTela tela="pedidos">
        <BarraDeLote selecionados={[novo]} aoAvancar={aoAvancar} aoLimpar={aoLimpar} />
      </ProvedorDeTela>
    </TooltipProvider>,
  )
  return { aoAvancar, aoLimpar }
}

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("BarraDeLote com permissões", () => {
  it("quem só vê não avança o lote e vê o cadeado", async () => {
    verComoPerfil(somenteVer())
    const { aoAvancar } = renderizar()

    const botao = screen.getByRole("button", { name: "Avançar 1 pedido" })
    expect(botao).toBeDisabled()
    expect(botao.querySelector("[data-cadeado]")).toBeInTheDocument()
    await userEvent.click(botao)
    expect(aoAvancar).not.toHaveBeenCalled()
  })

  it("o tooltip explica que falta a permissão de editar", async () => {
    verComoPerfil(somenteVer())
    renderizar()

    await userEvent.hover(
      screen.getByRole("button", { name: "Avançar 1 pedido" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  it("limpar a seleção continua liberado para quem só vê", async () => {
    verComoPerfil(somenteVer())
    const { aoLimpar } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: "Limpar seleção" }))

    expect(aoLimpar).toHaveBeenCalledOnce()
  })

  it("com o perfil completo, avança como sempre", async () => {
    verComoPerfil(permissoesCompletas())
    const { aoAvancar } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: "Avançar 1 pedido" }))

    expect(aoAvancar).toHaveBeenCalledWith([novo])
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  it("o Dono, que é o padrão, avança como sempre", async () => {
    const { aoAvancar } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: "Avançar 1 pedido" }))

    expect(aoAvancar).toHaveBeenCalledWith([novo])
  })
})
