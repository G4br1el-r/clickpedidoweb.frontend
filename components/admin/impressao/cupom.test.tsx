import { render, screen } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { Cupom } from "./cupom"

const base = PEDIDOS_DE_TESTE[0]

const daMesa = (mesa: NonNullable<Pedido["mesa"]>): Pedido => ({ ...base, tipo: "mesa", mesa })

describe("Cupom: mesa", () => {
  test("mesa solta: o canal e o número", () => {
    render(<Cupom pedido={daMesa({ id: "m", numero: 4 })} loja="Loja" area={null} />)

    expect(screen.getByText(/^Mesa no salão 4 · /)).toBeInTheDocument()
  })

  test("mesas juntas e comanda com nome: 'Mesa no salão 4+5+6 · Casal A'", () => {
    render(
      <Cupom
        pedido={daMesa({ id: "m", numero: 4, grupo: "4+5+6", nomeComanda: "Casal A" })}
        loja="Loja"
        area={null}
      />,
    )

    expect(screen.getByText(/^Mesa no salão 4\+5\+6 · Casal A · /)).toBeInTheDocument()
  })
})
