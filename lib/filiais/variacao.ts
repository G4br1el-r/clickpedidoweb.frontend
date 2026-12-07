export type VariacaoDaFilial = { sal: number; volume: number }

export const VARIACAO_PADRAO: VariacaoDaFilial = { sal: 0, volume: 1 }

const VOLUME_POR_POSICAO = [1, 0.7, 0.5]
const POSICAO_DO_ULTIMO_VOLUME = VOLUME_POR_POSICAO.length - 1

export function variacaoDaPosicao(posicao: number): VariacaoDaFilial {
  return {
    sal: posicao,
    volume: VOLUME_POR_POSICAO[Math.min(posicao, POSICAO_DO_ULTIMO_VOLUME)],
  }
}
