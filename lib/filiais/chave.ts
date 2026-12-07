import type { Filial } from "./tipos"

const POSICAO_DA_MATRIZ = 0

export function posicaoDaFilial(filial: Filial, filiaisDaLoja: Filial[]): number {
  const ordenadas = [...filiaisDaLoja].sort((a, b) => a.ordem - b.ordem)
  return Math.max(
    POSICAO_DA_MATRIZ,
    ordenadas.findIndex((item) => item.id === filial.id),
  )
}

export function ehMatriz(filial: Filial, filiaisDaLoja: Filial[]): boolean {
  return posicaoDaFilial(filial, filiaisDaLoja) === POSICAO_DA_MATRIZ
}

export function chaveDaBase(filial: Filial, filiaisDaLoja: Filial[]): string {
  return ehMatriz(filial, filiaisDaLoja) ? filial.lojaId : filial.id
}
