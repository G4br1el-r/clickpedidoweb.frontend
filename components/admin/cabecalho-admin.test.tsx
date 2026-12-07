import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { usePaleta } from "@/lib/admin/paleta"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { CabecalhoAdmin } from "./cabecalho-admin"

beforeEach(() => {
  usePaleta.setState(usePaleta.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
})

const renderizar = () =>
  render(
    <TooltipProvider>
      <SidebarProvider>
        <CabecalhoAdmin trilha={[{ titulo: "Cardápio", modulo: "cardapio" }]} />
      </SidebarProvider>
    </TooltipProvider>,
  )

describe("CabecalhoAdmin", () => {
  test("a trilha usa o nome do módulo no segmento escolhido", () => {
    useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
    renderizar()
    expect(screen.getByText("Produtos")).toHaveAttribute("aria-current", "page")
  })

  test("na pizzaria continua Cardápio", () => {
    renderizar()
    expect(screen.getByText("Cardápio")).toHaveAttribute("aria-current", "page")
  })

  test("mostra o seletor de filial quando a loja tem mais de uma", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    renderizar()
    expect(screen.getByRole("button", { name: "Filial: Todas as filiais" })).toBeInTheDocument()
  })

  test("não mostra o seletor de filial quando a loja tem uma só", () => {
    renderizar()
    expect(screen.queryByRole("button", { name: /^filial:/i })).not.toBeInTheDocument()
  })

  test("junta o Ver como e o segmento no menu Demonstração", () => {
    renderizar()
    expect(screen.getByRole("button", { name: "Demonstração" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Segmento:/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Ver como:/ })).not.toBeInTheDocument()
  })

  test("no celular, um botão de contexto com texto abre a folha única", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    renderizar()
    expect(
      screen.getByRole("button", { name: /^Contexto do painel:\s*Pizzaria,\s*Todas as filiais$/ }),
    ).toBeInTheDocument()
  })

  test("a paleta de comandos abre pelo botão do topo", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Abrir a paleta de comandos" }))

    expect(usePaleta.getState().aberta).toBe(true)
  })

  test("sem seletor de filial, o nome da filial fica no lugar dele", () => {
    useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
    renderizar()
    expect(screen.getByTestId("filial-fixa")).toBeInTheDocument()
  })
})
