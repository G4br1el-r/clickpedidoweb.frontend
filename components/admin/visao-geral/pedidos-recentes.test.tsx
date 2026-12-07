import { render, screen, within } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import { pedidoDeTeste as pedido } from "@/lib/admin/regras/pedidos-de-teste"
import { PedidosRecentes } from "./pedidos-recentes"

const CRIADO = new Date(2026, 10, 13, 19, 40)
const PEDIDOS = [
  { ...pedido(1143, CRIADO, 50, { status: "recebido" }), filialId: "centro" },
  { ...pedido(1592, CRIADO, 80, { status: "concluido" }), filialId: "zona-sul" },
]
const FILIAIS = [
  { id: "centro", nome: "Centro" },
  { id: "zona-sul", nome: "Zona Sul" },
]

describe("PedidosRecentes", () => {
  test("no consolidado, cada pedido diz de qual filial é", () => {
    render(<PedidosRecentes pedidos={PEDIDOS} filiais={FILIAIS} />)

    const linhas = screen.getAllByRole("row").slice(1)
    expect(within(linhas[0]).getByText("CEN")).toBeInTheDocument()
    expect(within(linhas[1]).getByText("ZS")).toBeInTheDocument()
    expect(within(linhas[0]).getByTitle("Centro")).toBeInTheDocument()
  })

  test("numa filial só, não há sigla", () => {
    render(<PedidosRecentes pedidos={PEDIDOS} />)

    expect(screen.queryByText("CEN")).not.toBeInTheDocument()
  })

  test("a hora é a primeira coluna a sair e a situação continua no estreito pelo traço", () => {
    render(<PedidosRecentes pedidos={PEDIDOS} />)

    const cabecalhos = screen.getAllByRole("columnheader")
    expect(cabecalhos.map((coluna) => coluna.textContent)).toEqual([
      "Nº",
      "Hora",
      "Cliente",
      "Total",
      "Situação",
    ])
    expect(cabecalhos[1].className).toContain("@[40rem]:table-cell")
    expect(cabecalhos[4].className).toContain("@[28rem]:table-cell")
    const primeira = screen.getAllByRole("row")[1]
    expect(within(primeira).getByText("Novo", { selector: ".sr-only" })).toBeInTheDocument()
    expect(primeira.querySelector("[data-traco]")).not.toBeNull()
  })
})
