import {
  type InfoModulo,
  type ModuloId,
  menuDo,
  type SegmentoPainelId,
} from "@/lib/admin/segmentos-painel"
import { pode } from "./permissoes"
import type { Permissoes } from "./tipos"

export function primeiraTelaPermitida(
  permissoes: Permissoes,
  segmentos: readonly SegmentoPainelId[],
): InfoModulo | null {
  for (const { itens } of menuDo(segmentos)) {
    const tela = itens.find((item) => pode(permissoes, item.id, "ver"))
    if (tela) return tela
  }
  return null
}

export function destinoDoRedirecionamento(
  modulo: ModuloId,
  permissoes: Permissoes,
  segmentos: readonly SegmentoPainelId[],
): InfoModulo | null {
  if (modulo !== "visao-geral" || pode(permissoes, modulo, "ver")) return null
  return primeiraTelaPermitida(permissoes, segmentos)
}
