import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { StaticImageData } from "next/image"
import { describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { Produto } from "@/lib/tipos"
import { BarraNavegacao, LinkPedidos, MenuMais } from "./barra-navegacao"

const foto = (arquivo: string) =>
  ({ src: `/fotos/${arquivo}`, width: 10, height: 10 }) as StaticImageData

const produto = (id: string, arquivo: string) =>
  ({ id, nome: id, descricao: "", preco: 40, tipo: "pizza", imagem: foto(arquivo) }) as Produto

const CATEGORIAS = [
  {
    id: "tradicionais",
    nome: "Tradicionais",
    produtos: [produto("calabresa", "calabresa.jpg"), produto("mussarela", "mussarela.jpg")],
  },
  { id: "bebidas", nome: "Bebidas", produtos: [produto("cola", "refrigerante.jpg")] },
  { id: "novidades", nome: "Novidades", produtos: [] },
]

function abrir(ativa: string | null = "tradicionais") {
  const aoEscolher = vi.fn()
  render(
    <BarraNavegacao
      categorias={CATEGORIAS}
      ativa={ativa}
      aoEscolher={aoEscolher}
      buscando={false}
      termo=""
      aoBuscar={() => {}}
      aoVerDetalhes={() => {}}
      aoRecolherBusca={() => {}}
    />,
  )
  return { aoEscolher, usuario: userEvent.setup() }
}

describe("BarraNavegacao", () => {
  // Abas de texto: a ativa ganha só o sublinhado na cor da loja, nenhuma leva foto.
  test("nenhuma categoria leva foto, nem a ativa", () => {
    abrir("tradicionais")

    expect(screen.getByRole("button", { name: "Tradicionais" }).querySelector("img")).toBeNull()
    expect(screen.getByRole("button", { name: "Bebidas" }).querySelector("img")).toBeNull()
  })

  test("o texto do botão é só o nome da categoria", () => {
    abrir("tradicionais")

    expect(screen.getByRole("button", { name: "Tradicionais" })).toHaveTextContent(/^Tradicionais$/)
  })

  test("marca a categoria ativa e avisa qual foi escolhida", async () => {
    const { aoEscolher, usuario } = abrir("tradicionais")

    expect(screen.getByRole("button", { name: "Tradicionais" })).toHaveAttribute(
      "aria-current",
      "true",
    )
    expect(screen.getByRole("button", { name: "Bebidas" })).not.toHaveAttribute("aria-current")

    await usuario.click(screen.getByRole("button", { name: "Bebidas" }))

    expect(aoEscolher).toHaveBeenCalledWith("bebidas")
  })
})

describe("Pedidos ao lado dos três pontinhos", () => {
  test("o menu dos três pontinhos não tem mais Pedidos", async () => {
    const usuario = userEvent.setup()
    render(
      <TooltipProvider>
        <MenuMais aoVerDetalhes={() => {}} />
      </TooltipProvider>,
    )

    await usuario.click(screen.getByRole("button", { name: "Mais opções" }))

    expect(screen.getByRole("menuitem", { name: "A loja" })).toBeInTheDocument()
    expect(screen.queryByRole("menuitem", { name: "Pedidos" })).not.toBeInTheDocument()
  })

  test("Pedidos é um link à parte, para a lista de pedidos", () => {
    render(<LinkPedidos />)

    expect(screen.getByRole("link", { name: "Pedidos" })).toHaveAttribute("href", "/pedidos")
  })

  test("no celular, só o ícone, mantendo o nome para quem usa leitor de tela", () => {
    render(<LinkPedidos somenteIcone />)

    const link = screen.getByRole("link", { name: "Pedidos" })
    expect(link).toHaveAttribute("href", "/pedidos")
    expect(link).not.toHaveTextContent("Pedidos")
  })
})
