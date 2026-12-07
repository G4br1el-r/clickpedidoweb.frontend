import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { clear } from "idb-keyval"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { MenuModulos } from "./menu-modulos"

const caminho = vi.hoisted(() => ({ atual: "/admin" }))
vi.mock("next/navigation", () => ({ usePathname: () => caminho.atual }))

function renderizar() {
  return render(
    // No app, o TooltipProvider e o React Query vêm dos provedores da raiz.
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <SidebarProvider>
          <MenuModulos />
        </SidebarProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

beforeEach(async () => {
  caminho.atual = "/admin"
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})
describe("MenuModulos com permissões", () => {
  beforeEach(() => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  })

  test("o Caixa vê só PDV e Pedidos, e os grupos sem telas somem", () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-caixa" })
    renderizar()

    expect(screen.getByRole("link", { name: "PDV" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Pedidos" })).toBeInTheDocument()
    for (const fora of [
      "Cardápio",
      "Estoque",
      "Motoboys",
      "Filiais",
      "Equipe e acessos",
      "Visão geral",
    ]) {
      expect(screen.queryByRole("link", { name: fora })).not.toBeInTheDocument()
    }
    expect(screen.queryByText("Entrega")).not.toBeInTheDocument()
    expect(screen.queryByText("Loja")).not.toBeInTheDocument()
  })

  test("o Gerente vê tudo, menos a Equipe", () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-gerente" })
    renderizar()

    expect(screen.getByRole("link", { name: "Cardápio" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Filiais" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Equipe e acessos" })).not.toBeInTheDocument()
  })

  test("o Dono vê a Equipe", () => {
    renderizar()

    expect(screen.getByRole("link", { name: "Equipe e acessos" })).toHaveAttribute(
      "href",
      "/admin/equipe",
    )
  })

  test("somar roles soma as telas do menu", () => {
    useUsuarioAtual.setState({ funcionarioId: "pizzaria-entregador" })
    renderizar()

    for (const dentro of ["PDV", "Pedidos", "Motoboys", "Bairros e taxas"]) {
      expect(screen.getByRole("link", { name: dentro })).toBeInTheDocument()
    }
  })
})

describe("MenuModulos com filiais", () => {
  test("todo segmento tem o link para Filiais", () => {
    renderizar()
    expect(screen.getByRole("link", { name: "Filiais" })).toHaveAttribute("href", "/admin/filiais")
  })

  test("com todas as filiais, o menu junta os módulos de cada uma", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    renderizar()
    expect(screen.getByRole("link", { name: "Mesas" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "PDV" })).toBeInTheDocument()
  })

  test("na filial lanchonete, some o PDV que a pizzaria tem", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useFilialAtual.setState({ escolha: "pizzaria-burger-house" })
    renderizar()
    expect(screen.queryByRole("link", { name: "PDV" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Mesas" })).toBeInTheDocument()
  })
})

describe("MenuModulos", () => {
  test("no salão aparece Agendamentos e somem mesas, garçom, cozinha e entrega", () => {
    useSegmentoAtual.setState({ segmento: "salao" })
    renderizar()

    expect(screen.getByRole("link", { name: "Agendamentos" })).toHaveAttribute(
      "href",
      "/admin/agendamentos",
    )
    for (const fora of ["Mesas", "Garçom", "Cozinha", "Motoboys", "Bairros e taxas"]) {
      expect(screen.queryByRole("link", { name: fora })).not.toBeInTheDocument()
    }
    expect(screen.queryByText("Entrega")).not.toBeInTheDocument()
  })

  test("na adega aparecem mesas e entrega, e não Agendamentos", () => {
    useSegmentoAtual.setState({ segmento: "adega" })
    renderizar()

    expect(screen.getByRole("link", { name: "Mesas" })).toHaveAttribute("href", "/admin/mesas")
    expect(screen.getByRole("link", { name: "Motoboys" })).toBeInTheDocument()
    expect(screen.getByText("Entrega")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Agendamentos" })).not.toBeInTheDocument()
  })

  test("marca a página em que você está", () => {
    caminho.atual = "/admin/fila"
    renderizar()

    expect(screen.getByRole("link", { name: "Fila de pedidos" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(screen.getByRole("link", { name: "Visão geral" })).not.toHaveAttribute("aria-current")
  })

  test("o traço da Etiqueta marca só o item da página em que você está", () => {
    caminho.atual = "/admin/pedidos"
    const { container } = renderizar()

    const tracos = container.querySelectorAll("[data-traco-menu]")
    expect(tracos).toHaveLength(1)
    expect(screen.getByRole("link", { name: "Pedidos" })).toContainElement(tracos[0] as HTMLElement)
    expect(tracos[0]).toHaveAttribute("aria-hidden", "true")
  })
})

describe("aviso do estoque no menu", () => {
  test("sem nada para repor, o Estoque fica sem número", async () => {
    useSegmentoAtual.setState({ segmento: "salao" })
    // O salão não controla estoque na demonstração.
    await servidorDo("salao").produtos.listar()
    renderizar()
    expect(screen.getByRole("link", { name: "Estoque" })).toBeInTheDocument()
    expect(screen.queryByText("para repor", { exact: false })).not.toBeInTheDocument()
  })

  test("conta os produtos no mínimo, zerados ou negativos", async () => {
    useSegmentoAtual.setState({ segmento: "salao" })
    const [produto] = await servidorDo("salao").produtos.listar()
    await servidorDo("salao").estoque.configurar(produto.id, {
      controlar: true,
      minimo: 2,
      esgotarAoZerar: false,
    })
    renderizar()
    expect(await screen.findByText("1 produto para repor")).toBeInTheDocument()
  })
})

describe("MenuModulos: atalhos, item ativo e abas só por filial", () => {
  test("cada módulo com atalho mostra a dica g + letra, fora do nome do link", () => {
    caminho.atual = "/admin/fila"
    renderizar()

    const link = screen.getByRole("link", { name: "Fila de pedidos" })
    expect(link.querySelector("[data-atalho]")).toHaveTextContent("g f")
    expect(link.querySelector("[data-atalho]")).toHaveAttribute("aria-hidden", "true")
  })

  test("o item ativo é trazido à vista pelo menor deslocamento", () => {
    const rolar = vi.spyOn(Element.prototype, "scrollIntoView")
    caminho.atual = "/admin/fila"
    renderizar()

    expect(rolar).toHaveBeenCalledWith({ block: "nearest" })
  })

  test("no consolidado, diz que a Agenda só aparece ao escolher uma filial", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useSegmentoAtual.setState({ segmento: "salao" })
    renderizar()

    expect(screen.getByText("Agenda só aparece ao escolher uma filial")).toBeInTheDocument()
  })

  test("com uma filial escolhida, o aviso some", () => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
    useSegmentoAtual.setState({ segmento: "salao" })
    useFilialAtual.setState({ escolha: "salao-centro" })
    renderizar()

    expect(screen.queryByText(/só aparece ao escolher uma filial/)).not.toBeInTheDocument()
  })
})
