import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { MotionGlobalConfig } from "motion/react"
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing"
import type { ComponentProps, ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useMetas } from "@/lib/admin/metas"
import { resumir } from "@/lib/admin/regras/dashboard/resumo"
import {
  AGORA_DE_TESTE,
  PEDIDOS_DE_TESTE,
  PERIODO_DE_TESTE,
} from "@/lib/admin/regras/pedidos-de-teste"
import { periodoDoAtalho } from "@/lib/admin/regras/periodo"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { FiltroPeriodo } from "./filtro-periodo"
import { AbaResumo } from "./painel-visao-geral"
import { VisaoGeral } from "./visao-geral"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))

const aviso = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))
vi.mock("sonner", () => ({ toast: aviso }))

const impressao = vi.hoisted(() => ({
  opcoes: undefined as
    | {
        documentTitle?: string
        onBeforePrint?: () => Promise<void>
        onAfterPrint?: () => void
        onPrintError?: (local: string, erro: Error) => void
      }
    | undefined,
}))
vi.mock("react-to-print", () => ({
  useReactToPrint: (opcoes: typeof impressao.opcoes) => {
    impressao.opcoes = opcoes
    return async () => {
      await impressao.opcoes?.onBeforePrint?.()
    }
  },
}))

function Provedores({
  children,
  onUrlUpdate,
  endereco,
}: {
  children: ReactNode
  onUrlUpdate?: OnUrlUpdateFunction
  endereco?: string
}) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <NuqsTestingAdapter onUrlUpdate={onUrlUpdate} searchParams={endereco}>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>{children}</TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

const RESUMO = resumir(PEDIDOS_DE_TESTE, PERIODO_DE_TESTE, AGORA_DE_TESTE)
const regiao = (nome: string) => within(screen.getByRole("region", { name: nome }))

function renderizarResumo(mudancas: Partial<ComponentProps<typeof AbaResumo>> = {}) {
  return render(
    <AbaResumo resumo={RESUMO} periodo={PERIODO_DE_TESTE} segmento="pizzaria" {...mudancas} />,
    { wrapper: Provedores },
  )
}

beforeEach(async () => {
  MotionGlobalConfig.skipAnimations = true
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(AGORA_DE_TESTE)
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useMetas.setState(useMetas.getInitialState(), true)
})

afterEach(() => {
  MotionGlobalConfig.skipAnimations = false
  vi.useRealTimers()
})

describe("abas do painel", () => {
  test("mostra o movimento de hoje", () => {
    renderizarResumo()
    const hoje = regiao("Hoje")
    expect(hoje.getByText("Faturamento hoje").closest("[data-indicador]")).toHaveTextContent(
      "R$ 90,00",
    )
    expect(hoje.getByText("Pedidos hoje").closest("[data-indicador]")).toHaveTextContent("2")
    expect(hoje.getByText("Ticket médio hoje").closest("[data-indicador]")).toHaveTextContent(
      "R$ 45,00",
    )
    expect(hoje.getByText("Em andamento").closest("[data-indicador]")).toHaveTextContent("1")
    expect(hoje.getByText("1 aguardando pagamento online")).toBeInTheDocument()
  })

  test("cada número de hoje se compara com o mesmo dia da semana passada", () => {
    renderizarResumo({
      comparacao: {
        dia: new Date(2026, 10, 6),
        variacao: { pedidos: 100, faturamento: 50, ticket: -25 },
      },
    })
    const hoje = regiao("Hoje")
    expect(hoje.getByText("Pedidos hoje").closest("[data-indicador]")).toHaveTextContent(
      "+100% vs sexta passada",
    )
    expect(hoje.getByText("Faturamento hoje").closest("[data-indicador]")).toHaveTextContent(
      "+50% vs sexta passada",
    )
    expect(hoje.getByText("Ticket médio hoje").closest("[data-indicador]")).toHaveTextContent(
      "-25% vs sexta passada",
    )
  })

  test("o selo Ao vivo só vira radar enquanto os pedidos estão sendo conferidos", () => {
    const { rerender } = renderizarResumo()
    expect(screen.queryByRole("status", { name: "Atualizando ao vivo" })).not.toBeInTheDocument()
    rerender(
      <AbaResumo resumo={RESUMO} periodo={PERIODO_DE_TESTE} segmento="pizzaria" sincronizando />,
    )
    expect(regiao("Hoje").getByRole("status", { name: "Atualizando ao vivo" })).toBeInTheDocument()
    expect(regiao("Hoje").getByText("Ao vivo, desde a abertura")).toBeInTheDocument()
  })

  test("a faixa de atenção lista cada alerta com o caminho para resolver", () => {
    renderizarResumo({
      alertas: [
        {
          id: "atrasados",
          texto: "2 pedidos atrasados",
          acao: { rotulo: "Abrir a fila", href: "/admin/fila" },
        },
        {
          id: "estoque-baixo",
          texto: "1 produto com estoque baixo",
          acao: { rotulo: "Ver estoque", href: "/admin/estoque" },
        },
      ],
    })
    const faixa = regiao("Precisa de atenção")
    const itens = faixa.getAllByRole("listitem")
    expect(itens.map((item) => item.textContent)).toEqual([
      "2 pedidos atrasadosAbrir a fila",
      "1 produto com estoque baixoVer estoque",
    ])
    expect(within(itens[0]).getByRole("link", { name: "Abrir a fila" })).toHaveAttribute(
      "href",
      "/admin/fila",
    )
  })

  test("um destaque só entra na linha de Hoje, com o caminho para ver mais, sem bloco próprio", () => {
    renderizarResumo({
      destaques: [
        {
          id: "mesas",
          rotulo: "Mesas ocupadas",
          valor: 2,
          detalhe: "De 3 mesas",
          href: "/admin/mesas",
        },
      ],
    })
    const hoje = regiao("Hoje")
    expect(hoje.getByText("Mesas ocupadas: 2")).toBeInTheDocument()
    expect(hoje.getByRole("link", { name: "De 3 mesas" })).toHaveAttribute("href", "/admin/mesas")
    expect(screen.queryByRole("region", { name: "Agora na loja" })).not.toBeInTheDocument()
  })

  test("dois destaques ou mais mantêm o bloco Agora na loja, cada número com o caminho", () => {
    renderizarResumo({
      segmento: "farmacia",
      destaques: [
        {
          id: "agenda",
          rotulo: "Agenda de hoje",
          valor: 4,
          detalhe: "R$ 200,00",
          href: "/admin/agendamentos",
        },
        {
          id: "mesas",
          rotulo: "Mesas ocupadas",
          valor: 2,
          detalhe: "De 3 mesas",
          href: "/admin/mesas",
        },
      ],
    })
    const mesas = regiao("Agora na loja").getByText("Mesas ocupadas").closest("[data-indicador]")
    expect(mesas).toHaveTextContent("2De 3 mesas")
    expect(within(mesas as HTMLElement).getByRole("link", { name: "De 3 mesas" })).toHaveAttribute(
      "href",
      "/admin/mesas",
    )
  })

  test("o que a faixa de atenção já avisa não se repete em Agora na loja", () => {
    renderizarResumo({
      alertas: [
        {
          id: "receitas",
          texto: "7 receitas esperando conferência",
          acao: { rotulo: "Conferir receitas", href: "/admin/receitas" },
        },
      ],
      destaques: [
        { id: "receitas", rotulo: "Receitas a conferir", valor: 7, href: "/admin/receitas" },
        { id: "lotes", rotulo: "Lotes vencendo", valor: 6, href: "/admin/validade" },
        { id: "mesas", rotulo: "Mesas ocupadas", valor: 2, href: "/admin/mesas" },
      ],
    })
    expect(screen.queryByText("Receitas a conferir")).not.toBeInTheDocument()
    expect(regiao("Agora na loja").getByText("Lotes vencendo")).toBeInTheDocument()
  })

  test("no Resumo, os mais vendidos param nos 5 primeiros", () => {
    const oito = Array.from({ length: 8 }, (_, indice) => ({
      nome: `Produto ${indice + 1}`,
      quantidade: 10 - indice,
      total: 100,
    }))
    renderizarResumo({ resumo: { ...RESUMO, maisVendidos: { periodo: oito, hoje: oito } } })
    const lista = regiao("Mais vendidos").getAllByRole("listitem")
    expect(lista).toHaveLength(5)
    expect(lista.at(-1)).toHaveTextContent("Produto 5")
  })

  test("sem destaques do segmento, o bloco não aparece", () => {
    renderizarResumo({ destaques: [] })
    expect(screen.queryByRole("region", { name: "Agora na loja" })).not.toBeInTheDocument()
  })

  test("sem alertas, a faixa não aparece", () => {
    renderizarResumo({ alertas: [] })
    expect(screen.queryByRole("region", { name: "Precisa de atenção" })).not.toBeInTheDocument()
  })

  test("sem venda no mesmo dia da semana passada, avisa que não há base", () => {
    renderizarResumo({ comparacao: { dia: new Date(2026, 10, 6), variacao: null } })
    expect(
      regiao("Hoje").getByText("Faturamento hoje").closest("[data-indicador]"),
    ).toHaveTextContent("Sem base na sexta passada")
  })

  test("o Hoje avisa que não segue o período e o período mostra as datas do filtro", () => {
    renderizarResumo()
    expect(regiao("Hoje").getByText("Não muda com o período")).toBeInTheDocument()
    expect(regiao("Desempenho do período").getByText("12/11 a 13/11 · 2 dias")).toBeInTheDocument()
  })

  test("com um atalho de período, o desempenho mostra as datas e não o nome do atalho", () => {
    const seteDias = { ...periodoDoAtalho("7d", AGORA_DE_TESTE), atalho: "7d" as const }
    renderizarResumo({ periodo: seteDias })
    expect(regiao("Desempenho do período").getByText("07/11 a 13/11 · 7 dias")).toBeInTheDocument()
  })

  test("os números do período abrem Pedidos já filtrado pelo período", () => {
    renderizarResumo()
    for (const link of screen.getAllByRole("link", { name: /ver os pedidos do período/ })) {
      expect(link).not.toHaveAttribute("aria-label")
    }
    const periodo = regiao("Desempenho do período")
    const pedidos = within(periodo.getByText("Pedidos").closest("[data-indicador]") as HTMLElement)
    expect(
      pedidos.getByRole("link", { name: /^\S.*, ver os pedidos do período$/ }),
    ).toHaveAttribute("href", "/admin/pedidos?de=2026-11-12&ate=2026-11-13")
    const faturamento = within(
      periodo.getByText("Faturamento").closest("[data-indicador]") as HTMLElement,
    )
    expect(
      faturamento.getByRole("link", { name: /^\S.*, ver os pedidos do período$/ }),
    ).toHaveAttribute("href", "/admin/pedidos?de=2026-11-12&ate=2026-11-13")
  })

  test("mostra os indicadores do período, com a variação e o melhor dia", () => {
    renderizarResumo()
    const periodo = regiao("Desempenho do período")
    const faturamento = periodo.getByText("Faturamento").closest("[data-indicador]")
    expect(faturamento).toHaveTextContent("R$ 170,00")
    expect(faturamento).toHaveTextContent("+6,3% sobre os 2 dias anteriores")
    expect(periodo.getByText("Ticket médio").closest("[data-indicador]")).toHaveTextContent(
      "R$ 42,50",
    )
    expect(periodo.getByText("Melhor dia").closest("[data-indicador]")).toHaveTextContent(
      "sexta-feira, 13/11R$ 90,00 em 2 pedidos",
    )
  })

  test("o Resumo mostra mais vendidos e recentes, sem pagamentos nem canais", () => {
    renderizarResumo()
    expect(regiao("Mais vendidos").getAllByRole("listitem")[0]).toHaveTextContent("Coca4 vendidos")
    expect(regiao("Pedidos recentes").getAllByRole("row")[1]).toHaveTextContent("#6")
    expect(screen.queryByRole("region", { name: "Formas de pagamento" })).not.toBeInTheDocument()
    expect(screen.queryByRole("region", { name: "Canais de venda" })).not.toBeInTheDocument()
  })

  test("no salão, os pedidos são atendimentos", () => {
    renderizarResumo({ segmento: "salao" })
    expect(regiao("Hoje").getByText("Atendimentos hoje")).toBeInTheDocument()
  })
})

describe("FiltroPeriodo", () => {
  test("um atalho troca o período no endereço", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    render(
      <Provedores onUrlUpdate={aoMudar}>
        <FiltroPeriodo />
      </Provedores>,
    )
    expect(screen.getByRole("radio", { name: "7 dias" })).toBeChecked()

    await usuario.click(screen.getByRole("radio", { name: "Hoje" }))

    const ultima = aoMudar.mock.lastCall?.[0]
    expect(ultima?.searchParams.get("de")).toBe("2026-11-13")
    expect(ultima?.searchParams.get("ate")).toBe("2026-11-13")
  })
})

describe("FiltroPeriodo em folha, no celular", () => {
  test("um botão com o período abre a folha com os atalhos e o calendário", async () => {
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    render(
      <Provedores onUrlUpdate={aoMudar}>
        <FiltroPeriodo emFolha />
      </Provedores>,
    )
    expect(screen.queryByRole("radio", { name: "7 dias" })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Últimos 7 dias/ }))

    expect(await screen.findByRole("radio", { name: "7 dias" })).toBeChecked()
    expect(screen.getByRole("grid")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("radio", { name: "Ontem" }))

    await waitFor(() =>
      expect(aoMudar.mock.lastCall?.[0].searchParams.get("de")).toBe("2026-11-12"),
    )
    await waitFor(() =>
      expect(screen.getByRole("dialog", { hidden: true })).toHaveAttribute("data-state", "closed"),
    )
  })
})

describe("VisaoGeral", () => {
  test("mostra o esqueleto e depois os números da loja", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })
    expect(screen.getByRole("status", { name: "Carregando a visão geral" })).toBeInTheDocument()
    expect(
      await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("status", { name: "Carregando a visão geral" }),
    ).not.toBeInTheDocument()
  })

  test("se a carga dos pedidos falha, mostra o erro no lugar do esqueleto, e Tentar de novo traz os números", async () => {
    const usuario = userEvent.setup()
    vi.spyOn(servidorDo("pizzaria").pedidos, "listar").mockRejectedValueOnce(new Error("sem rede"))
    render(<VisaoGeral />, { wrapper: Provedores })

    const alerta = await screen.findByRole("alert", {}, { timeout: 8000 })
    expect(alerta).toHaveTextContent("Não deu para carregar a visão geral")
    expect(
      screen.queryByRole("status", { name: "Carregando a visão geral" }),
    ).not.toBeInTheDocument()

    await usuario.click(within(alerta).getByRole("button", { name: "Tentar de novo" }))
    expect(
      await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 }),
    ).toBeInTheDocument()
  })

  test("no Resumo, hoje vem comparado com a sexta passada, mesmo no período de hoje", async () => {
    render(
      <Provedores endereco="?de=2026-11-13&ate=2026-11-13">
        <VisaoGeral />
      </Provedores>,
    )
    const hoje = within(await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 }))
    expect(hoje.getByText("Faturamento hoje").closest("[data-indicador]")).toHaveTextContent(
      /sexta passada/,
    )
  })

  test("no Resumo, a faixa de atenção avisa do estoque da loja", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })
    const faixa = within(
      await screen.findByRole("region", { name: "Precisa de atenção" }, { timeout: 8000 }),
    )
    expect(faixa.getAllByRole("link", { name: "Ver estoque" }).length).toBeGreaterThan(0)
  })

  test("no Resumo, a meta do segmento aparece calculada com os pedidos do mês", async () => {
    useMetas.getState().definir("pizzaria", { faturamento: 60_000, pedidos: null })
    render(<VisaoGeral />, { wrapper: Provedores })

    const meta = within(
      await screen.findByRole("region", { name: "Meta do mês" }, { timeout: 8000 }),
    )
    expect(meta.getByText("Vendido no mês").closest("[data-indicador]")).toHaveTextContent(
      "de R$ 60.000,00",
    )
  })

  test("no Resumo da pizzaria, as mesas ocupadas entram na linha de Hoje", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })
    const hoje = within(await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 }))
    expect(await hoje.findByText(/^Mesas ocupadas: \d+$/)).toBeInTheDocument()
  })

  test("o selo Ao vivo diz há quanto tempo os pedidos foram conferidos", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })
    const hoje = within(await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 }))

    expect(await hoje.findByText(/^Atualizado (agora|há \d+ s)$/)).toBeInTheDocument()
  })

  test("o Resumo se atualiza sozinho a cada 30 segundos", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })
    vi.setSystemTime(AGORA_DE_TESTE)
    render(<VisaoGeral />, { wrapper: Provedores })
    await screen.findByRole("region", { name: "Pedidos recentes" }, { timeout: 8000 })

    const novo = await servidorDo("pizzaria").pedidos.simular()
    const primeiraLinha = () => regiao("Pedidos recentes").getAllByRole("row")[1]
    expect(primeiraLinha()).not.toHaveTextContent(`#${novo.numero}`)

    await vi.advanceTimersByTimeAsync(30_000)

    await waitFor(() => expect(primeiraLinha()).toHaveTextContent(`#${novo.numero}`))
  })

  test("a aba vem do endereço, e trocar de aba muda o endereço", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    render(
      <Provedores endereco="?aba=financeiro" onUrlUpdate={aoMudar}>
        <VisaoGeral />
      </Provedores>,
    )

    const abas = screen.getByRole("tablist", { name: "Abas da visão geral" })
    expect(
      within(abas)
        .getAllByRole("tab")
        .map((aba) => aba.textContent),
    ).toEqual(["Resumo", "Vendas", "Produtos", "Clientes", "Operação", "Entrega", "Financeiro"])
    expect(within(abas).getByRole("tab", { name: "Financeiro" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    expect(
      await screen.findByRole("region", { name: "Formas de pagamento" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("region", { name: "Hoje" })).not.toBeInTheDocument()

    await usuario.click(within(abas).getByRole("tab", { name: "Vendas" }))

    expect(aoMudar.mock.lastCall?.[0].searchParams.get("aba")).toBe("vendas")
    expect(await screen.findByRole("region", { name: "Canais de venda" })).toBeInTheDocument()
  })

  test("a aba Clientes usa os últimos 90 dias: o filtro de período dá lugar ao aviso", async () => {
    render(
      <Provedores endereco="?aba=clientes">
        <VisaoGeral />
      </Provedores>,
    )
    expect(
      await screen.findByRole("region", { name: "Melhores clientes" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole("region", { name: "Melhores clientes" })).getAllByRole("listitem")
        .length,
    ).toBeGreaterThan(0)
    expect(screen.queryByRole("group", { name: "Período" })).not.toBeInTheDocument()
    expect(screen.queryByRole("radiogroup", { name: "Período" })).not.toBeInTheDocument()
    expect(screen.getAllByText("Últimos 90 dias, até hoje").length).toBeGreaterThan(0)
  })

  test("a aba Operação mostra os tempos da loja a partir do histórico dos pedidos", async () => {
    render(
      <Provedores endereco="?aba=operacao">
        <VisaoGeral />
      </Provedores>,
    )
    expect(
      await screen.findByRole("table", { name: "Tempo por etapa" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Cancelamentos por motivo" })).toBeInTheDocument()
  })

  test("a aba Produtos mostra os produtos da loja: ranking e o cardápio parado", async () => {
    render(
      <Provedores endereco="?aba=produtos">
        <VisaoGeral />
      </Provedores>,
    )
    expect(
      await screen.findByRole("region", { name: "Mais vendidos" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole("region", { name: "Por categoria" })).getAllByRole("listitem").length,
    ).toBeGreaterThan(0)
    expect(screen.getByRole("region", { name: "Sem venda no período" })).toBeInTheDocument()
  })

  test("a aba Entrega mostra os motoboys da loja pelo nome e os bairros", async () => {
    render(
      <Provedores endereco="?aba=entrega">
        <VisaoGeral />
      </Provedores>,
    )
    expect(
      await screen.findByRole("table", { name: "Por bairro" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    const motoboys = await servidorDo("pizzaria").motoboys.listar()
    await waitFor(() =>
      expect(
        within(screen.getByRole("region", { name: "Por motoboy" })).getAllByRole("link")[0],
      ).toHaveTextContent(new RegExp(motoboys.map((motoboy) => motoboy.nome).join("|"))),
    )
  })

  test.each([
    ["salao", "agenda", "Agenda do período"],
    ["farmacia", "farmacia", "Validade dos lotes"],
    ["acougue", "pesagem", "Balança do período"],
  ] as const)(
    "no segmento %s, a aba %s abre com os números dela",
    async (segmento, aba, titulo) => {
      useSegmentoAtual.setState({ segmento })
      render(
        <Provedores endereco={`?aba=${aba}`}>
          <VisaoGeral />
        </Provedores>,
      )
      expect(
        await screen.findByRole("region", { name: titulo }, { timeout: 8000 }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole("tab", {
          name: { agenda: "Agenda", farmacia: "Farmácia", pesagem: "Pesagem" }[aba],
        }),
      ).toHaveAttribute("aria-selected", "true")
    },
  )
})

describe("VisaoGeral: atalhos do teclado", () => {
  test("a tecla 2 abre a segunda aba, e as teclas Home e End ficam descritas para quem não vê", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    render(
      <Provedores onUrlUpdate={aoMudar}>
        <VisaoGeral />
      </Provedores>,
    )
    await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 })
    expect(screen.getByRole("tab", { name: "Vendas" })).toHaveAttribute("aria-keyshortcuts", "2")
    expect(
      screen.getByRole("tablist", { name: "Abas da visão geral" }),
    ).toHaveAccessibleDescription(/Home e End/)

    await usuario.keyboard("2")

    await waitFor(() => expect(aoMudar.mock.lastCall?.[0].searchParams.get("aba")).toBe("vendas"))
  })

  test("digitar um número num campo de texto não troca de aba", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    render(
      <Provedores onUrlUpdate={aoMudar}>
        <VisaoGeral />
        <input aria-label="Busca" />
      </Provedores>,
    )
    await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 })

    await usuario.click(screen.getByRole("textbox", { name: "Busca" }))
    await usuario.keyboard("3")

    expect(aoMudar).not.toHaveBeenCalled()
  })
})

describe("VisaoGeral: cabeçalho no celular", () => {
  test("Abrir a fila é o único botão; Imprimir e Pedidos vão para o menu Mais ações", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })
    await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 })

    expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument()
    const imprimir = screen.getByRole("button", { name: "Imprimir" })
    expect(imprimir.parentElement).toHaveClass("max-md:hidden")
    expect(screen.getAllByRole("link", { name: "Pedidos" })[0]).toHaveClass("max-md:hidden")
    expect(screen.getAllByRole("link", { name: "Abrir a fila" })[0]).not.toHaveClass(
      "max-md:hidden",
    )
  })
})

describe("VisaoGeral: imprimir", () => {
  test("imprime a aba aberta com a loja, o período e a hora, e com as tabelas abertas", async () => {
    const usuario = userEvent.setup()
    render(
      <Provedores endereco="?aba=vendas">
        <VisaoGeral />
      </Provedores>,
    )
    expect(
      await screen.findByRole("region", { name: "Canais de venda" }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("table", { name: "Dia a dia do período" })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Imprimir" }))

    expect(impressao.opcoes?.documentTitle).toBe("Casa da Pizza · Vendas · 07/11 a 13/11")
    expect(await screen.findByRole("table", { name: "Dia a dia do período" })).toBeInTheDocument()
    const cabecalho = screen.getByTestId("cabecalho-da-impressao")
    expect(cabecalho).toHaveTextContent("Casa da Pizza · Vendas")
    expect(cabecalho).toHaveTextContent("Período: 07/11/2026 a 13/11/2026")
    expect(cabecalho).toHaveTextContent("Impresso em 13/11/2026 às 20:30")
  })

  test("enquanto a folha é preparada, o botão mostra o papel saindo e não aceita outro clique", async () => {
    const usuario = userEvent.setup()
    render(
      <Provedores endereco="?aba=vendas">
        <VisaoGeral />
      </Provedores>,
    )
    await screen.findByRole("region", { name: "Canais de venda" }, { timeout: 8000 })
    const botao = screen.getByRole("button", { name: "Imprimir" })
    expect(within(botao).queryByTestId("carregador-papel")).not.toBeInTheDocument()

    await usuario.click(botao)

    expect(within(botao).getByTestId("carregador-papel")).toBeInTheDocument()
    expect(botao).toHaveAttribute("aria-busy", "true")
    expect(botao).toBeDisabled()

    act(() => impressao.opcoes?.onAfterPrint?.())

    await waitFor(() =>
      expect(within(botao).queryByTestId("carregador-papel")).not.toBeInTheDocument(),
    )
    expect(botao).toBeEnabled()
  })
})

describe("VisaoGeral: impressão com problema", () => {
  test("se a folha não sai, o botão volta ao normal e um aviso explica", async () => {
    const usuario = userEvent.setup()
    aviso.error.mockClear()
    render(
      <Provedores endereco="?aba=vendas">
        <VisaoGeral />
      </Provedores>,
    )
    await screen.findByRole("region", { name: "Canais de venda" }, { timeout: 8000 })
    const botao = screen.getByRole("button", { name: "Imprimir" })
    await usuario.click(botao)
    expect(botao).toBeDisabled()

    act(() => impressao.opcoes?.onPrintError?.("print", new Error("falhou")))

    await waitFor(() => expect(botao).toBeEnabled())
    expect(aviso.error).toHaveBeenCalledWith("Não deu para montar a folha. Tente imprimir de novo.")
  })
})

describe("VisaoGeral: toque no celular", () => {
  test("abas, atalhos de período e ações do cabeçalho têm 44 px de altura no celular", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })
    await screen.findByRole("region", { name: "Hoje" }, { timeout: 8000 })
    for (const aba of screen.getAllByRole("tab", { name: /^(Resumo|Vendas|Financeiro)$/ })) {
      expect(aba).toHaveClass("max-md:min-h-11")
    }
    expect(screen.getByRole("button", { name: /Últimos 7 dias/ })).toHaveClass("max-md:min-h-11")
    expect(screen.getByRole("button", { name: "Mais ações" })).toHaveClass("min-h-11")
    expect(screen.getAllByRole("link", { name: "Abrir a fila" })[0]).toHaveClass("max-md:min-h-11")
  })

  test("o gráfico e os mais vendidos têm as trocas com 44 px no celular", async () => {
    renderizarResumo()
    const medida = screen.getByRole("radiogroup", { name: "O que mostrar no gráfico" })
    for (const opcao of within(medida).getAllByRole("radio")) {
      expect(opcao).toHaveClass("max-md:min-h-11")
    }
    expect(screen.getByRole("tab", { name: "No período" })).toHaveClass("max-md:min-h-11")
    expect(screen.getByRole("tab", { name: "Hoje" })).toHaveClass("max-md:min-h-11")
    expect(screen.getByRole("link", { name: "Ver todos" })).toHaveClass("alvo-toque")
  })
})

describe("VisaoGeral: filiais", () => {
  const LINHAS_POR_FILIAL = [
    {
      filialId: "centro",
      nome: "Centro",
      pedidos: 3,
      faturamento: 300,
      ticket: 100,
      percentual: 75,
    },
    {
      filialId: "zona-sul",
      nome: "Zona Sul",
      pedidos: 1,
      faturamento: 100,
      ticket: 100,
      percentual: 25,
    },
  ]

  beforeEach(() => {
    useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  })

  test("o Resumo mostra Por filial quando recebe as linhas, e nada quando não recebe", () => {
    const { unmount } = renderizarResumo({ porFilial: LINHAS_POR_FILIAL })
    expect(screen.getByRole("region", { name: "Por filial" })).toBeInTheDocument()
    unmount()

    renderizarResumo()
    expect(screen.queryByRole("region", { name: "Por filial" })).not.toBeInTheDocument()
  })

  test("consolidado, o Resumo traz uma linha por filial da loja", async () => {
    render(<VisaoGeral />, { wrapper: Provedores })

    const bloco = within(
      await screen.findByRole("region", { name: "Por filial" }, { timeout: 20_000 }),
    )
    const tabela = within(bloco.getByRole("table", { name: "Por filial" }))
    for (const nome of ["Centro", "Zona Sul", "Burger House"]) {
      expect(tabela.getByRole("cell", { name: nome })).toBeInTheDocument()
    }
  }, 30_000)

  test("com uma filial escolhida, o Por filial some", async () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    render(<VisaoGeral />, { wrapper: Provedores })

    await screen.findByRole("region", { name: "Hoje" }, { timeout: 20_000 })
    expect(screen.queryByRole("region", { name: "Por filial" })).not.toBeInTheDocument()
  }, 30_000)

  test("consolidado, a meta é a soma das metas das filiais e fica só para leitura", async () => {
    useMetas.getState().definir("pizzaria", { faturamento: 60_000, pedidos: null })
    useMetas.getState().definir("pizzaria-zona-sul", { faturamento: 20_000, pedidos: null })
    render(<VisaoGeral />, { wrapper: Provedores })

    const meta = within(
      await screen.findByRole("region", { name: "Meta do mês" }, { timeout: 20_000 }),
    )
    expect(meta.getByText("Vendido no mês").closest("[data-indicador]")).toHaveTextContent(
      "de R$ 80.000,00",
    )
    expect(meta.getByText("Soma das metas de cada filial")).toBeInTheDocument()
    expect(meta.queryByRole("button", { name: "Mudar meta" })).not.toBeInTheDocument()
  }, 30_000)

  test("com uma filial escolhida, a meta é a dela e dá para mudar", async () => {
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })
    useMetas.getState().definir("pizzaria-zona-sul", { faturamento: 20_000, pedidos: null })
    render(<VisaoGeral />, { wrapper: Provedores })

    const meta = within(
      await screen.findByRole("region", { name: "Meta do mês" }, { timeout: 20_000 }),
    )
    expect(meta.getByText("Vendido no mês").closest("[data-indicador]")).toHaveTextContent(
      "de R$ 20.000,00",
    )
    expect(meta.getByRole("button", { name: "Mudar meta" })).toBeInTheDocument()
  }, 30_000)
})

describe("VisaoGeral: permissões das abas", () => {
  function verComoAnalista() {
    const equipe = useEquipe.getState()
    const analista = {
      id: "analista",
      nome: "Analista",
      descricao: "",
      protegido: false,
      permissoes: {
        "visao-geral": ["ver" as const],
        "aba:resumo": ["ver" as const],
        "aba:vendas": ["ver" as const],
      },
    }
    const gerente = equipe.funcionarios.find((funcionario) => funcionario.id === "pizzaria-gerente")
    if (!gerente) throw new Error("A demonstração precisa ter o gerente da pizzaria")
    useEquipe.setState({
      roles: [...equipe.roles, analista],
      funcionarios: equipe.funcionarios.map((funcionario) =>
        funcionario.id === gerente.id ? { ...gerente, rolesIds: ["analista"] } : funcionario,
      ),
    })
    useUsuarioAtual.setState({ funcionarioId: gerente.id })
  }

  test("só aparecem as abas que o usuário pode ver", async () => {
    verComoAnalista()
    useFilialAtual.setState({ escolha: "pizzaria-centro" })
    render(<VisaoGeral />, { wrapper: Provedores })

    const abas = await screen.findByRole("tablist", {}, { timeout: 20_000 })

    expect(
      within(abas)
        .getAllByRole("tab")
        .map((aba) => aba.textContent),
    ).toEqual(["Resumo", "Vendas"])
  }, 30_000)

  test("a aba da URL que o usuário não pode ver abre a primeira permitida", async () => {
    verComoAnalista()
    useFilialAtual.setState({ escolha: "pizzaria-centro" })
    render(
      <Provedores endereco="?aba=financeiro">
        <VisaoGeral />
      </Provedores>,
    )

    const abas = await screen.findByRole("tablist", {}, { timeout: 20_000 })

    expect(within(abas).getByRole("tab", { name: "Resumo" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  }, 30_000)
})
