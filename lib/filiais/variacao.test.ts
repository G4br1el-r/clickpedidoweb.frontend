import { describe, expect, it } from "vitest"
import { VARIACAO_PADRAO, variacaoDaPosicao } from "./variacao"

describe("variacaoDaPosicao", () => {
  it("a matriz, primeira da loja, usa a variação padrão", () => {
    expect(variacaoDaPosicao(0)).toEqual(VARIACAO_PADRAO)
    expect(VARIACAO_PADRAO).toEqual({ sal: 0, volume: 1 })
  })

  it("a segunda filial tem outra semente e movimento menor", () => {
    expect(variacaoDaPosicao(1)).toEqual({ sal: 1, volume: 0.7 })
  })

  it("a terceira tem o menor movimento", () => {
    expect(variacaoDaPosicao(2)).toEqual({ sal: 2, volume: 0.5 })
  })

  it("da quarta em diante o movimento não cai mais, mas a semente continua mudando", () => {
    expect(variacaoDaPosicao(3)).toEqual({ sal: 3, volume: 0.5 })
    expect(variacaoDaPosicao(5)).toEqual({ sal: 5, volume: 0.5 })
  })
})
