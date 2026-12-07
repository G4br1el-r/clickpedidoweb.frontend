import type { Filial, FilialId } from "./tipos"

export type GrupoDeFilial<T> = { filial: Filial; itens: T[] }

export function agruparPorFilial<T extends { filialId?: FilialId }>(
  itens: T[],
  filiais: Filial[],
): GrupoDeFilial<T>[] {
  return filiais
    .map((filial) => ({ filial, itens: itens.filter((item) => item.filialId === filial.id) }))
    .filter((grupo) => grupo.itens.length > 0)
}
