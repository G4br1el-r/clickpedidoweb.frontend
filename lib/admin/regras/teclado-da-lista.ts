import { JANELA_DO_ATALHO_EM_MS } from "../atalhos"

export type AcaoDaLista = "proximo" | "anterior" | "marcar" | "abrir" | "avancar" | "filtros"

const ACOES: Readonly<Record<string, AcaoDaLista>> = {
  j: "proximo",
  k: "anterior",
  x: "marcar",
  enter: "abrir",
  a: "avancar",
  f: "filtros",
}

export function acaoDaTecla({
  tecla,
  agora,
  gApertadoEm,
}: {
  tecla: string
  agora: number
  gApertadoEm: number | null
}): AcaoDaLista | null {
  if (gApertadoEm !== null && agora - gApertadoEm <= JANELA_DO_ATALHO_EM_MS) return null
  return ACOES[tecla.toLowerCase()] ?? null
}

export function linhaVizinha(
  atual: number | null,
  total: number,
  direcao: "proximo" | "anterior",
): number | null {
  if (total === 0) return null
  const ultima = total - 1
  if (atual === null) return direcao === "proximo" ? 0 : ultima
  return direcao === "proximo" ? Math.min(atual + 1, ultima) : Math.max(atual - 1, 0)
}

export const AJUDA_DA_LISTA_DE_PEDIDOS: readonly { teclas: string; descricao: string }[] = [
  { teclas: "j k", descricao: "Descer e subir na lista" },
  { teclas: "Enter", descricao: "Abrir o pedido escolhido" },
  { teclas: "x", descricao: "Marcar o pedido escolhido" },
  { teclas: "a", descricao: "Avançar o pedido escolhido" },
  { teclas: "f", descricao: "Abrir os filtros" },
]
