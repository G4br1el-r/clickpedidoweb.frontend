import type { TargetAndTransition, Variants } from "motion/react"

export const CURVA_SAIDA = [0.23, 1, 0.32, 1] as const
export const CURVA_TELA = [0.77, 0, 0.175, 1] as const

const DESLOCAMENTO = 24

export function variantesDoPasso(reduzido: boolean): Variants {
  if (reduzido) {
    return {
      entrar: () => ({ opacity: 0 }),
      parado: { opacity: 1, transition: { duration: 0.2 } },
      sair: () => ({ opacity: 0, transition: { duration: 0.12 } }),
    }
  }
  return {
    entrar: (direcao: number) => ({
      opacity: 0,
      x: direcao * DESLOCAMENTO,
    }),
    parado: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.22, ease: CURVA_SAIDA },
    },
    sair: (direcao: number) => ({
      opacity: 0,
      x: direcao * -DESLOCAMENTO,
      transition: { duration: 0.1, ease: CURVA_SAIDA },
    }),
  }
}

export function retornoDeErro(reduzido: boolean): TargetAndTransition {
  if (reduzido) return { opacity: [1, 0.6, 1], transition: { duration: 0.24 } }
  return { x: [0, -4, 4, -2, 0], transition: { duration: 0.26, ease: "easeOut" } }
}
