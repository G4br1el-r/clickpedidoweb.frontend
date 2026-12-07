import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { ContextoNoCelular } from "./contexto-no-celular"

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("ContextoNoCelular", () => {
  test("um botão com texto mostra o segmento e a filial em duas linhas", () => {
    render(<ContextoNoCelular />)
    const botao = screen.getByRole("button", { name: /Contexto do painel/ })

    expect(within(botao).getByText("Pizzaria")).toBeInTheDocument()
    expect(within(botao).getByText("Todas as filiais")).toBeInTheDocument()
  })

  test("abre uma folha única com filial, segmento e ver como", async () => {
    const usuario = userEvent.setup()
    render(<ContextoNoCelular />)

    await usuario.click(screen.getByRole("button", { name: /Contexto do painel/ }))

    const folha = screen.getByRole("dialog", { name: "Contexto do painel" })
    expect(within(folha).getByRole("radiogroup", { name: "Filial" })).toBeInTheDocument()
    expect(within(folha).getByRole("radiogroup", { name: "Segmento" })).toBeInTheDocument()
    expect(within(folha).getByRole("radiogroup", { name: "Ver como" })).toBeInTheDocument()
    expect(within(folha).getByRole("radio", { name: /Todas as filiais/ })).toBeChecked()
  })

  test("escolher uma filial troca o contexto", async () => {
    const usuario = userEvent.setup()
    render(<ContextoNoCelular />)

    await usuario.click(screen.getByRole("button", { name: /Contexto do painel/ }))
    await usuario.click(screen.getByRole("radio", { name: /Zona Sul/ }))

    expect(useFilialAtual.getState().escolha).toBe("pizzaria-zona-sul")
  })

  test("sem mais de uma filial, a folha não traz o grupo de filial", async () => {
    useSegmentoAtual.setState({ segmento: "farmacia" })
    const usuario = userEvent.setup()
    render(<ContextoNoCelular />)

    await usuario.click(screen.getByRole("button", { name: /Contexto do painel/ }))

    expect(screen.queryByRole("radiogroup", { name: "Filial" })).not.toBeInTheDocument()
    expect(screen.getByRole("radiogroup", { name: "Segmento" })).toBeInTheDocument()
  })
})
