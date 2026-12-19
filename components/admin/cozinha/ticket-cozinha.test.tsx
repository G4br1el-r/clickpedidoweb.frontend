import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { TicketCozinha } from "./ticket-cozinha"

const emPreparo = PEDIDOS_DE_TESTE.find((pedido) => pedido.status === "em-preparo") as Pedido

function renderizar(ocupado: boolean) {
  const aoAvancar = vi.fn()
  const aoAbrir = vi.fn()
  render(
    <TicketCozinha
      pedido={emPreparo}
      agora={new Date(emPreparo.criadoEm)}
      ocupado={ocupado}
      aoAvancar={aoAvancar}
      aoAbrir={aoAbrir}
    />,
  )
  return { aoAvancar, aoAbrir }
}

describe("TicketCozinha", () => {
  it("parado, o botão de avançar fica pronto para o toque", () => {
    renderizar(false)
    expect(screen.getByRole("button", { name: "Marcar pronto" })).toBeEnabled()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("enquanto o pedido avança, mostra o carregamento e desliga o botão", () => {
    renderizar(true)
    expect(screen.getByRole("status", { name: "Avançando o pedido" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Marcar pronto/ })).toBeDisabled()
  })

  it("clicar no ticket abre os detalhes do pedido", async () => {
    const { aoAbrir } = renderizar(false)

    await userEvent.click(screen.getByText(emPreparo.cliente.nome))

    expect(aoAbrir).toHaveBeenCalledTimes(1)
  })

  it("clicar no botão de avançar não abre os detalhes", async () => {
    const { aoAvancar, aoAbrir } = renderizar(false)

    await userEvent.click(screen.getByRole("button", { name: "Marcar pronto" }))

    expect(aoAvancar).toHaveBeenCalledTimes(1)
    expect(aoAbrir).not.toHaveBeenCalled()
  })

  it("o teclado abre os detalhes pelo botão próprio", async () => {
    const { aoAbrir } = renderizar(false)

    await userEvent.click(screen.getByRole("button", { name: `Detalhes de #${emPreparo.numero}` }))

    expect(aoAbrir).toHaveBeenCalledTimes(1)
  })

  it("de mesa juntada e comanda nomeada, o ticket diz 'Mesa 4+5+6 · Casal A'", () => {
    const comanda: Pedido = {
      ...emPreparo,
      tipo: "mesa",
      mesa: { id: "m", numero: 4, grupo: "4+5+6", nomeComanda: "Casal A" },
    }
    render(
      <TicketCozinha
        pedido={comanda}
        agora={new Date(comanda.criadoEm)}
        ocupado={false}
        aoAvancar={vi.fn()}
        aoAbrir={vi.fn()}
      />,
    )

    expect(screen.getByText("Mesa 4+5+6 · Casal A")).toBeInTheDocument()
  })

  it("o número do pedido vem em destaque e o status aparece escrito", () => {
    renderizar(false)

    expect(screen.getByText(`#${emPreparo.numero}`)).toHaveClass("text-2xl")
    expect(screen.getByText("Em preparo")).toBeInTheDocument()
  })

  it("pronto mostra a contagem para sair da tela", () => {
    const pronto = { ...emPreparo, status: "pronto" as const }
    render(
      <TicketCozinha
        pedido={pronto}
        agora={new Date(pronto.atualizadoEm)}
        ocupado={false}
        segundosDosProntos={90}
        aoAvancar={vi.fn()}
        aoAbrir={vi.fn()}
      />,
    )

    expect(screen.getByText(/^Sai em \d+ s$/)).toBeInTheDocument()
  })
})
