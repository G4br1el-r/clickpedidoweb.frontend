import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import {
  ProvedorDeTela,
  useAcao,
  useAcesso,
  useEditaAlgumaConfig,
  useSecoesPermitidas,
  useTelaAtual,
} from "./acesso"
import { useSegmentoAtual } from "./segmento-atual"
import { useUsuarioAtual } from "./usuario-atual"

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

function NaTelaDePedidos({ children }: { children: ReactNode }) {
  return <ProvedorDeTela tela="pedidos">{children}</ProvedorDeTela>
}

function NaTelaDeCardapio({ children }: { children: ReactNode }) {
  return <ProvedorDeTela tela="cardapio">{children}</ProvedorDeTela>
}

function NaTelaDaFila({ children }: { children: ReactNode }) {
  return <ProvedorDeTela tela="fila">{children}</ProvedorDeTela>
}

describe("useAcesso", () => {
  it("sem escolha, o usuário é o Dono da loja e pode tudo", () => {
    const { result } = renderHook(() => useAcesso())

    expect(result.current.funcionario?.id).toBe("pizzaria-dono")
    expect(result.current.pode("cardapio", "excluir")).toBe(true)
    expect(result.current.pode("equipe", "editar")).toBe(true)
    expect(result.current.pode("aba:financeiro", "ver")).toBe(true)
  })

  it("ver como o Caixa limita as telas e as ações", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useAcesso())

    expect(result.current.funcionario?.nome).toBe("Rafael Ribeiro")
    expect(result.current.pode("pdv", "criar")).toBe(true)
    expect(result.current.pode("pedidos", "editar")).toBe(true)
    expect(result.current.pode("pedidos", "excluir")).toBe(false)
    expect(result.current.pode("cardapio", "ver")).toBe(false)
  })

  it("somar roles libera o que cada um dá", () => {
    useUsuarioAtual.getState().escolher("pizzaria-entregador")

    const { result } = renderHook(() => useAcesso())

    expect(result.current.pode("pdv", "criar")).toBe(true)
    expect(result.current.pode("motoboys", "editar")).toBe(true)
    expect(result.current.pode("bairros", "criar")).toBe(false)
  })

  it("trocar de loja usa o Dono da nova loja, porque a escolha era da outra", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")
    const { result } = renderHook(() => useAcesso())

    act(() => useSegmentoAtual.getState().escolher("adega"))

    expect(result.current.funcionario?.id).toBe("adega-dono")
    expect(result.current.pode("cardapio", "excluir")).toBe(true)
  })

  it("loja sem nenhum funcionário ativo não restringe nada", () => {
    useEquipe.getState().usar({ roles: [], funcionarios: [] })

    const { result } = renderHook(() => useAcesso())

    expect(result.current.funcionario).toBeNull()
    expect(result.current.pode("equipe", "excluir")).toBe(true)
  })
})

describe("useAcao", () => {
  it("fora de uma tela, nunca bloqueia", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useAcao("excluir"))

    expect(result.current).toEqual({ permitido: true, motivo: null })
  })

  it("dentro de uma tela, confere a permissão do usuário nela", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useAcao("excluir"), { wrapper: NaTelaDePedidos })

    expect(result.current).toEqual({ permitido: false, motivo: "Sem permissão para excluir" })
  })

  it("o motivo muda com a ação", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const criar = renderHook(() => useAcao("criar"), { wrapper: NaTelaDePedidos })
    const editar = renderHook(() => useAcao("editar"), { wrapper: NaTelaDePedidos })

    expect(criar.result.current.motivo).toBe("Sem permissão para criar")
    expect(editar.result.current).toEqual({ permitido: true, motivo: null })
  })

  it("aceita a tela indicada na chamada, mesmo dentro de outra", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useAcao("criar", "pdv"), { wrapper: NaTelaDePedidos })

    expect(result.current.permitido).toBe(true)
  })

  it("o Dono pode tudo em qualquer tela", () => {
    const { result } = renderHook(() => useAcao("excluir"), { wrapper: NaTelaDeCardapio })

    expect(result.current.permitido).toBe(true)
  })
})

describe("useSecoesPermitidas", () => {
  it("o Dono vê todas as seções de Configurações", () => {
    const { result } = renderHook(() => useSecoesPermitidas())

    expect(result.current).toHaveLength(12)
  })

  it("o Caixa não vê nenhuma", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useSecoesPermitidas())

    expect(result.current).toEqual([])
  })

  it("um role que libera só Cores mostra só Cores", () => {
    const equipe = useEquipe.getState()
    useEquipe.setState({
      roles: equipe.roles.map((role) =>
        role.id === "caixa" ? { ...role, permissoes: { "config:cores": ["ver"] } } : role,
      ),
    })
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useSecoesPermitidas())

    expect(result.current.map((secao) => secao.id)).toEqual(["cores"])
  })
})

describe("useEditaAlgumaConfig", () => {
  it("o Dono edita alguma seção de Configurações", () => {
    const { result } = renderHook(() => useEditaAlgumaConfig())

    expect(result.current).toBe(true)
  })

  it("o Caixa não edita nenhuma", () => {
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useEditaAlgumaConfig())

    expect(result.current).toBe(false)
  })

  it("quem só vê as seções não edita nenhuma", () => {
    const equipe = useEquipe.getState()
    useEquipe.setState({
      roles: equipe.roles.map((role) =>
        role.id === "caixa"
          ? { ...role, permissoes: { "config:cores": ["ver"], "config:loja": ["ver"] } }
          : role,
      ),
    })
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useEditaAlgumaConfig())

    expect(result.current).toBe(false)
  })

  it("editar uma única seção basta", () => {
    const equipe = useEquipe.getState()
    useEquipe.setState({
      roles: equipe.roles.map((role) =>
        role.id === "caixa" ? { ...role, permissoes: { "config:cores": ["ver", "editar"] } } : role,
      ),
    })
    useUsuarioAtual.getState().escolher("pizzaria-caixa")

    const { result } = renderHook(() => useEditaAlgumaConfig())

    expect(result.current).toBe(true)
  })
})

describe("useTelaAtual", () => {
  it("devolve a tela do provedor", () => {
    const { result } = renderHook(() => useTelaAtual(), { wrapper: NaTelaDaFila })

    expect(result.current).toBe("fila")
  })

  it("fora de uma tela, devolve nulo", () => {
    const { result } = renderHook(() => useTelaAtual())

    expect(result.current).toBeNull()
  })
})
