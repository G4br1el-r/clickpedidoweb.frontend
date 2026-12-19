import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import { AGORA_DE_TESTE as AGORA, PEDIDOS_DE_TESTE } from "@/lib/admin/regras/pedidos-de-teste"
import { type ColunaDeExibicao, ExibicaoDePedidos } from "./exibicao-de-pedidos"

const pedido = (numero: number): Pedido => ({
  ...PEDIDOS_DE_TESTE[2],
  id: numero,
  numero,
  criadoEm: new Date(AGORA.getTime() - (60 - numero) * 60_000).toISOString(),
})
const NOVOS = [1, 2, 3, 4, 5].map(pedido)
const PREPARO = [6, 7].map(pedido)
const colunasDe = (novos: Pedido[], preparo: Pedido[]): ColunaDeExibicao[] => [
  { id: "novos", titulo: "Novos", status: "recebido", pedidos: novos },
  { id: "preparo", titulo: "Em preparo", status: "em-preparo", pedidos: preparo },
]

type Opcoes = {
  novos?: Pedido[]
  preparo?: Pedido[]
  naTv?: boolean
  porPagina?: number
  emFila?: boolean
}
function Tela({ novos = NOVOS, preparo = PREPARO, naTv = false, porPagina, emFila }: Opcoes) {
  return (
    <TooltipProvider>
      <ExibicaoDePedidos
        colunas={colunasDe(novos, preparo)}
        emColunas
        vazioDaColuna={() => "Nenhum pedido aqui."}
        pedidos={[...novos, ...preparo]}
        agora={AGORA}
        naTv={naTv}
        porPaginaFixo={porPagina}
        emFila={emFila}
        aoAbrir={vi.fn()}
        vazio={<p>Nada por aqui</p>}
        renderCard={(item) => (
          <article key={item.id} aria-label={`Pedido ${item.numero}`}>
            #{item.numero}
          </article>
        )}
      />
    </TooltipProvider>
  )
}

const numeros = () => screen.queryAllByRole("article").map((cartao) => cartao.textContent)

beforeEach(() => {
  localStorage.clear()
  useExibicaoDePedidos.setState(useExibicaoDePedidos.getInitialState(), true)
})
afterEach(() => vi.useRealTimers())

describe("ExibicaoDePedidos", () => {
  test("cada pedido fica na coluna do seu status, com o título e a contagem", () => {
    render(<Tela />)

    const novos = within(screen.getByRole("region", { name: "Novos, 5" }))
    const preparo = within(screen.getByRole("region", { name: "Em preparo, 2" }))
    expect(novos.getAllByRole("article")).toHaveLength(5)
    expect(preparo.getAllByRole("article")).toHaveLength(2)
  })

  test("na tela normal rola: todos os pedidos de uma vez, sem páginas", () => {
    render(<Tela />)

    expect(numeros()).toHaveLength(7)
    expect(screen.queryByRole("navigation", { name: "Páginas" })).not.toBeInTheDocument()
  })

  test("na televisão pagina: vários cards por coluna, e as páginas são da tela toda", () => {
    render(<Tela naTv porPagina={2} />)

    expect(numeros()).toEqual(["#1", "#2", "#6", "#7"])
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument()
  })

  test("a seta troca a tela inteira: cada coluna mostra a sua próxima leva", async () => {
    render(<Tela naTv porPagina={2} />)

    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))

    expect(numeros()).toEqual(["#3", "#4", "#5"])
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument()
  })

  test("a primeira tela mostra todas as colunas; as outras são só de pendentes, em várias colunas", async () => {
    render(<Tela naTv porPagina={2} />)
    expect(screen.getByRole("region", { name: /^Em preparo/ })).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))

    expect(screen.getAllByRole("region", { name: /^Novos/ })).toHaveLength(2)
    expect(screen.queryByRole("region", { name: /^Em preparo/ })).not.toBeInTheDocument()
  })

  test("o excesso de todas as colunas vem nas telas seguintes, pendentes primeiro", async () => {
    const preparo = [6, 7, 8].map(pedido)
    render(<Tela naTv porPagina={2} preparo={preparo} />)

    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))
    expect(numeros()).toEqual(["#3", "#4", "#5"])

    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))
    expect(numeros()).toEqual(["#8"])
    expect(screen.getByText("Página 3 de 3")).toBeInTheDocument()
  })

  test("as setas do teclado também passam de página", async () => {
    render(<Tela naTv porPagina={2} />)

    await userEvent.keyboard("{ArrowRight}")
    expect(numeros()).toEqual(["#3", "#4", "#5"])

    await userEvent.keyboard("{ArrowLeft}")
    expect(numeros()).toEqual(["#1", "#2", "#6", "#7"])
  })

  test("quando um pedido sai, o mais antigo da próxima leva da mesma coluna entra no lugar", () => {
    const { rerender } = render(<Tela naTv porPagina={2} />)
    expect(numeros()).toEqual(["#1", "#2", "#6", "#7"])

    rerender(<Tela naTv porPagina={2} novos={NOVOS.slice(1)} />)

    expect(numeros()).toEqual(["#2", "#3", "#6", "#7"])
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument()
  })

  test("se a última página esvazia, volta para a última que existe", async () => {
    const { rerender } = render(<Tela naTv porPagina={2} />)
    await userEvent.click(screen.getByRole("button", { name: "Ir para a página 2" }))
    expect(numeros()).toEqual(["#3", "#4", "#5"])

    rerender(<Tela naTv porPagina={2} novos={NOVOS.slice(0, 2)} />)

    expect(numeros()).toEqual(["#1", "#2", "#6", "#7"])
    expect(screen.getByText("Página 1 de 1")).toBeInTheDocument()
  })

  test("passar sozinho troca de página a cada 15 segundos", () => {
    vi.useFakeTimers()
    useExibicaoDePedidos.setState({ passarSozinho: true })
    render(<Tela naTv porPagina={2} />)

    act(() => vi.advanceTimersByTime(15_000))
    expect(numeros()).toEqual(["#3", "#4", "#5"])

    act(() => vi.advanceTimersByTime(15_000))
    expect(numeros()).toEqual(["#1", "#2", "#6", "#7"])
  })

  test("tudo junto mostra todos, sem páginas", () => {
    useExibicaoDePedidos.setState({ modoDaTela: "junto" })
    render(<Tela />)

    expect(numeros()).toHaveLength(7)
    expect(screen.queryByRole("navigation", { name: "Páginas" })).not.toBeInTheDocument()
  })

  test("na tabela, uma lista só segue o mesmo modo e a mesma paginação", () => {
    useExibicaoDePedidos.setState({ visao: "tabela" })
    render(<Tela naTv porPagina={2} />)

    const tabela = within(screen.getByRole("table", { name: "Pedidos" }))
    expect(tabela.getAllByRole("row")).toHaveLength(3)
    expect(tabela.getByText("#1")).toBeInTheDocument()
    expect(tabela.queryByText("#3")).not.toBeInTheDocument()
    expect(screen.getByText("Página 1 de 4")).toBeInTheDocument()
  })

  test("sem pedidos mostra o aviso", () => {
    render(<Tela novos={[]} preparo={[]} />)

    expect(screen.getByText("Nada por aqui")).toBeInTheDocument()
  })

  test("na TV em fila, é uma lista só dos mais antigos para os mais novos, sem títulos de coluna", () => {
    render(<Tela naTv emFila porPagina={3} />)

    expect(numeros()).toEqual(["#1", "#2", "#3"])
    expect(screen.queryByRole("heading", { name: /Novos|Em preparo/ })).not.toBeInTheDocument()
    expect(screen.getByText("Página 1 de 3")).toBeInTheDocument()
  })

  test("na TV em fila, avisa quantos pedidos ainda esperam fora da tela", async () => {
    render(<Tela naTv emFila porPagina={3} />)
    expect(screen.getByText("+4 pedidos na fila")).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Próxima página" }))

    expect(numeros()).toEqual(["#4", "#5", "#6"])
    expect(screen.getByText("+1 pedido na fila")).toBeInTheDocument()
  })

  test("na TV em fila, com tudo na tela não avisa nada", () => {
    render(<Tela naTv emFila porPagina={10} />)

    expect(screen.queryByText(/na fila$/)).not.toBeInTheDocument()
  })
})
