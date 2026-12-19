import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render as renderizar, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import type { ReactElement } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaModulo } from "./pagina-modulo"

const render = (tela: ReactElement) => renderizar(tela, { wrapper: NuqsTestingAdapter })

const roteador = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => roteador,
}))

beforeEach(() => {
  roteador.replace.mockClear()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Equipe e acessos", () => {
  test("o Dono abre a tela, com as abas Funcionários e Perfis de acesso", () => {
    render(<PaginaModulo id="equipe" />)

    expect(screen.getByRole("heading", { level: 1, name: "Equipe e acessos" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Perfis de acesso" })).toBeInTheDocument()
  })
})

describe("visão geral sem acesso", () => {
  beforeEach(() => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useSegmentoAtual.setState({ segmento: "pizzaria", hidratado: true })
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-caixa" })
  })

  test("o Caixa cai direto na primeira tela liberada, sem aviso de falta de acesso", () => {
    render(<PaginaModulo id="visao-geral" />)

    expect(roteador.replace).toHaveBeenCalledWith("/admin/pdv")
    expect(screen.queryByText(/Sem acesso/)).not.toBeInTheDocument()
    expect(screen.getByRole("status", { name: /carregando/i })).toBeInTheDocument()
  })

  test("outro módulo sem acesso não redireciona: mostra o aviso", () => {
    render(<PaginaModulo id="cardapio" />)

    expect(roteador.replace).not.toHaveBeenCalled()
    expect(screen.getByText("Sem acesso a Cardápio")).toBeInTheDocument()
  })
})

describe("sem acesso", () => {
  beforeEach(() => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useSegmentoAtual.setState({ segmento: "pizzaria", hidratado: true })
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-caixa" })
  })

  test("a tela sem permissão de ver mostra o aviso e leva para a primeira tela liberada", () => {
    render(<PaginaModulo id="cardapio" />)

    expect(screen.getByText("Sem acesso a Cardápio")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ir para PDV" })).toHaveAttribute("href", "/admin/pdv")
  })

  test("a tela com permissão abre normalmente", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="pdv" />
      </QueryClientProvider>,
    )

    expect(screen.queryByText(/Sem acesso/)).not.toBeInTheDocument()
  })

  test("a Equipe é só do Dono", () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-gerente" })
    render(<PaginaModulo id="equipe" />)

    expect(screen.getByText("Sem acesso a Equipe e acessos")).toBeInTheDocument()
  })

  test("sem nenhuma tela liberada, não há para onde ir", () => {
    const equipe = useEquipe.getState()
    useEquipe.setState({
      roles: equipe.roles.map((role) => (role.id === "caixa" ? { ...role, permissoes: {} } : role)),
    })
    render(<PaginaModulo id="pedidos" />)

    expect(screen.getByText("Sem acesso a Pedidos")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /Ir para/ })).not.toBeInTheDocument()
  })

  test("o Dono abre qualquer tela", () => {
    useUsuarioAtual.setState({ funcionarioId: null })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="estoque" />
      </QueryClientProvider>,
    )

    expect(screen.queryByText(/Sem acesso/)).not.toBeInTheDocument()
  })
})

describe("módulos que exigem uma filial", () => {
  beforeEach(() => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useSegmentoAtual.setState({ segmento: "pizzaria", hidratado: true })
    useFilialAtual.setState({ hidratado: true })
  })

  test("o PDV com todas as filiais pede para escolher uma que tenha PDV", () => {
    render(<PaginaModulo id="pdv" />)

    expect(screen.getByText("PDV funciona em uma filial por vez")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Centro" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zona Sul" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Burger House" })).not.toBeInTheDocument()
  })

  test("o Garçom com todas as filiais oferece todas, porque a lanchonete também tem garçom", () => {
    render(<PaginaModulo id="garcom" />)

    expect(screen.getByText("Garçom funciona em uma filial por vez")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Burger House" })).toBeInTheDocument()
  })

  test("antes de carregar a filial guardada, não mostra o aviso", () => {
    useFilialAtual.setState({ hidratado: false })
    render(<PaginaModulo id="pdv" />)

    expect(screen.queryByText(/funciona em uma filial por vez/)).not.toBeInTheDocument()
  })

  test("escolher a filial no aviso troca o painel para ela", async () => {
    const usuario = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="pdv" />
      </QueryClientProvider>,
    )

    await usuario.click(screen.getByRole("button", { name: "Zona Sul" }))

    expect(useFilialAtual.getState().escolha).toBe("pizzaria-zona-sul")
  })

  test("com a filial escolhida, mostra a página do módulo", () => {
    useFilialAtual.setState({ escolha: "pizzaria-centro" })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="pdv" />
      </QueryClientProvider>,
    )

    expect(screen.queryByText(/funciona em uma filial por vez/)).not.toBeInTheDocument()
  })

  test("módulo que a filial escolhida não tem avisa pelo segmento da filial", () => {
    useFilialAtual.setState({ escolha: "pizzaria-burger-house" })
    render(<PaginaModulo id="pdv" />)

    expect(screen.getByText("PDV não faz parte de Lanchonete")).toBeInTheDocument()
  })

  test("com todas as filiais, módulo que alguma delas tem aparece", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="mesas" />
      </QueryClientProvider>,
    )

    expect(screen.queryByText(/não faz parte/)).not.toBeInTheDocument()
  })
})

describe("PaginaModulo", () => {
  test("não avisa nada antes de carregar o segmento salvo neste navegador", () => {
    useSegmentoAtual.setState({ segmento: "salao", hidratado: false })
    render(<PaginaModulo id="mesas" />)

    expect(screen.queryByText(/não faz parte/)).not.toBeInTheDocument()
  })

  test("avisa quando o módulo não faz parte do segmento e leva para a visão geral", () => {
    useSegmentoAtual.setState({ segmento: "salao", hidratado: true })
    render(<PaginaModulo id="mesas" />)

    expect(screen.getByText("Mesas não faz parte de Salão de beleza")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Ir para a visão geral" })).toHaveAttribute(
      "href",
      "/admin",
    )
  })

  test("no segmento que tem o módulo, mostra a página dele", () => {
    useSegmentoAtual.setState({ segmento: "adega", hidratado: true })
    // A página de Mesas lê os dados da loja: precisa do cliente do React Query.
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="mesas" />
      </QueryClientProvider>,
    )

    expect(screen.queryByText(/não faz parte/)).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: "Mesas" })).toBeInTheDocument()
  })
})

describe("módulos da farmácia", () => {
  test.each([
    ["receitas", "Receitas"],
    ["controlados", "Controlados"],
    ["validade", "Lotes e validade"],
  ] as const)("%s abre a tela própria na farmácia", (id, titulo) => {
    useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id={id} />
      </QueryClientProvider>,
    )
    expect(screen.queryByText("Em construção")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: titulo })).toBeInTheDocument()
  })

  test("na pizzaria, receitas não faz parte do segmento", () => {
    useSegmentoAtual.setState({ segmento: "pizzaria", hidratado: true })
    render(<PaginaModulo id="receitas" />)
    expect(screen.getByText("Receitas não faz parte de Pizzaria")).toBeInTheDocument()
  })
})

describe("estoque", () => {
  test("abre a tela de Estoque", async () => {
    useSegmentoAtual.setState({ segmento: "pizzaria", hidratado: true })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaModulo id="estoque" />
      </QueryClientProvider>,
    )
    expect(screen.queryByText("Em construção")).not.toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { level: 1, name: "Estoque" }, { timeout: 8000 }),
    ).toBeInTheDocument()
  })
})
