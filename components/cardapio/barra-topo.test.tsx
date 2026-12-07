import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { BarraTopo } from "./barra-topo"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
}))

beforeEach(() => {
  useLojaAtual.setState({ ...useLojaAtual.getInitialState(), hidratada: true }, true)
  useFilialDaVitrine.setState({ ...useFilialDaVitrine.getInitialState(), hidratada: true }, true)
})

function abrir() {
  render(
    <TooltipProvider>
      <BarraTopo aoVerDetalhes={() => {}} />
    </TooltipProvider>,
  )
}

function larguraDaTela(largura: number) {
  vi.stubGlobal("matchMedia", (consulta: string) => {
    const minimo = Number(consulta.match(/min-width:\s*(\d+)px/)?.[1] ?? 0)
    return {
      matches: largura >= minimo,
      media: consulta,
      addEventListener: () => {},
      removeEventListener: () => {},
    }
  })
}

afterEach(() => vi.unstubAllGlobals())

describe("BarraTopo em celular estreito", () => {
  beforeEach(() => larguraDaTela(390))

  test("A loja e Compartilhar ficam no menu de três pontos, não soltos na barra", async () => {
    abrir()
    expect(screen.queryByRole("button", { name: "A loja" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Compartilhar" })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Mais opções" }))

    expect(await screen.findByRole("menuitem", { name: "A loja" })).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: "Compartilhar" })).toBeInTheDocument()
  })

  test("o seletor de loja mostra o nome da loja, sem cortar", () => {
    abrir()
    expect(screen.getByRole("button", { name: "Loja: Casa da Pizza" })).toHaveTextContent(
      "Casa da Pizza",
    )
  })

  test("mantém tema e Pedidos, e deixa a sacola para a barra de baixo", () => {
    abrir()
    expect(screen.getByRole("button", { name: /tema/i })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Pedidos" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Abrir sacola" })).not.toBeInTheDocument()
  })
})

describe("BarraTopo em tela larga", () => {
  beforeEach(() => larguraDaTela(1440))

  test("mostra A loja e Compartilhar na barra e a sacola no topo", () => {
    abrir()
    expect(screen.getByRole("button", { name: "A loja" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Compartilhar" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Abrir sacola" })).toBeInTheDocument()
  })
})

describe("BarraTopo em tablet", () => {
  beforeEach(() => {
    larguraDaTela(768)
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
  })

  test("o seletor de filial fica na linha de baixo, sem disputar espaço com os botões da barra", () => {
    abrir()
    const barra = screen.getByRole("navigation", { name: "Ações da loja" })
    expect(barra).not.toContainElement(screen.getByRole("button", { name: /^Filial:/ }))
  })
})

describe("BarraTopo em notebook", () => {
  beforeEach(() => {
    larguraDaTela(1024)
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
  })

  test("o seletor de filial cabe na própria barra, ao lado do de loja", () => {
    abrir()
    const barra = screen.getByRole("navigation", { name: "Ações da loja" })
    expect(barra).toContainElement(screen.getByRole("button", { name: /^Filial:/ }))
  })
})

describe("BarraTopo", () => {
  test("mostra o seletor de loja e, com várias filiais, o de filial ao lado", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialDaVitrine.getState().escolher("pizzaria", "pizzaria-zona-sul")
    abrir()
    expect(screen.getByRole("button", { name: "Loja: Casa da Pizza" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Filial: Zona Sul" })).toBeInTheDocument()
  })

  test("com uma filial só, só o seletor de loja aparece", () => {
    abrir()
    expect(screen.getByRole("button", { name: "Loja: Casa da Pizza" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Filial|Escolher filial/ })).not.toBeInTheDocument()
  })
})
