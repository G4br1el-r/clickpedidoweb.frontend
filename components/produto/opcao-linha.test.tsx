import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, test } from "vitest"
import { RadioGroup } from "@/components/ui/radio-group"
import { useLojaAtual } from "@/lib/loja-atual"
import type { GrupoOpcao } from "@/lib/tipos"
import { OpcaoLinha } from "./opcao-linha"

const SABOR = {
  id: "sabor",
  tipo: "opcao",
  nome: "Sabor",
  titulo: "Escolha o sabor",
  obrigatorio: true,
  itens: [{ id: "carne", nome: "Carne", extra: 0 }],
} as GrupoOpcao

const BORDA = {
  ...SABOR,
  id: "borda",
  nome: "Borda",
  titulo: "Escolha a borda",
  itens: [
    { id: "sem", nome: "Sem borda", extra: 0 },
    { id: "catupiry", nome: "Catupiry", extra: 8 },
  ],
} as GrupoOpcao

function linha() {
  render(
    <RadioGroup aria-label="Escolha o sabor">
      <OpcaoLinha
        grupo={SABOR}
        item={SABOR.itens[0]}
        selecionada={false}
        invalida={false}
        aoClicar={() => {}}
      />
    </RadioGroup>,
  )
}

beforeEach(() => {
  useLojaAtual.setState(useLojaAtual.getInitialState(), true)
})

describe("linha de opção", () => {
  test("opção só com texto vira linha limpa: sem a inicial no lugar da imagem", () => {
    useLojaAtual.setState({ id: "quiosque-do-mineiro" })
    linha()
    expect(screen.getByText("Carne")).toBeInTheDocument()
    expect(screen.queryByText("C")).not.toBeInTheDocument()
    expect(document.querySelector("[data-miniatura]")).toBeNull()
  })

  test("na pizzaria, a opção ganha a miniatura desenhada", () => {
    linha()
    expect(document.querySelector("[data-miniatura]")).not.toBeNull()
  })

  test("quando todas as opções do grupo são grátis, ninguém repete 'Incluso'", () => {
    linha()
    expect(screen.queryByText("Incluso")).not.toBeInTheDocument()
  })

  test("quando só algumas cobram, a grátis diz 'Incluso' e a paga mostra o acréscimo", () => {
    render(
      <RadioGroup aria-label="Escolha a borda">
        {BORDA.itens.map((item) => (
          <OpcaoLinha
            key={item.id}
            grupo={BORDA}
            item={item}
            selecionada={false}
            invalida={false}
            aoClicar={() => {}}
          />
        ))}
      </RadioGroup>,
    )
    expect(screen.getAllByText("Incluso")).toHaveLength(1)
    expect(screen.getByText(/\+ R\$\s8,00/)).toBeInTheDocument()
  })
})
