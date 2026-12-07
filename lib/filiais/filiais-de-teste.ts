import { SEGMENTOS_PAINEL } from "@/lib/admin/segmentos-painel"
import { filialDeTeste } from "./filial-de-teste"
import type { Filial } from "./tipos"

export const FILIAIS_UMA_POR_LOJA: Filial[] = SEGMENTOS_PAINEL.map((segmento) =>
  filialDeTeste(segmento.id, { lojaId: segmento.id, segmento: segmento.id, nome: segmento.loja }),
)
