import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { BotaoAcao } from "./acao-protegida"
import { BotaoCarregando } from "./movimento/botao-carregando"

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

function renderizar(conteudo: React.ReactNode, tela = "pedidos") {
  return render(
    <TooltipProvider>
      <ProvedorDeTela tela={tela}>{conteudo}</ProvedorDeTela>
    </TooltipProvider>,
  )
}

describe("BotaoAcao", () => {
  test("com permissão, é um botão normal, sem cadeado", () => {
    renderizar(<BotaoAcao acao="editar">Avançar</BotaoAcao>)

    expect(screen.getByRole("button", { name: "Avançar" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono pode tudo", () => {
    renderizar(<BotaoAcao acao="excluir">Cancelar pedido</BotaoAcao>)

    expect(screen.getByRole("button", { name: "Cancelar pedido" })).toBeEnabled()
  })

  test("sem permissão, fica desabilitado e com cadeado", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    renderizar(<BotaoAcao acao="excluir">Cancelar pedido</BotaoAcao>)

    expect(screen.getByRole("button", { name: "Cancelar pedido" })).toBeDisabled()
    expect(document.querySelector("[data-cadeado]")).toBeInTheDocument()
  })

  test("o tooltip explica por que está bloqueado, mesmo no botão desabilitado", async () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    const usuario = userEvent.setup()
    renderizar(<BotaoAcao acao="excluir">Cancelar pedido</BotaoAcao>)

    await usuario.hover(
      screen.getByRole("button", { name: "Cancelar pedido" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para excluir")
  })

  test("a ação que o usuário tem continua liberada", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    renderizar(<BotaoAcao acao="editar">Avançar</BotaoAcao>)

    expect(screen.getByRole("button", { name: "Avançar" })).toBeEnabled()
  })

  test("a tela indicada manda mais que a do contexto", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    renderizar(
      <BotaoAcao acao="criar" tela="pdv">
        Finalizar
      </BotaoAcao>,
      "cardapio",
    )

    expect(screen.getByRole("button", { name: "Finalizar" })).toBeEnabled()
  })

  test("fora de qualquer tela, nunca bloqueia", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    render(
      <TooltipProvider>
        <BotaoAcao acao="excluir">Excluir</BotaoAcao>
      </TooltipProvider>,
    )

    expect(screen.getByRole("button", { name: "Excluir" })).toBeEnabled()
  })

  test("repassa o clique quando liberado", async () => {
    const usuario = userEvent.setup()
    let cliques = 0
    renderizar(
      <BotaoAcao acao="editar" onClick={() => (cliques += 1)}>
        Avançar
      </BotaoAcao>,
    )

    await usuario.click(screen.getByRole("button", { name: "Avançar" }))

    expect(cliques).toBe(1)
  })
})

describe("BotaoCarregando com acao", () => {
  test("sem permissão, fica desabilitado com cadeado e não muda o nome", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    renderizar(<BotaoCarregando acao="criar">Salvar</BotaoCarregando>, "cardapio")

    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled()
    expect(document.querySelector("[data-cadeado]")).toBeInTheDocument()
  })

  test("com permissão, funciona como sempre", () => {
    renderizar(<BotaoCarregando acao="criar">Salvar</BotaoCarregando>, "cardapio")

    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled()
  })

  test("sem a prop acao, nunca bloqueia", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    renderizar(<BotaoCarregando>Salvar</BotaoCarregando>, "cardapio")

    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled()
  })
})
