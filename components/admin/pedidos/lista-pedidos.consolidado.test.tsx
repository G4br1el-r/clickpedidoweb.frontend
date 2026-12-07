import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { ListaPedidos } from "./lista-pedidos"

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"

const EM_PREPARO = PEDIDOS_DE_TESTE.find((pedido) => pedido.status === "em-preparo") as Pedido
const doCentro: Pedido = {
  ...EM_PREPARO,
  cliente: { nome: "Ana do Centro", telefone: "12991230001" },
  filialId: CENTRO,
}
const daZonaSul: Pedido = {
  ...EM_PREPARO,
  cliente: { nome: "Bia da Zona Sul", telefone: "12991230002" },
  filialId: ZONA_SUL,
}

function Provedores({
  children,
  aoMudarUrl,
}: {
  children: ReactNode
  aoMudarUrl?: OnUrlUpdateFunction
}) {
  return (
    <NuqsTestingAdapter hasMemory onUrlUpdate={aoMudarUrl}>
      <TooltipProvider>{children}</TooltipProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(
  pedidos: Pedido[],
  extras: { aoMudarUrl?: OnUrlUpdateFunction; aoAvancarLote?: (pedidos: Pedido[]) => void } = {},
) {
  return render(
    <Provedores aoMudarUrl={extras.aoMudarUrl}>
      <ListaPedidos pedidos={pedidos} aoAvancarLote={extras.aoAvancarLote} />
    </Provedores>,
  )
}

const linhasDaTabela = () => screen.getAllByRole("row").slice(1)

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
})

describe("ListaPedidos consolidada", () => {
  test("mostra o mesmo número de duas filiais em linhas separadas, cada uma com a etiqueta da filial", () => {
    renderizar([doCentro, daZonaSul])
    const linhas = linhasDaTabela()
    expect(linhas).toHaveLength(2)
    const etiquetas = linhas.map(
      (linha) => within(linha).queryByText(/^(Centro|Zona Sul)$/)?.textContent,
    )
    expect(etiquetas.toSorted()).toEqual(["Centro", "Zona Sul"])
  })

  test("com uma filial escolhida, a etiqueta some", () => {
    useFilialAtual.setState({ escolha: ZONA_SUL })
    renderizar([daZonaSul])
    expect(screen.queryByText("Zona Sul")).not.toBeInTheDocument()
  })

  test("marcar o pedido de uma filial não marca o de mesmo número da outra", async () => {
    const usuario = userEvent.setup()
    const aoAvancarLote = vi.fn()
    renderizar([doCentro, daZonaSul], { aoAvancarLote })
    const nome = `Selecionar o pedido #${EM_PREPARO.numero}`
    const linhaDaBia = screen.getByRole("row", { name: /Bia da Zona Sul/ })
    const linhaDaAna = screen.getByRole("row", { name: /Ana do Centro/ })
    await usuario.click(within(linhaDaBia).getByRole("checkbox", { name: nome }))
    expect(within(linhaDaBia).getByRole("checkbox", { name: nome })).toBeChecked()
    expect(within(linhaDaAna).getByRole("checkbox", { name: nome })).not.toBeChecked()
    expect(screen.getByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      "1 pedido selecionado",
    )
    await usuario.click(screen.getByRole("button", { name: "Avançar 1 pedido" }))
    expect(aoAvancarLote.mock.calls[0][0]).toHaveLength(1)
    expect(aoAvancarLote.mock.calls[0][0][0].filialId).toBe(ZONA_SUL)
  })

  test("abrir o pedido guarda no endereço o número e a filial dele", async () => {
    const usuario = userEvent.setup()
    const aoMudarUrl = vi.fn<OnUrlUpdateFunction>()
    renderizar([daZonaSul], { aoMudarUrl })
    await usuario.click(
      screen.getByRole("button", { name: `Abrir o pedido #${EM_PREPARO.numero}` }),
    )
    const parametros = aoMudarUrl.mock.lastCall?.[0].searchParams
    expect(parametros?.get("pedido")).toBe(String(EM_PREPARO.id))
    expect(parametros?.get("filial")).toBe(ZONA_SUL)
  })
})
