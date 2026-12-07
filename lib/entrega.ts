import { emReais } from "./formato"
import type { BairroEntrega } from "./tipos"

export function faixaDaEntrega(bairros: BairroEntrega[]): string | null {
  if (bairros.length === 0) return null
  const taxas = bairros.map(({ taxa }) => taxa)
  const menor = Math.min(...taxas)
  const maior = Math.max(...taxas)
  if (maior === 0) return "Grátis"
  if (menor === maior) return emReais(menor)
  return `${emReais(menor)} a ${emReais(maior)}, conforme o bairro`
}
