export type Celula = { linha: number; coluna: number }

const DA_MESMA_LINHA = (a: Celula, b: Celula) => a.linha === b.linha
const DA_MESMA_COLUNA = (a: Celula, b: Celula) => a.coluna === b.coluna

function ordenar(celulas: Celula[], por: "linha" | "coluna") {
  return [...celulas].sort((a, b) => a[por] - b[por])
}

export function vizinhaDaCelula(
  habilitadas: readonly Celula[],
  atual: Celula,
  tecla: string,
): Celula | null {
  const daLinha = ordenar(
    habilitadas.filter((celula) => DA_MESMA_LINHA(celula, atual)),
    "coluna",
  )
  const daColuna = ordenar(
    habilitadas.filter((celula) => DA_MESMA_COLUNA(celula, atual)),
    "linha",
  )
  switch (tecla) {
    case "ArrowRight":
      return daLinha.find((celula) => celula.coluna > atual.coluna) ?? null
    case "ArrowLeft":
      return daLinha.findLast((celula) => celula.coluna < atual.coluna) ?? null
    case "ArrowDown":
      return daColuna.find((celula) => celula.linha > atual.linha) ?? null
    case "ArrowUp":
      return daColuna.findLast((celula) => celula.linha < atual.linha) ?? null
    case "Home":
      return daLinha[0] ?? null
    case "End":
      return daLinha.at(-1) ?? null
    default:
      return null
  }
}
