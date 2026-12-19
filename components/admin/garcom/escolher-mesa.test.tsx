import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { type ReactNode, useState } from "react"
import { describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { Mesa } from "@/lib/admin/dados/tipos"
import { EscolherMesa } from "./escolher-mesa"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  )
}

const livre = (numero: number): Mesa => ({
  id: `m${numero}`,
  numero,
  nome: `Mesa ${numero}`,
  status: "livre",
})

const MESAS: Mesa[] = [
  livre(1),
  {
    ...livre(2),
    status: "ocupada",
    clienteNome: "Camila",
    pedidoAtivoId: 7,
    pedidosAtivosIds: [7],
  },
  {
    ...livre(3),
    status: "ocupada",
    clienteNome: "Léo",
    pedidoAtivoId: 8,
    pedidosAtivosIds: [8, 9],
  },
  { ...livre(4), grupoId: "g1" },
  { ...livre(5), grupoId: "g1" },
]

function renderizar(mesaId: string | null = null) {
  const aoEscolher = vi.fn()
  render(
    <Provedores>
      <EscolherMesa mesas={MESAS} mesaId={mesaId} aoEscolher={aoEscolher} />
    </Provedores>,
  )
  return { aoEscolher, usuario: userEvent.setup() }
}

describe("EscolherMesa", () => {
  test("sem mesa escolhida, o botão convida a escolher", () => {
    renderizar()

    expect(screen.getByRole("button", { name: /Escolher a mesa/ })).toBeInTheDocument()
  })

  test("com mesa escolhida, o botão mostra qual é e quem está nela", () => {
    renderizar("m2")

    expect(screen.getByRole("button", { name: "Mesa 2 · Camila" })).toBeInTheDocument()
  })

  test("o botão abre uma janela com todas as mesas e o estado de cada uma", async () => {
    const { usuario } = renderizar()

    await usuario.click(screen.getByRole("button", { name: /Escolher a mesa/ }))

    const janela = within(await screen.findByRole("dialog", { name: "Mesas" }))
    expect(janela.getByRole("button", { name: "Abrir Mesa 1, livre" })).toBeInTheDocument()
    expect(janela.getByRole("button", { name: "Abrir Mesa 2, Camila" })).toBeInTheDocument()
    expect(janela.getByRole("button", { name: "Abrir Mesa 3, 2 comandas" })).toBeInTheDocument()
    expect(janela.getByRole("button", { name: "Abrir Mesas 4+5, livre" })).toBeInTheDocument()
  })

  test("tocar numa mesa escolhe e fecha a janela", async () => {
    const { usuario, aoEscolher } = renderizar()
    await usuario.click(screen.getByRole("button", { name: /Escolher a mesa/ }))

    await usuario.click(await screen.findByRole("button", { name: "Abrir Mesa 3, 2 comandas" }))

    expect(aoEscolher).toHaveBeenCalledWith("m3")
    expect(screen.queryByRole("dialog", { name: "Mesas" })).not.toBeInTheDocument()
  })

  test("cada mesa solta tem o 'Juntar' ali mesmo, com ela já marcada", async () => {
    const { usuario } = renderizar()
    await usuario.click(screen.getByRole("button", { name: /Escolher a mesa/ }))

    await usuario.click(await screen.findByRole("button", { name: "Juntar a Mesa 1" }))

    const juntar = within(await screen.findByRole("dialog", { name: "Juntar mesas" }))
    expect(juntar.getByRole("checkbox", { name: "Mesa 1" })).toBeChecked()
    expect(juntar.getByRole("checkbox", { name: "Mesa 2" })).not.toBeChecked()
    expect(juntar.getByRole("button", { name: "Juntar mesas" })).toBeDisabled()
  })

  test("mesas já juntadas oferecem 'Separar' em vez de 'Juntar'", async () => {
    const { usuario } = renderizar()
    await usuario.click(screen.getByRole("button", { name: /Escolher a mesa/ }))

    const janela = within(await screen.findByRole("dialog", { name: "Mesas" }))

    expect(janela.getByRole("button", { name: "Separar Mesas 4+5" })).toBeInTheDocument()
    expect(janela.queryByRole("button", { name: "Juntar a Mesas 4+5" })).not.toBeInTheDocument()
  })

  test("mesa com comanda aberta não separa", async () => {
    const mesas: Mesa[] = [
      { ...livre(4), grupoId: "g1", status: "ocupada", pedidosAtivosIds: [1] },
      { ...livre(5), grupoId: "g1" },
    ]
    render(
      <Provedores>
        <EscolherMesa mesas={mesas} mesaId={null} aoEscolher={vi.fn()} />
      </Provedores>,
    )

    await userEvent.click(screen.getByRole("button", { name: /Escolher a mesa/ }))

    expect(await screen.findByRole("button", { name: "Separar Mesas 4+5" })).toBeDisabled()
  })
})
