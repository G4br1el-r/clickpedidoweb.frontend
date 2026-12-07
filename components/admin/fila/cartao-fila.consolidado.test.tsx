import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Motoboy, Pedido } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { CartaoFila } from "./cartao-fila"

const entregaEmPreparo = PEDIDOS_DE_TESTE.find(
  (pedido) => pedido.status === "em-preparo" && pedido.tipo === "entrega",
) as Pedido

const doCentro: Pedido = { ...entregaEmPreparo, motoboyId: "moto-1", filialId: "pizzaria-centro" }

const motoboys: Motoboy[] = [
  {
    id: "moto-1",
    nome: "Rafael da Burger",
    telefone: "12999990002",
    ativo: true,
    filialId: "pizzaria-burger-house",
  },
  {
    id: "moto-1",
    nome: "Diego do Centro",
    telefone: "12999990001",
    ativo: true,
    filialId: "pizzaria-centro",
  },
]

function renderizar(pedido: Pedido) {
  render(
    <CartaoFila
      pedido={pedido}
      agora={new Date(pedido.criadoEm)}
      motoboys={motoboys}
      novo={false}
      ocupado={false}
      aoAvancar={vi.fn()}
      aoAbrir={vi.fn()}
      aoImprimir={vi.fn()}
    />,
  )
}

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

describe("CartaoFila consolidado", () => {
  it("mostra a etiqueta da filial do pedido", () => {
    renderizar(doCentro)
    expect(screen.getByText("Centro")).toBeInTheDocument()
  })

  it("com uma filial escolhida, não repete o nome da filial em cada cartão", () => {
    useFilialAtual.setState({ escolha: "pizzaria-centro" })
    renderizar(doCentro)
    expect(screen.queryByText("Centro")).not.toBeInTheDocument()
  })

  it("mostra o motoboy da mesma filial, mesmo que outra tenha um motoboy com o mesmo id", () => {
    renderizar(doCentro)
    expect(screen.getByText("Diego do Centro")).toBeInTheDocument()
    expect(screen.queryByText("Rafael da Burger")).not.toBeInTheDocument()
  })
})
