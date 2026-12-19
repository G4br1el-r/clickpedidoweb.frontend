import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { TicketCozinha } from "./ticket-cozinha"

const emPreparo = PEDIDOS_DE_TESTE.find((pedido) => pedido.status === "em-preparo") as Pedido
const recebido: Pedido = { ...emPreparo, status: "recebido" }

function renderizar(pedido: Pedido) {
  const aoAvancar = vi.fn()
  render(
    <TooltipProvider>
      <ProvedorDeTela tela="cozinha">
        <TicketCozinha
          pedido={pedido}
          agora={new Date(pedido.criadoEm)}
          ocupado={false}
          aoAvancar={aoAvancar}
          aoAbrir={vi.fn()}
        />
      </ProvedorDeTela>
    </TooltipProvider>,
  )
  return { aoAvancar }
}

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("TicketCozinha com permissões", () => {
  it("quem só vê não inicia o preparo", async () => {
    verComoPerfil(somenteVer())
    const { aoAvancar } = renderizar(recebido)

    const botao = screen.getByRole("button", { name: "Iniciar preparo" })
    expect(botao).toBeDisabled()
    expect(botao.querySelector("[data-cadeado]")).toBeInTheDocument()
    await userEvent.click(botao)
    expect(aoAvancar).not.toHaveBeenCalled()
  })

  it("quem só vê não marca pronto, e o tooltip diz o motivo", async () => {
    verComoPerfil(somenteVer())
    renderizar(emPreparo)

    const botao = screen.getByRole("button", { name: "Marcar pronto" })
    expect(botao).toBeDisabled()
    await userEvent.hover(botao.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  it("com o perfil completo, inicia o preparo", async () => {
    verComoPerfil(permissoesCompletas())
    const { aoAvancar } = renderizar(recebido)

    await userEvent.click(screen.getByRole("button", { name: "Iniciar preparo" }))

    expect(aoAvancar).toHaveBeenCalledOnce()
  })

  it("o Dono marca pronto como sempre", async () => {
    const { aoAvancar } = renderizar(emPreparo)

    await userEvent.click(screen.getByRole("button", { name: "Marcar pronto" }))

    expect(aoAvancar).toHaveBeenCalledOnce()
  })
})
