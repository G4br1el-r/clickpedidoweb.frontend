import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { useEquipe } from "@/lib/acesso/equipe"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useEscopoCarregado } from "./escopo-carregado"
import { useFilialAtual } from "./filial-atual"
import { useSegmentoAtual } from "./segmento-atual"
import { useUsuarioAtual } from "./usuario-atual"

function reiniciar() {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.setState(useRegistroDeFiliais.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
}

function lerTudo() {
  useSegmentoAtual.setState({ hidratado: true })
  useFilialAtual.setState({ hidratado: true })
  useRegistroDeFiliais.setState({ hidratado: true })
  useEquipe.setState({ hidratado: true })
  useUsuarioAtual.setState({ hidratado: true })
}

beforeEach(reiniciar)

describe("useEscopoCarregado", () => {
  it("antes de ler o que está salvo, não está pronto", () => {
    const { result } = renderHook(() => useEscopoCarregado())

    expect(result.current).toBe(false)
  })

  it("com um só armazenamento faltando, continua não pronto", () => {
    useSegmentoAtual.setState({ hidratado: true })
    useFilialAtual.setState({ hidratado: true })
    useRegistroDeFiliais.setState({ hidratado: true })
    useEquipe.setState({ hidratado: true })

    const { result } = renderHook(() => useEscopoCarregado())

    expect(result.current).toBe(false)
  })

  it("com todos lidos, fica pronto", () => {
    const { result } = renderHook(() => useEscopoCarregado())

    act(lerTudo)

    expect(result.current).toBe(true)
  })
})
