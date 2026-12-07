import type { FilialId } from "./tipos"

export function semFilial<T extends { filialId?: FilialId }>(item: T): Omit<T, "filialId"> {
  const { filialId: _filialId, ...resto } = item
  return resto
}
