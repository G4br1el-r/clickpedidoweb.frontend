import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, test } from "vitest"
import { PERIODO_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import type { LinhaPorFilial } from "@/lib/filiais/por-filial"
import { capturarCsv } from "../csv-de-teste"
import { ProvedorDaAba } from "../exportar"
import { BlocoPorFilial } from "./bloco-por-filial"

const LINHAS: LinhaPorFilial[] = [
  {
    filialId: "centro",
    nome: "Centro",
    pedidos: 9,
    faturamento: 480,
    ticket: 53.33,
    percentual: 60,
  },
  {
    filialId: "zona-sul",
    nome: "Zona Sul",
    pedidos: 4,
    faturamento: 240,
    ticket: 60,
    percentual: 30,
  },
  {
    filialId: "burger",
    nome: "Burger House",
    pedidos: 2,
    faturamento: 80,
    ticket: 40,
    percentual: 10,
  },
]

const texto = (elemento: Element) => elemento.textContent?.replace(/\s/g, " ")

function renderizar(linhas = LINHAS) {
  return render(
    <ProvedorDaAba loja="Casa da Pizza" aba="Resumo" periodo={PERIODO_DE_TESTE}>
      <BlocoPorFilial linhas={linhas} />
    </ProvedorDaAba>,
  )
}

afterEach(() => {
  document.body.innerHTML = ""
})

describe("BlocoPorFilial", () => {
  test("a seção se chama Por filial e a tabela lista cada filial do maior para o menor", () => {
    renderizar()

    expect(screen.getByRole("region", { name: "Por filial" })).toBeInTheDocument()
    const linhas = within(screen.getByRole("table", { name: "Por filial" })).getAllByRole("row")
    expect(linhas.slice(1).map(texto)).toEqual([
      "Centro9R$ 480,00R$ 53,3360%",
      "Zona Sul4R$ 240,00R$ 60,0030%",
      "Burger House2R$ 80,00R$ 40,0010%",
    ])
  })

  test("o percentual arredonda para o número inteiro mais próximo", () => {
    renderizar([{ ...LINHAS[0], percentual: 33.333 }])

    expect(screen.getByText("33%")).toBeInTheDocument()
  })

  test("sem nenhuma filial, avisa que não há dados", () => {
    renderizar([])

    expect(screen.getByText("Nenhuma filial com vendas no período.")).toBeInTheDocument()
  })

  test("o CSV leva as colunas da tabela", async () => {
    const csv = capturarCsv()
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: /csv/i }))

    expect((await csv.texto())?.split("\r\n")[0]).toContain("Filial;Pedidos;Faturamento")
    csv.soltar()
  })

  test("cada filial leva a barra do seu peso na própria linha, sem gráfico repetido", () => {
    const { container } = renderizar()

    expect(container.querySelector(".recharts-wrapper")).toBeNull()
    const indicadores = Array.from(
      container.querySelectorAll<HTMLElement>("[data-slot=progress-indicator]"),
    ).map((indicador) => indicador.style.transform)
    expect(indicadores).toEqual(["translateX(-40%)", "translateX(-70%)", "translateX(-90%)"])
  })
})
