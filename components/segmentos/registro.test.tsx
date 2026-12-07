import { render, screen } from "@testing-library/react"
import { describe, expect, test } from "vitest"
import { cardapioCasaDaPizza } from "@/lib/mock/casa-da-pizza"
import type { SegmentoId } from "@/lib/segmentos"
import type { Produto } from "@/lib/tipos"
import { registroSegmentos } from "./registro"

const SEGMENTOS = Object.keys(registroSegmentos) as SegmentoId[]

describe("carregamento por segmento", () => {
  test.each(SEGMENTOS)("%s tem um carregador próprio, desenhado para o nicho", (segmento) => {
    const { Carregador } = registroSegmentos[segmento]
    render(<Carregador />)
    expect(screen.getByTestId(`carregador-${segmento}`)).toBeInTheDocument()
  })

  test.each(SEGMENTOS)("%s tem a própria arte no envio do pedido", (segmento) => {
    const { ArteEnvio } = registroSegmentos[segmento]
    render(<ArteEnvio etapa={0} itens={[]} />)
    expect(screen.getByTestId(`arte-envio-${segmento}`)).toBeInTheDocument()
  })
})

describe("prévia do produto na pizzaria", () => {
  const meioAMeio = cardapioCasaDaPizza
    .flatMap((categoria) => categoria.produtos)
    .find((produto) => produto.id === "meio-a-meio") as Produto

  test("recolhida, a pizza encolhe para caber na faixa da foto", () => {
    const { PreviewProduto } = registroSegmentos.pizzaria
    const { rerender } = render(<PreviewProduto produto={meioAMeio} selecoes={{}} />)
    expect(screen.getByTestId("preview-produto")).toHaveAttribute("data-recolhida", "false")
    rerender(<PreviewProduto produto={meioAMeio} selecoes={{}} recolhida />)
    expect(screen.getByTestId("preview-produto")).toHaveAttribute("data-recolhida", "true")
  })
})
