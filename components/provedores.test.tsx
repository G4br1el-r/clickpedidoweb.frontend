import { act, render, screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { Provedores } from "./provedores"

const caminho = vi.hoisted(() => ({ atual: "/" }))

const ESPERA_DO_AVISO_EM_MS = 100

vi.mock("next/navigation", () => ({ usePathname: () => caminho.atual }))

beforeEach(() => {
  caminho.atual = "/"
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  useFilialDaVitrine.setState(useFilialDaVitrine.getInitialState(), true)
  useRegistroDeFiliais.setState({ ...useRegistroDeFiliais.getInitialState(), filiais: [] }, true)
})

describe("Provedores", () => {
  test("lê do navegador a loja, a filial escolhida e o registro de filiais", async () => {
    localStorage.setItem(
      "clickpedido-filial",
      JSON.stringify({ state: { escolhas: { pizzaria: "pizzaria-zona-sul" } }, version: 1 }),
    )
    render(
      <Provedores>
        <p>conteúdo</p>
      </Provedores>,
    )
    await waitFor(() => {
      expect(useLojaAtual.getState().hidratada).toBe(true)
      expect(useFilialDaVitrine.getState()).toMatchObject({
        hidratada: true,
        escolhas: { pizzaria: "pizzaria-zona-sul" },
      })
      expect(useRegistroDeFiliais.getState().hidratado).toBe(true)
    })
  })

  test("na vitrine monta o aviso do cliente", async () => {
    render(
      <Provedores>
        <p>conteúdo</p>
      </Provedores>,
    )
    act(() => void toast("Aviso da vitrine"))

    expect(await screen.findByText("Aviso da vitrine")).toBeInTheDocument()
  })

  test("no painel não monta o aviso da vitrine: o painel tem o dele", async () => {
    caminho.atual = "/admin/fila"
    render(
      <Provedores>
        <p>conteúdo</p>
      </Provedores>,
    )
    act(() => void toast("Aviso do painel"))
    await new Promise((resolve) => setTimeout(resolve, ESPERA_DO_AVISO_EM_MS))

    expect(screen.queryByText("Aviso do painel")).not.toBeInTheDocument()
  })
})
