const DURACAO_PADRAO_MS = 8

export function vibrar(duracao = DURACAO_PADRAO_MS) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  try {
    navigator.vibrate(duracao)
  } catch {
    return
  }
}
