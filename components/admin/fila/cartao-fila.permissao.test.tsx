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
import { CartaoFila } from "./cartao-fila"

const emPreparo = PEDIDOS_DE_TESTE.find((pedido) => pedido.status === "em-preparo") as Pedido

function renderizar() {
  const aoAvancar = vi.fn()
  const aoAbrir = vi.fn()
  const aoImprimir = vi.fn()
  render(
    <TooltipProvider>
      <ProvedorDeTela tela="fila">
        <CartaoFila
          pedido={emPreparo}
          agora={new Date(emPreparo.criadoEm)}
          motoboys={[]}
          novo={false}
          ocupado={false}
          aoAvancar={aoAvancar}
          aoAbrir={aoAbrir}
          aoImprimir={aoImprimir}
        />
      </ProvedorDeTela>
    </TooltipProvider>,
  )
  return { aoAvancar, aoAbrir, aoImprimir }
}

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("CartaoFila com permissões", () => {
  it("quem só vê não avança o pedido e vê o cadeado", async () => {
    verComoPerfil(somenteVer())
    const { aoAvancar } = renderizar()

    const botao = screen.getByRole("button", { name: "Marcar como pronto" })
    expect(botao).toBeDisabled()
    expect(botao.querySelector("[data-cadeado]")).toBeInTheDocument()
    await userEvent.click(botao)
    expect(aoAvancar).not.toHaveBeenCalled()
  })

  it("o tooltip explica que falta a permissão de editar", async () => {
    verComoPerfil(somenteVer())
    renderizar()

    await userEvent.hover(
      screen.getByRole("button", { name: "Marcar como pronto" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  it("quem só vê continua abrindo os detalhes e imprimindo", async () => {
    verComoPerfil(somenteVer())
    const { aoAbrir, aoImprimir } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: /^Detalhes de #/ }))
    await userEvent.click(screen.getByRole("button", { name: /cupom de #/ }))

    expect(aoAbrir).toHaveBeenCalledOnce()
    expect(aoImprimir).toHaveBeenCalledOnce()
  })

  it("com o perfil completo, avança como sempre", async () => {
    verComoPerfil(permissoesCompletas())
    const { aoAvancar } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: "Marcar como pronto" }))

    expect(aoAvancar).toHaveBeenCalledOnce()
  })

  it("o Dono avança como sempre", async () => {
    const { aoAvancar } = renderizar()

    await userEvent.click(screen.getByRole("button", { name: "Marcar como pronto" }))

    expect(aoAvancar).toHaveBeenCalledOnce()
  })
})
