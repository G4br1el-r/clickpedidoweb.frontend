import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter, type OnUrlUpdateFunction } from "nuqs/adapters/testing"
import type { ReactNode } from "react"
import { describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { Pedido } from "@/lib/admin/dados/tipos"
import {
  PEDIDOS_DE_TESTE,
  PERIODO_DE_TESTE,
  pedidoDeTeste,
} from "@/lib/admin/regras/pedidos-de-teste"
import { capturarCsv } from "../visao-geral/csv-de-teste"
import { ProvedorDaAba } from "../visao-geral/exportar"
import { ListaPedidos } from "./lista-pedidos"

function Provedores({
  children,
  aoMudarUrl,
  endereco,
}: {
  children: ReactNode
  aoMudarUrl?: OnUrlUpdateFunction
  endereco?: string
}) {
  return (
    <NuqsTestingAdapter hasMemory onUrlUpdate={aoMudarUrl} searchParams={endereco}>
      <TooltipProvider>{children}</TooltipProvider>
    </NuqsTestingAdapter>
  )
}

function renderizar(pedidos: Pedido[], aoMudarUrl?: OnUrlUpdateFunction, endereco?: string) {
  return render(
    <Provedores aoMudarUrl={aoMudarUrl} endereco={endereco}>
      <ListaPedidos pedidos={pedidos} />
    </Provedores>,
  )
}

/** Números de pedido na ordem das linhas da tabela. */
const numeros = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((linha) => within(linha).getAllByRole("cell")[0].textContent)

describe("ListaPedidos", () => {
  test("sem nenhum pedido no período, não culpa os filtros", () => {
    renderizar([])

    expect(screen.getByText("Nenhum pedido neste período")).toBeInTheDocument()
    expect(screen.queryByText("Nenhum pedido com esses filtros")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument()
  })

  test("o vazio dos filtros diz quantos pedidos o período tem e qual filtro tirar", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE, undefined, "?status=cancelado&canal=mesa")

    expect(screen.getByText("Nenhum pedido com esses filtros")).toBeInTheDocument()
    expect(screen.getByText("Sem filtro nenhum, o período tem 8 pedidos.")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Tirar Canal: volta 1 pedido" }))

    expect(numeros()).toEqual(["#3"])
  })

  test("a busca também aparece como o filtro a tirar", () => {
    renderizar(PEDIDOS_DE_TESTE, undefined, "?busca=nada+assim&status=concluido")
    expect(
      screen.getByRole("button", { name: "Tirar a busca: voltam 5 pedidos" }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Tirar Status/ })).not.toBeInTheDocument()
  })

  test("os pedidos abertos mostram há quanto tempo estão na etapa, e o atrasado se destaca", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 10, 13, 20, 45))
    try {
      renderizar(PEDIDOS_DE_TESTE)
      const linhaDo = (numero: number) =>
        within(
          screen
            .getByRole("button", { name: `Abrir o pedido #${numero}` })
            .closest("tr") as HTMLElement,
        )

      expect(await linhaDo(5).findAllByText("Atrasado · há 45 min")).toHaveLength(2)
      expect(linhaDo(6).getAllByText("há 17 min")).toHaveLength(2)
      expect(linhaDo(4).queryByText(/^há /)).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  test("mostra os pedidos do mais novo para o mais antigo, com o total da lista", () => {
    renderizar(PEDIDOS_DE_TESTE)
    expect(numeros()).toEqual(["#6", "#5", "#4", "#3", "#2", "#1", "#7", "#8"])
    expect(screen.getByText("8 pedidos · R$ 330,00 em vendas válidas")).toBeInTheDocument()
  })

  test("a busca reduz a lista", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar pedido" }), "guarana")
    expect(numeros()).toEqual(["#5"])
    expect(screen.getByText("1 pedido · R$ 20,00 em vendas válidas")).toBeInTheDocument()
  })

  test("os filtros moram na folha: fora dela só ficam a busca e o botão Filtros", () => {
    renderizar(PEDIDOS_DE_TESTE)

    expect(screen.getByRole("searchbox", { name: "Buscar pedido" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^status/i })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^canal/i })).not.toBeInTheDocument()
  })

  test("o filtro de status, na folha, mostra a contagem e reduz a lista", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)
    await usuario.click(screen.getByRole("button", { name: "Filtros" }))

    await usuario.click(screen.getByRole("checkbox", { name: "Cancelado, 1" }))
    await usuario.click(screen.getByRole("button", { name: "Ver 1 pedido" }))

    expect(numeros()).toEqual(["#3"])
    expect(screen.getByRole("button", { name: "Tirar o filtro Status: Cancelado" })).toBeVisible()
  })

  test("as contagens de cada filtro respeitam os outros filtros escolhidos", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE, undefined, "?canal=entrega")
    await usuario.click(screen.getByRole("button", { name: "Filtros, 1 ativo" }))

    const status = screen.getByRole("group", { name: "Status" })
    expect(within(status).getByRole("checkbox", { name: /^Conclu.*, 1$/ })).toBeInTheDocument()
    const canal = screen.getByRole("group", { name: "Canal" })
    expect(
      within(canal).getByRole("checkbox", { name: "Retirada no balcão, 3" }),
    ).toBeInTheDocument()
  })

  test("a visão pronta Cancelados aplica o filtro de status", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)
    await usuario.click(screen.getByRole("button", { name: "Filtros" }))

    await usuario.click(screen.getByRole("button", { name: "Cancelados" }))
    await usuario.click(screen.getByRole("button", { name: "Ver 1 pedido" }))

    expect(numeros()).toEqual(["#3"])
  })

  test("ordena pelo total, do maior para o menor", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)
    await usuario.click(screen.getByRole("button", { name: "Ordenar por total" }))
    expect(numeros().slice(0, 3)).toEqual(["#7", "#4", "#8"])
  })

  test("pagina de 20 em 20", async () => {
    const usuario = userEvent.setup()
    const muitos = Array.from({ length: 25 }, (_, indice) => ({
      ...PEDIDOS_DE_TESTE[2],
      id: indice + 1,
      numero: indice + 1,
      criadoEm: new Date(2026, 10, 1, 10, indice).toISOString(),
    }))
    renderizar(muitos)
    expect(numeros()).toHaveLength(20)
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Próxima página" }))
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument()
    expect(numeros()).toEqual(["#5", "#4", "#3", "#2", "#1"])
  })

  test("abrir um pedido guarda o número no endereço", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    renderizar(PEDIDOS_DE_TESTE, aoMudar)
    await usuario.click(screen.getByRole("button", { name: "Abrir o pedido #4" }))
    expect(aoMudar.mock.lastCall?.[0].searchParams.get("pedido")).toBe("4")
  })

  test("sem resultado, mostra um aviso e o botão de limpar", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar pedido" }), "pizza de abacaxi")
    expect(screen.getByText("Nenhum pedido com esses filtros")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Limpar filtros" }))
    expect(numeros()).toHaveLength(8)
  })

  test("a origem vem do endereço, aparece como etiqueta e sai ao tocar nela", async () => {
    const usuario = userEvent.setup()
    const doPdv = { ...PEDIDOS_DE_TESTE[0], id: 50, numero: 50, origem: "pdv" as const }
    renderizar([...PEDIDOS_DE_TESTE, doPdv], undefined, "?origem=pdv")
    expect(numeros()).toEqual(["#50"])
    await usuario.click(
      screen.getByRole("button", { name: "Tirar o filtro Origem: PDV do balcão" }),
    )
    expect(numeros()).toHaveLength(9)
  })

  test("o cliente e o motivo vêm do endereço, como etiquetas que tiram o filtro", async () => {
    const usuario = userEvent.setup()
    const daAna = {
      ...PEDIDOS_DE_TESTE[0],
      id: 60,
      numero: 60,
      cliente: { nome: "Ana", telefone: "12991234567" },
    }
    const { unmount } = renderizar([...PEDIDOS_DE_TESTE, daAna], undefined, "?cliente=12991234567")
    expect(numeros()).toEqual(["#60"])
    await usuario.click(
      screen.getByRole("button", { name: "Tirar o filtro Cliente: (12) 99123-4567" }),
    )
    expect(numeros()).toHaveLength(9)
    unmount()

    // O pedido 3 foi cancelado sem motivo.
    renderizar(PEDIDOS_DE_TESTE, undefined, "?motivo=nao-informado")
    expect(numeros()).toEqual(["#3"])
    expect(
      screen.getByRole("button", { name: "Tirar o filtro Motivo: Não informado" }),
    ).toBeInTheDocument()
  })

  test("o bairro e o motoboy vêm do endereço, com o nome do motoboy na etiqueta", async () => {
    const usuario = userEvent.setup()
    const doLeo: Pedido = {
      ...PEDIDOS_DE_TESTE[2],
      id: 90,
      numero: 90,
      motoboyId: "leo",
      endereco: {
        cep: "12000000",
        logradouro: "Rua A",
        numero: "1",
        bairro: "Centro",
        cidade: "Taubaté",
      },
    }
    const { unmount } = render(
      <Provedores endereco="?bairro=Centro">
        <ListaPedidos pedidos={[...PEDIDOS_DE_TESTE, doLeo]} />
      </Provedores>,
    )
    expect(numeros()).toEqual(["#90"])
    await usuario.click(screen.getByRole("button", { name: "Tirar o filtro Bairro: Centro" }))
    expect(numeros()).toHaveLength(9)
    unmount()

    render(
      <Provedores endereco="?motoboy=leo">
        <ListaPedidos
          pedidos={[...PEDIDOS_DE_TESTE, doLeo]}
          motoboys={[{ id: "leo", nome: "Léo", telefone: "12999990000", ativo: true }]}
        />
      </Provedores>,
    )
    expect(numeros()).toEqual(["#90"])
    expect(screen.getByRole("button", { name: "Tirar o filtro Motoboy: Léo" })).toBeInTheDocument()
  })

  test("o filtro de entregas sem motoboy aparece como Motoboy: Sem motoboy", () => {
    renderizar(PEDIDOS_DE_TESTE, undefined, "?motoboy=sem-motoboy")
    // As entregas 1, 3, 5 e 6, da mais nova para a mais antiga.
    expect(numeros()).toEqual(["#6", "#5", "#3", "#1"])
    expect(
      screen.getByRole("button", { name: "Tirar o filtro Motoboy: Sem motoboy" }),
    ).toBeInTheDocument()
  })
})

describe("ListaPedidos em lote", () => {
  function renderizarEmLote(aoAvancarLote: (pedidos: Pedido[]) => void) {
    return render(
      <Provedores>
        <ListaPedidos pedidos={PEDIDOS_DE_TESTE} aoAvancarLote={aoAvancarLote} />
      </Provedores>,
    )
  }

  test("sem a ação de lote, a lista não mostra caixas de seleção", () => {
    renderizar(PEDIDOS_DE_TESTE)
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  })

  test("marcar um pedido abre a barra de lote com a contagem", async () => {
    const usuario = userEvent.setup()
    renderizarEmLote(vi.fn())
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
    expect(screen.getByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      "1 pedido selecionado",
    )
  })

  test("avançar o lote manda só os pedidos que têm próxima etapa e limpa a seleção", async () => {
    const usuario = userEvent.setup()
    const aoAvancarLote = vi.fn()
    renderizarEmLote(aoAvancarLote)
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #6" }))
    expect(screen.getByText("1 sem próxima etapa")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Avançar 1 pedido" }))
    expect(aoAvancarLote).toHaveBeenCalledOnce()
    expect(aoAvancarLote.mock.calls[0][0]).toHaveLength(1)
    expect(aoAvancarLote.mock.calls[0][0][0]).toMatchObject({ numero: 5 })
    // A barra sai com uma animação curta: some do documento quando ela termina.
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Ações em lote" })).not.toBeInTheDocument(),
    )
  })

  test("a caixa do cabeçalho marca todos os pedidos da página", async () => {
    const usuario = userEvent.setup()
    renderizarEmLote(vi.fn())
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    expect(screen.getByRole("region", { name: "Ações em lote" })).toHaveTextContent(
      "8 pedidos selecionados",
    )
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    // A barra sai com uma animação curta: some do documento quando ela termina.
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Ações em lote" })).not.toBeInTheDocument(),
    )
  })

  test("com a página toda marcada, a barra oferece marcar todos os filtrados das outras páginas", async () => {
    const usuario = userEvent.setup()
    const muitos = Array.from({ length: 25 }, (_, indice) =>
      pedidoDeTeste(100 + indice, new Date(2026, 10, 13, 10, indice), 10, { status: "em-preparo" }),
    )
    render(
      <Provedores>
        <ListaPedidos pedidos={muitos} aoAvancarLote={vi.fn()} />
      </Provedores>,
    )
    const barra = () => screen.getByRole("region", { name: "Ações em lote" })

    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #124" }))
    expect(
      within(barra()).queryByRole("button", { name: /^Selecionar os 25/ }),
    ).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    expect(barra()).toHaveTextContent("20 pedidos selecionados")
    await usuario.click(within(barra()).getByRole("button", { name: "Selecionar os 25 pedidos" }))

    expect(barra()).toHaveTextContent("25 pedidos selecionados")
    expect(within(barra()).getByRole("button", { name: "Avançar 25 pedidos" })).toBeInTheDocument()
    expect(
      within(barra()).queryByRole("button", { name: /^Selecionar os 25/ }),
    ).not.toBeInTheDocument()
  })

  test("Mais ações baixa o CSV só dos pedidos marcados", async () => {
    const usuario = userEvent.setup()
    const csv = capturarCsv()
    try {
      render(
        <Provedores>
          <ProvedorDaAba loja="Casa da Pizza" aba="Pedidos" periodo={PERIODO_DE_TESTE}>
            <ListaPedidos pedidos={PEDIDOS_DE_TESTE} aoAvancarLote={vi.fn()} />
          </ProvedorDaAba>
        </Provedores>,
      )
      await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
      await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #2" }))
      const barra = screen.getByRole("region", { name: "Ações em lote" })
      await usuario.click(within(barra).getByRole("button", { name: "Mais ações do lote" }))
      await usuario.click(screen.getByRole("menuitem", { name: "Baixar CSV da seleção" }))

      expect(csv.nome()).toBe("casa-da-pizza-pedidos-selecao-2026-11-12-a-2026-11-13.csv")
      const corpo = ((await csv.texto()) ?? "").trimEnd().split("\r\n").slice(1)
      expect(corpo.map((linha) => linha.split(";")[0])).toEqual(["5", "2"])
    } finally {
      csv.soltar()
    }
  })

  test("cancelar o lote pede confirmação com motivo e só manda quem ainda pode ser cancelado", async () => {
    const usuario = userEvent.setup()
    const aoCancelarLote = vi.fn()
    render(
      <Provedores>
        <ListaPedidos
          pedidos={PEDIDOS_DE_TESTE}
          aoAvancarLote={vi.fn()}
          aoCancelarLote={aoCancelarLote}
        />
      </Provedores>,
    )
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #2" }))
    const barra = screen.getByRole("region", { name: "Ações em lote" })
    await usuario.click(within(barra).getByRole("button", { name: "Mais ações do lote" }))
    await usuario.click(screen.getByRole("menuitem", { name: "Cancelar 1 pedido" }))

    const janela = screen.getByRole("alertdialog", { name: "Cancelar 1 pedido?" })
    await usuario.click(within(janela).getByRole("radio", { name: "Sem estoque" }))
    await usuario.click(within(janela).getByRole("button", { name: "Sim, cancelar" }))

    expect(aoCancelarLote).toHaveBeenCalledOnce()
    expect(aoCancelarLote.mock.calls[0][0].map((p: Pedido) => p.numero)).toEqual([5])
    expect(aoCancelarLote.mock.calls[0][1]).toBe("sem-estoque")
  })

  test("atribuir motoboy ao lote manda só as entregas abertas, para o motoboy escolhido", async () => {
    const usuario = userEvent.setup()
    const aoAtribuirMotoboy = vi.fn()
    render(
      <Provedores>
        <ListaPedidos
          pedidos={PEDIDOS_DE_TESTE}
          motoboys={[
            { id: "leo", nome: "Léo", telefone: "12999990000", ativo: true },
            { id: "bia", nome: "Bia", telefone: "12999990001", ativo: false },
          ]}
          aoAvancarLote={vi.fn()}
          aoAtribuirMotoboy={aoAtribuirMotoboy}
        />
      </Provedores>,
    )
    for (const numero of [6, 5, 2]) {
      await usuario.click(screen.getByRole("checkbox", { name: `Selecionar o pedido #${numero}` }))
    }
    const barra = screen.getByRole("region", { name: "Ações em lote" })
    await usuario.click(within(barra).getByRole("button", { name: "Mais ações do lote" }))
    screen.getByRole("menuitem", { name: "Motoboy das 2 entregas" }).focus()
    await usuario.keyboard("{ArrowRight}")

    expect(screen.queryByRole("menuitem", { name: "Bia" })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Léo" })).toHaveFocus())
    await usuario.keyboard("{Enter}")

    expect(aoAtribuirMotoboy).toHaveBeenCalledOnce()
    expect(aoAtribuirMotoboy.mock.calls[0][0].map((p: Pedido) => p.numero)).toEqual([6, 5])
    expect(aoAtribuirMotoboy.mock.calls[0][1]).toBe("leo")
  })

  test("entregas de filiais diferentes não recebem um motoboy só", async () => {
    const usuario = userEvent.setup()
    const [, , , , , , cinco, seis] = PEDIDOS_DE_TESTE
    render(
      <Provedores>
        <ListaPedidos
          pedidos={[
            { ...cinco, filialId: "centro" },
            { ...seis, filialId: "norte" },
          ]}
          motoboys={[{ id: "leo", nome: "Léo", telefone: "1", ativo: true, filialId: "centro" }]}
          aoAvancarLote={vi.fn()}
          aoAtribuirMotoboy={vi.fn()}
        />
      </Provedores>,
    )
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar todos desta página" }))
    const barra = screen.getByRole("region", { name: "Ações em lote" })
    await usuario.click(within(barra).getByRole("button", { name: "Mais ações do lote" }))

    expect(
      screen.getByRole("menuitem", { name: "Motoboy: entregas de filiais diferentes" }),
    ).toHaveAttribute("aria-disabled", "true")
  })

  test("imprimir o lote manda o cupom de cada pedido marcado, na ordem da lista", async () => {
    const usuario = userEvent.setup()
    const aoImprimirLote = vi.fn()
    render(
      <Provedores>
        <ListaPedidos
          pedidos={PEDIDOS_DE_TESTE}
          aoAvancarLote={vi.fn()}
          aoImprimirLote={aoImprimirLote}
        />
      </Provedores>,
    )
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #2" }))
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
    const barra = screen.getByRole("region", { name: "Ações em lote" })
    await usuario.click(within(barra).getByRole("button", { name: "Mais ações do lote" }))
    await usuario.click(screen.getByRole("menuitem", { name: "Imprimir 2 cupons" }))

    expect(aoImprimirLote.mock.calls[0][0].map((p: Pedido) => p.numero)).toEqual([5, 2])
  })

  test("clicar na caixa não abre os detalhes do pedido", async () => {
    const usuario = userEvent.setup()
    renderizarEmLote(vi.fn())
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
    expect(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" })).toBeChecked()
  })
})

describe("ListaPedidos pelo teclado", () => {
  const linha = (numero: number) =>
    screen.getByRole("button", { name: `Abrir o pedido #${numero}` }).closest("tr")

  test("j desce e k sobe pelas linhas, e Enter abre o pedido escolhido", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    renderizar(PEDIDOS_DE_TESTE, aoMudar)

    await usuario.keyboard("j")
    expect(linha(6)).toHaveFocus()
    await usuario.keyboard("jj")
    expect(linha(4)).toHaveFocus()
    await usuario.keyboard("k")
    expect(linha(5)).toHaveFocus()
    await usuario.keyboard("{Enter}")

    expect(aoMudar.mock.lastCall?.[0].searchParams.get("pedido")).toBe("5")
  })

  test("x marca a linha escolhida e a avança o pedido dela", async () => {
    const usuario = userEvent.setup()
    const aoAvancarLote = vi.fn()
    render(
      <Provedores>
        <ListaPedidos pedidos={PEDIDOS_DE_TESTE} aoAvancarLote={aoAvancarLote} />
      </Provedores>,
    )

    await usuario.keyboard("jj")
    await usuario.keyboard("x")
    expect(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" })).toBeChecked()
    await usuario.keyboard("a")

    expect(aoAvancarLote).toHaveBeenCalledOnce()
    expect(aoAvancarLote.mock.calls[0][0].map((p: Pedido) => p.numero)).toEqual([5])
  })

  test("com o foco dentro de uma linha, o j desce a partir dela", async () => {
    const usuario = userEvent.setup()
    render(
      <Provedores>
        <ListaPedidos pedidos={PEDIDOS_DE_TESTE} aoAvancarLote={vi.fn()} />
      </Provedores>,
    )
    await usuario.click(screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }))
    await usuario.keyboard("j")
    expect(linha(4)).toHaveFocus()
  })

  test("Enter na caixa de seleção não abre o pedido", async () => {
    const usuario = userEvent.setup()
    const aoMudar = vi.fn<OnUrlUpdateFunction>()
    render(
      <Provedores aoMudarUrl={aoMudar}>
        <ListaPedidos pedidos={PEDIDOS_DE_TESTE} aoAvancarLote={vi.fn()} />
      </Provedores>,
    )
    screen.getByRole("checkbox", { name: "Selecionar o pedido #5" }).focus()
    await usuario.keyboard("{Enter}")
    expect(aoMudar).not.toHaveBeenCalled()
  })

  test("f abre os filtros", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)
    await usuario.keyboard("f")
    expect(await screen.findByRole("dialog", { name: "Filtros" })).toBeInTheDocument()
  })

  test("as teclas não valem dentro da busca nem logo depois do g", async () => {
    const usuario = userEvent.setup()
    renderizar(PEDIDOS_DE_TESTE)

    const busca = screen.getByRole("searchbox", { name: "Buscar pedido" })
    await usuario.type(busca, "x")
    expect(busca).toHaveFocus()
    expect(busca).toHaveValue("x")
    await usuario.clear(busca)
    await usuario.click(document.body)
    await usuario.keyboard("gf")

    expect(screen.queryByRole("dialog", { name: "Filtros" })).not.toBeInTheDocument()
  })
})
