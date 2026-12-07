import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import type { Escopo } from "./escopo"
import type { Filial } from "./tipos"

export function filiaisDaLoja(filiais: Filial[], lojaId: SegmentoPainelId): Filial[] {
  return filiais.filter((filial) => filial.lojaId === lojaId).sort((a, b) => a.ordem - b.ordem)
}

export function segmentosEmEscopo(escopo: Escopo): SegmentoPainelId[] {
  return [...new Set(escopo.emEscopo.map((filial) => filial.segmento))]
}

export function segmentoEfetivo(
  escopo: Escopo,
  segmentoDaLoja: SegmentoPainelId,
): SegmentoPainelId {
  return escopo.ativa?.segmento ?? segmentoDaLoja
}
