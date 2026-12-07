export function chaveDaLinha({ id, filialId }: { id: string | number; filialId?: string }) {
  return `${filialId ?? ""}:${id}`
}
