import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"

export type FilialId = string

export type ModoDeFilial = "variacao" | "proprio"

export type Filial = {
  id: FilialId
  lojaId: SegmentoPainelId
  nome: string
  modo: ModoDeFilial
  segmento: SegmentoPainelId
  ativa: boolean
  ordem: number
  endereco: string
  telefone: string
  produtosOcultos: string[]
  modelo?: string
}

export type ComFilial<T> = T & { filialId: FilialId }
