const TOLERANCIA_DE_SUBPIXEL_PX = 1

export function temMaisAbaixo({
  scrollTop,
  clientHeight,
  scrollHeight,
}: {
  scrollTop: number
  clientHeight: number
  scrollHeight: number
}): boolean {
  return scrollHeight - scrollTop - clientHeight > TOLERANCIA_DE_SUBPIXEL_PX
}
