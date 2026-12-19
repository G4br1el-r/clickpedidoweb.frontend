import { screen, within } from "@testing-library/react"

const ESPERA_PADRAO_EM_MS = 8000

export async function colunaDoQuadro(nome: string, timeout = ESPERA_PADRAO_EM_MS) {
  return within(await screen.findByRole("region", { name: new RegExp(`^${nome}`) }, { timeout }))
}
