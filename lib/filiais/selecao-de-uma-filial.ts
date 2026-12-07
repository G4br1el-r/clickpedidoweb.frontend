import { chaveDaLinha } from "./chave-de-linha"
import type { FilialId } from "./tipos"

type Linha = { id: string | number; filialId?: FilialId }

export function filialDoLote(linhas: Linha[], marcados: ReadonlySet<string>): FilialId | undefined {
  return linhas.find((linha) => marcados.has(chaveDaLinha(linha)))?.filialId
}

export function linhaBloqueadaPeloLote(
  linhas: Linha[],
  marcados: ReadonlySet<string>,
  linha: Linha,
): boolean {
  const filial = filialDoLote(linhas, marcados)
  return filial !== undefined && filial !== linha.filialId
}

export function linhasDoLote<T extends Linha>(linhas: T[], marcados: ReadonlySet<string>): T[] {
  const filial = filialDoLote(linhas, marcados) ?? linhas[0]?.filialId
  return linhas.filter((linha) => linha.filialId === filial)
}

export function selecionadosDoLote<T extends Linha>(
  linhas: T[],
  marcados: ReadonlySet<string>,
): T[] {
  return linhasDoLote(linhas, marcados).filter((linha) => marcados.has(chaveDaLinha(linha)))
}
