import { useSyncExternalStore } from "react"

export function useConsultaDeTela(consulta: string) {
  return useSyncExternalStore(
    (aoMudar) => {
      const lista = window.matchMedia(consulta)
      lista.addEventListener("change", aoMudar)
      return () => lista.removeEventListener("change", aoMudar)
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  )
}
