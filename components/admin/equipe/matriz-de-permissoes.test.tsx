import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, test, vi } from "vitest"
import { marcarGrupo } from "@/lib/acesso/matriz"
import type { Permissoes } from "@/lib/acesso/tipos"
import { MatrizDePermissoes } from "./matriz-de-permissoes"

function renderizar(valor: Permissoes, mudancas: { somenteLeitura?: boolean } = {}) {
  const aoMudar = vi.fn<(permissoes: Permissoes) => void>()
  render(<MatrizDePermissoes valor={valor} aoMudar={aoMudar} {...mudancas} />)
  return aoMudar
}

const caixa = (tela: string, acao: string) =>
  screen.getByRole("checkbox", { name: `${tela}: ${acao}` })

describe("MatrizDePermissoes", () => {
  test("tem uma linha por tela, agrupadas em Telas, Configurações e Abas do dashboard", () => {
    renderizar({})

    const grade = screen.getByRole("table", { name: "Permissões" })
    expect(within(grade).getByRole("columnheader", { name: "Ver" })).toBeInTheDocument()
    expect(within(grade).getByRole("columnheader", { name: "Excluir" })).toBeInTheDocument()
    for (const grupo of ["Telas", "Configurações", "Abas do dashboard"]) {
      expect(within(grade).getByRole("rowheader", { name: grupo })).toBeInTheDocument()
    }
    expect(within(grade).getByRole("row", { name: /Cardápio/ })).toBeInTheDocument()
    expect(within(grade).getByRole("row", { name: /Identidade/ })).toBeInTheDocument()
    expect(within(grade).getByRole("row", { name: /Financeiro/ })).toBeInTheDocument()
  })

  test("marca as ações que o valor já libera", () => {
    renderizar({ cardapio: ["ver", "editar"] })

    expect(caixa("Cardápio", "ver")).toBeChecked()
    expect(caixa("Cardápio", "editar")).toBeChecked()
    expect(caixa("Cardápio", "criar")).not.toBeChecked()
    expect(caixa("Cardápio", "excluir")).not.toBeChecked()
  })

  test("só oferece as ações que a tela tem", () => {
    renderizar({})

    expect(caixa("Estoque", "editar")).toBeInTheDocument()
    expect(screen.queryByRole("checkbox", { name: "Estoque: criar" })).not.toBeInTheDocument()
    expect(screen.queryByRole("checkbox", { name: "Estoque: excluir" })).not.toBeInTheDocument()
    expect(screen.queryByRole("checkbox", { name: "Financeiro: editar" })).not.toBeInTheDocument()
  })

  test("sem o ver, as outras ações da tela ficam travadas e a linha se marca como bloqueada", () => {
    renderizar({})

    expect(caixa("Cardápio", "ver")).toBeEnabled()
    for (const acao of ["criar", "editar", "excluir"]) {
      expect(caixa("Cardápio", acao)).toBeDisabled()
    }
    expect(screen.getByRole("row", { name: /Cardápio/ })).toHaveAttribute("data-liberada", "false")
  })

  test("com o ver, as outras ações se destravam e a linha se marca como liberada", () => {
    renderizar({ cardapio: ["ver"] })

    for (const acao of ["criar", "editar", "excluir"]) {
      expect(caixa("Cardápio", acao)).toBeEnabled()
    }
    expect(screen.getByRole("row", { name: /Cardápio/ })).toHaveAttribute("data-liberada", "true")
  })

  test("marcar o ver libera a tela", async () => {
    const usuario = userEvent.setup()
    const aoMudar = renderizar({})

    await usuario.click(caixa("Pedidos", "ver"))

    expect(aoMudar).toHaveBeenCalledWith({ pedidos: ["ver"] })
  })

  test("marcar editar numa tela liberada mantém o ver", async () => {
    const usuario = userEvent.setup()
    const aoMudar = renderizar({ pedidos: ["ver"] })

    await usuario.click(caixa("Pedidos", "editar"))

    expect(aoMudar).toHaveBeenCalledWith({ pedidos: ["ver", "editar"] })
  })

  test("desmarcar ver tira todas as ações da tela", async () => {
    const usuario = userEvent.setup()
    const aoMudar = renderizar({ cardapio: ["ver", "criar", "editar"] })

    await usuario.click(caixa("Cardápio", "ver"))

    expect(aoMudar).toHaveBeenCalledWith({})
  })

  test("o botão do grupo libera tudo naquele grupo", async () => {
    const usuario = userEvent.setup()
    const aoMudar = renderizar({})

    await usuario.click(screen.getByRole("button", { name: "Marcar tudo em Abas do dashboard" }))

    const chamada = aoMudar.mock.calls[0][0]
    expect(chamada["aba:financeiro"]).toEqual(["ver"])
    expect(chamada.cardapio).toBeUndefined()
  })

  test("com o grupo todo liberado, o botão vira Limpar e tira só aquele grupo", async () => {
    const usuario = userEvent.setup()
    const aoMudar = renderizar(marcarGrupo({ pdv: ["ver"] }, "Abas do dashboard"))

    await usuario.click(screen.getByRole("button", { name: "Limpar Abas do dashboard" }))

    expect(aoMudar).toHaveBeenCalledWith({ pdv: ["ver"] })
    expect(
      screen.queryByRole("button", { name: "Marcar tudo em Abas do dashboard" }),
    ).not.toBeInTheDocument()
  })

  test("cada grupo mostra quantas telas estão liberadas", () => {
    renderizar({ pdv: ["ver"], cardapio: ["ver"], "aba:financeiro": ["ver"] })

    const telas = screen.getByTestId("resumo-Telas")
    expect(telas).toHaveTextContent("2 de 19 liberadas")
    expect(screen.getByTestId("resumo-Abas do dashboard")).toHaveTextContent(/1 de \d+ liberadas/)
  })

  test("somente leitura, as caixas ficam desabilitadas e os botões somem", () => {
    renderizar({ cardapio: ["ver"] }, { somenteLeitura: true })

    expect(caixa("Cardápio", "ver")).toBeDisabled()
    expect(screen.queryByRole("button", { name: /Marcar tudo em|Limpar/ })).not.toBeInTheDocument()
  })
})

describe("MatrizDePermissoes: teclado", () => {
  test("só uma caixa fica na sequência do Tab", () => {
    renderizar({ pdv: ["ver", "criar"] })

    const caixas = screen.getAllByRole("checkbox")
    expect(caixas.filter((caixa) => caixa.getAttribute("tabindex") === "0")).toHaveLength(1)
  })

  test("as setas andam entre as células e o espaço alterna", async () => {
    const usuario = userEvent.setup()
    const aoMudar = renderizar({ cardapio: ["ver"] })

    caixa("Cardápio", "ver").focus()
    await usuario.keyboard("{ArrowRight}")
    expect(caixa("Cardápio", "criar")).toHaveFocus()

    await usuario.keyboard("{ArrowRight}{ArrowLeft}{ArrowLeft}")
    expect(caixa("Cardápio", "ver")).toHaveFocus()

    await usuario.keyboard("{ArrowRight}")
    await usuario.keyboard(" ")
    expect(aoMudar).toHaveBeenCalledWith({ cardapio: ["ver", "criar"] })
  })

  test("as setas para baixo e para cima pulam telas sem aquela ação", async () => {
    const usuario = userEvent.setup()
    renderizar({ pdv: ["ver"], cardapio: ["ver"], pedidos: ["ver"] })

    caixa("PDV", "criar").focus()
    await usuario.keyboard("{ArrowDown}")
    expect(caixa("Cardápio", "criar")).toHaveFocus()

    await usuario.keyboard("{ArrowUp}")
    expect(caixa("PDV", "criar")).toHaveFocus()
  })

  test("a seta não entra em célula travada", async () => {
    const usuario = userEvent.setup()
    renderizar({})

    caixa("Cardápio", "ver").focus()
    await usuario.keyboard("{ArrowRight}")

    expect(caixa("Cardápio", "ver")).toHaveFocus()
  })
})
