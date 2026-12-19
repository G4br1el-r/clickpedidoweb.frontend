export function contarComOsOutrosFiltros<T, F extends object>(
  itens: readonly T[],
  filtros: F,
  campo: keyof F,
  filtrar: (itens: readonly T[], filtros: F) => T[],
  valorDe: (item: T) => string | undefined,
): Map<string, number> {
  const contagem = new Map<string, number>()
  for (const item of filtrar(itens, { ...filtros, [campo]: undefined })) {
    const valor = valorDe(item)
    if (valor !== undefined) contagem.set(valor, (contagem.get(valor) ?? 0) + 1)
  }
  return contagem
}
