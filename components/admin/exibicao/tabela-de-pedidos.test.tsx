import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { AGORA_DE_TESTE as AGORA, PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { TabelaDePedidos } from "./tabela-de-pedidos"

const pedido = (extra: Partial<Pedido>): Pedido => ({
  ...PEDIDOS_DE_TESTE[2],
  cliente: { nome: "Júlia", telefone: "12991230000" },
  criadoEm: new Date(AGORA.getTime() - 12 * 60_000).toISOString(),
  status: "em-preparo",
  tipo: "entrega",
  total: 48.5,
  ...extra,
})

describe("TabelaDePedidos", () => {
  test("uma linha por pedido, com número, canal, cliente, itens, status, tempo e total", () => {
    render(
      <TabelaDePedidos pedidos={[pedido({ id: 7, numero: 7 })]} agora={AGORA} aoAbrir={vi.fn()} />,
    )

    const linha = within(screen.getAllByRole("row")[1])
    expect(linha.getByText("#7")).toBeInTheDocument()
    expect(linha.getByText("Entrega")).toBeInTheDocument()
    expect(linha.getByText("Júlia")).toBeInTheDocument()
    expect(linha.getByText("12 min")).toBeInTheDocument()
    expect(linha.getByText("R$ 48,50")).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Total" })).toBeInTheDocument()
  })

  test("sem total (cozinha), a coluna não existe", () => {
    render(
      <TabelaDePedidos
        pedidos={[pedido({ id: 7, numero: 7 })]}
        agora={AGORA}
        mostrarTotal={false}
        aoAbrir={vi.fn()}
      />,
    )

    expect(screen.queryByRole("columnheader", { name: "Total" })).not.toBeInTheDocument()
    expect(screen.queryByText("R$ 48,50")).not.toBeInTheDocument()
  })

  test("clicar na linha abre o pedido", async () => {
    const aoAbrir = vi.fn()
    const alvo = pedido({ id: 7, numero: 7 })
    render(<TabelaDePedidos pedidos={[alvo]} agora={AGORA} aoAbrir={aoAbrir} />)

    await userEvent.click(screen.getByRole("button", { name: "Abrir pedido #7" }))

    expect(aoAbrir).toHaveBeenCalledWith(alvo)
  })
})
