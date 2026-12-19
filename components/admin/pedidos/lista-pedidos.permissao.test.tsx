import { render, screen } from "@testing-library/react"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { ListaPedidos } from "./lista-pedidos"

function renderizar() {
  render(
    <NuqsTestingAdapter hasMemory>
      <TooltipProvider>
        <ProvedorDeTela tela="pedidos">
          <ListaPedidos pedidos={PEDIDOS_DE_TESTE} aoAvancarLote={vi.fn()} />
        </ProvedorDeTela>
      </TooltipProvider>
    </NuqsTestingAdapter>,
  )
}

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("ListaPedidos com permissões", () => {
  test("quem pode editar marca pedidos para o lote", () => {
    renderizar()
    expect(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" })).toBeInTheDocument()
  })

  test("quem só vê não ganha caixas de seleção, porque não teria o que fazer com o lote", () => {
    verComoPerfil(somenteVer())
    renderizar()
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  })
})
