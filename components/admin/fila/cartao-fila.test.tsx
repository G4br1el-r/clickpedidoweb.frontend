import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { CartaoFila } from "./cartao-fila"

const emPreparo = PEDIDOS_DE_TESTE.find((pedido) => pedido.status === "em-preparo") as Pedido

function renderizar(ocupado: boolean) {
  const aoAvancar = vi.fn()
  const aoAbrir = vi.fn()
  render(
    <CartaoFila
      pedido={emPreparo}
      agora={new Date(emPreparo.criadoEm)}
      motoboys={[]}
      novo={false}
      ocupado={ocupado}
      aoAvancar={aoAvancar}
      aoAbrir={aoAbrir}
      aoImprimir={vi.fn()}
    />,
  )
  return { aoAvancar, aoAbrir }
}

describe("CartaoFila", () => {
  it("parado, o botão de avançar fica pronto para o toque", () => {
    renderizar(false)
    expect(screen.getByRole("button", { name: "Marcar como pronto" })).toBeEnabled()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("enquanto o pedido avança, mostra o carregamento e desliga o botão", () => {
    renderizar(true)
    expect(screen.getByRole("status", { name: "Avançando o pedido" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Marcar como pronto/ })).toBeDisabled()
  })

  it("clicar no cartão abre os detalhes", async () => {
    const { aoAbrir } = renderizar(false)

    await userEvent.click(screen.getByRole("heading", { name: new RegExp(`#${emPreparo.numero}`) }))

    expect(aoAbrir).toHaveBeenCalledTimes(1)
  })

  it("clicar no botão de avançar não abre os detalhes", async () => {
    const { aoAvancar, aoAbrir } = renderizar(false)

    await userEvent.click(screen.getByRole("button", { name: "Marcar como pronto" }))

    expect(aoAvancar).toHaveBeenCalledTimes(1)
    expect(aoAbrir).not.toHaveBeenCalled()
  })

  it("o botão de detalhes segue existindo para o teclado e o leitor de tela", async () => {
    const { aoAbrir } = renderizar(false)

    await userEvent.click(screen.getByRole("button", { name: `Detalhes de #${emPreparo.numero}` }))

    expect(aoAbrir).toHaveBeenCalledTimes(1)
  })

  it("de mesa juntada e comanda nomeada, o canal diz 'Mesa 4+5+6 · Casal A'", () => {
    const comanda: Pedido = {
      ...emPreparo,
      tipo: "mesa",
      mesa: { id: "m", numero: 4, grupo: "4+5+6", nomeComanda: "Casal A" },
    }
    render(
      <CartaoFila
        pedido={comanda}
        agora={new Date(comanda.criadoEm)}
        motoboys={[]}
        novo={false}
        ocupado={false}
        aoAvancar={vi.fn()}
        aoAbrir={vi.fn()}
        aoImprimir={vi.fn()}
      />,
    )

    expect(screen.getByText("Mesa 4+5+6 · Casal A")).toBeInTheDocument()
  })

  it("o número vem em destaque e o status aparece escrito", () => {
    renderizar(false)

    expect(screen.getByRole("heading", { name: `#${emPreparo.numero}` })).toHaveClass("text-2xl")
    expect(screen.getByText("Em preparo")).toBeInTheDocument()
  })

  it("pronto mostra a contagem para sair da tela", () => {
    const pronto = { ...emPreparo, status: "pronto" as const }
    render(
      <CartaoFila
        pedido={pronto}
        agora={new Date(pronto.atualizadoEm)}
        motoboys={[]}
        novo={false}
        ocupado={false}
        segundosDosProntos={90}
        aoAvancar={vi.fn()}
        aoAbrir={vi.fn()}
        aoImprimir={vi.fn()}
      />,
    )

    expect(screen.getByText(/^Sai em \d+ s$/)).toBeInTheDocument()
  })
})
