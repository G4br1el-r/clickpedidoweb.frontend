import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import type { ValoresDosFiltros, VisaoDeFiltros } from "@/lib/admin/filtros/estado"
import { useVisoesSalvas } from "@/lib/admin/filtros/visoes-salvas"
import { type CampoDaSheet, FiltrosDaLista } from "./filtros-da-lista"

const CAMPOS: CampoDaSheet[] = [
  {
    id: "status",
    titulo: "Status",
    opcoes: [
      { valor: "recebido", rotulo: "Recebido", quantidade: 4 },
      { valor: "cancelado", rotulo: "Cancelado", quantidade: 1 },
      { valor: "pronto", rotulo: "Pronto", quantidade: 0 },
    ],
  },
  {
    id: "canal",
    titulo: "Canal",
    opcoes: [
      { valor: "entrega", rotulo: "Entrega", quantidade: 3 },
      { valor: "retirada", rotulo: "Retirada", quantidade: 2 },
    ],
  },
]

const BAIRROS = [
  "Centro",
  "Jardim das Nações",
  "Vila Nova",
  "Independência",
  "Esplanada",
  "Bela Vista",
  "Areão",
  "Barranco",
  "Chácaras",
  "Granja Daniel",
]

function FiltrosControlados({
  inicial = {},
  campos = CAMPOS,
  visoesProntas,
  aoMudar,
}: {
  inicial?: ValoresDosFiltros
  campos?: CampoDaSheet[]
  visoesProntas?: VisaoDeFiltros[]
  aoMudar?: (valores: ValoresDosFiltros) => void
}) {
  const [valores, setValores] = useState<ValoresDosFiltros>(inicial)
  return (
    <FiltrosDaLista
      tela="pedidos"
      campos={campos}
      valores={valores}
      aoMudar={(novos) => {
        setValores(novos)
        aoMudar?.(novos)
      }}
      resultados={7}
      rotuloResultados={(quantos) => `${quantos} pedidos`}
      visoesProntas={visoesProntas}
    />
  )
}

const abrir = () => userEvent.click(screen.getByRole("button", { name: /^Filtros/ }))
const folha = () => screen.getByRole("dialog", { name: "Filtros" })

beforeEach(() => {
  localStorage.clear()
  useVisoesSalvas.setState(useVisoesSalvas.getInitialState(), true)
})

describe("FiltrosDaLista", () => {
  test("o botão diz quantos filtros estão ativos", () => {
    render(
      <FiltrosControlados inicial={{ status: ["recebido", "cancelado"], canal: ["entrega"] }} />,
    )

    expect(screen.getByRole("button", { name: "Filtros, 3 ativos" })).toHaveTextContent("3")
  })

  test("sem filtro, o botão se chama só Filtros", () => {
    render(<FiltrosControlados />)

    expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument()
  })

  test("abre a folha com uma seção por campo e a contagem de cada opção", async () => {
    render(<FiltrosControlados />)
    await abrir()

    const status = within(folha()).getByRole("group", { name: "Status" })
    expect(within(status).getByRole("checkbox", { name: /Recebido/ })).toHaveAccessibleName(
      "Recebido, 4",
    )
    expect(within(folha()).getByRole("group", { name: "Canal" })).toBeInTheDocument()
  })

  test("marcar e desmarcar uma opção muda a lista na hora", async () => {
    const aoMudar = vi.fn()
    render(<FiltrosControlados aoMudar={aoMudar} />)
    await abrir()

    await userEvent.click(within(folha()).getByRole("checkbox", { name: /Cancelado/ }))
    expect(aoMudar).toHaveBeenLastCalledWith({ status: ["cancelado"] })
    expect(
      screen.getByRole("button", { name: "Filtros, 1 ativo", hidden: true }),
    ).toBeInTheDocument()

    await userEvent.click(within(folha()).getByRole("checkbox", { name: /Cancelado/ }))
    expect(aoMudar).toHaveBeenLastCalledWith({ status: [] })
  })

  test("a opção sem nenhum resultado fica escondida, a não ser que esteja marcada", async () => {
    render(<FiltrosControlados />)
    await abrir()
    expect(within(folha()).queryByRole("checkbox", { name: /Pronto/ })).not.toBeInTheDocument()
  })

  test("a opção marcada aparece mesmo sem resultado", async () => {
    render(<FiltrosControlados inicial={{ status: ["pronto"] }} />)
    await abrir()

    expect(within(folha()).getByRole("checkbox", { name: /Pronto/ })).toBeChecked()
  })

  test("campo sem nenhuma opção com resultado some da folha", async () => {
    const campos: CampoDaSheet[] = [
      ...CAMPOS,
      { id: "motivo", titulo: "Motivo", opcoes: [{ valor: "x", rotulo: "X", quantidade: 0 }] },
      { id: "origem", titulo: "Origem", opcoes: [] },
    ]
    render(<FiltrosControlados campos={campos} />)
    await abrir()

    expect(within(folha()).queryByRole("group", { name: "Motivo" })).not.toBeInTheDocument()
    expect(within(folha()).queryByRole("group", { name: "Origem" })).not.toBeInTheDocument()
  })

  test("o detalhe da opção aparece junto do rótulo", async () => {
    const campos: CampoDaSheet[] = [
      {
        id: "cliente",
        titulo: "Cliente",
        opcoes: [{ valor: "1", rotulo: "(12) 99123-4567", detalhe: "Ana", quantidade: 2 }],
      },
    ]
    render(<FiltrosControlados campos={campos} />)
    await abrir()

    expect(
      within(folha()).getByRole("checkbox", { name: "Ana (12) 99123-4567, 2" }),
    ).toBeInTheDocument()
  })

  test("o rodapé mostra quantos resultados há e fecha a folha", async () => {
    render(<FiltrosControlados />)
    await abrir()

    await userEvent.click(within(folha()).getByRole("button", { name: "Ver 7 pedidos" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  test("limpar tudo esvazia todos os campos", async () => {
    const aoMudar = vi.fn()
    render(<FiltrosControlados inicial={{ status: ["recebido"] }} aoMudar={aoMudar} />)
    await abrir()

    await userEvent.click(within(folha()).getByRole("button", { name: "Limpar tudo" }))

    expect(aoMudar).toHaveBeenLastCalledWith({ status: [], canal: [] })
  })

  test("sem filtro, limpar tudo fica desligado", async () => {
    render(<FiltrosControlados />)
    await abrir()

    expect(within(folha()).getByRole("button", { name: "Limpar tudo" })).toBeDisabled()
  })

  test("a visão pronta troca todos os filtros pelos dela e fica marcada", async () => {
    const aoMudar = vi.fn()
    const prontas = [{ id: "cancelados", nome: "Cancelados", valores: { status: ["cancelado"] } }]
    render(
      <FiltrosControlados
        inicial={{ canal: ["entrega"] }}
        visoesProntas={prontas}
        aoMudar={aoMudar}
      />,
    )
    await abrir()

    const visao = within(folha()).getByRole("button", { name: "Cancelados" })
    expect(visao).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(visao)

    expect(aoMudar).toHaveBeenLastCalledWith({ status: ["cancelado"], canal: [] })
    expect(within(folha()).getByRole("button", { name: "Cancelados" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  test("sem filtro, não dá para salvar uma visão", async () => {
    render(<FiltrosControlados />)
    await abrir()

    expect(within(folha()).getByRole("button", { name: "Salvar como visão" })).toBeDisabled()
  })

  test("salvar a combinação atual cria uma visão da tela, já marcada", async () => {
    render(<FiltrosControlados inicial={{ status: ["recebido"], canal: ["entrega"] }} />)
    await abrir()

    await userEvent.click(within(folha()).getByRole("button", { name: "Salvar como visão" }))
    await userEvent.type(
      within(folha()).getByRole("textbox", { name: "Nome da visão" }),
      "Entregas novas{Enter}",
    )

    expect(within(folha()).getByRole("button", { name: "Entregas novas" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(useVisoesSalvas.getState().porTela.pedidos).toEqual([
      {
        id: "entregas novas",
        nome: "Entregas novas",
        valores: { status: ["recebido"], canal: ["entrega"] },
      },
    ])
  })

  test("cancelar o nome da visão volta ao botão de salvar", async () => {
    render(<FiltrosControlados inicial={{ status: ["recebido"] }} />)
    await abrir()

    await userEvent.click(within(folha()).getByRole("button", { name: "Salvar como visão" }))
    await userEvent.click(within(folha()).getByRole("button", { name: "Cancelar" }))

    expect(within(folha()).getByRole("button", { name: "Salvar como visão" })).toBeInTheDocument()
    expect(useVisoesSalvas.getState().porTela).toEqual({})
  })

  test("a visão salva pode ser excluída", async () => {
    useVisoesSalvas.getState().salvar("pedidos", "Minha", { status: ["recebido"] })
    render(<FiltrosControlados />)
    await abrir()

    await userEvent.click(within(folha()).getByRole("button", { name: "Excluir a visão Minha" }))

    expect(within(folha()).queryByRole("button", { name: "Minha" })).not.toBeInTheDocument()
    expect(useVisoesSalvas.getState().porTela.pedidos).toEqual([])
  })

  test("campo com muitas opções ganha uma busca que reduz a lista", async () => {
    const campos: CampoDaSheet[] = [
      {
        id: "bairro",
        titulo: "Bairro",
        opcoes: BAIRROS.map((nome) => ({ valor: nome, rotulo: nome, quantidade: 1 })),
      },
    ]
    render(<FiltrosControlados campos={campos} />)
    await abrir()

    const bairro = within(folha()).getByRole("group", { name: "Bairro" })
    await userEvent.type(
      within(bairro).getByRole("searchbox", { name: "Buscar em Bairro" }),
      "nacoes",
    )

    expect(
      within(bairro)
        .getAllByRole("checkbox")
        .map((caixa) => caixa.getAttribute("aria-label")),
    ).toEqual(["Jardim das Nações, 1"])
  })
})
