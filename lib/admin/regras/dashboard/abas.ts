import {
  type SegmentoPainelId,
  temAlgumModulo,
  temModulo,
  temRecurso,
} from "../../segmentos-painel"

export type AbaId =
  | "resumo"
  | "vendas"
  | "produtos"
  | "clientes"
  | "operacao"
  | "entrega"
  | "financeiro"
  | "agenda"
  | "farmacia"
  | "pesagem"
export type InfoAba = { id: AbaId; titulo: string }

export type ContextoDasAbas = {
  consolidado: boolean
  segmentos: readonly SegmentoPainelId[]
  permitida?: (aba: AbaId) => boolean
}

type RegraDaAba = {
  doSegmento?: (segmento: SegmentoPainelId) => boolean
  consolidada?: (segmentos: readonly SegmentoPainelId[]) => boolean
}

const ABAS: readonly (InfoAba & RegraDaAba)[] = [
  { id: "resumo", titulo: "Resumo" },
  { id: "vendas", titulo: "Vendas" },
  { id: "produtos", titulo: "Produtos" },
  { id: "clientes", titulo: "Clientes" },
  { id: "operacao", titulo: "Operação" },
  {
    id: "entrega",
    titulo: "Entrega",
    doSegmento: (segmento) => temModulo(segmento, "motoboys"),
    consolidada: (segmentos) => temAlgumModulo(segmentos, "motoboys"),
  },
  { id: "financeiro", titulo: "Financeiro" },
  {
    id: "agenda",
    titulo: "Agenda",
    doSegmento: (segmento) => temModulo(segmento, "agendamentos"),
    consolidada: () => false,
  },
  {
    id: "farmacia",
    titulo: "Farmácia",
    doSegmento: (segmento) => temModulo(segmento, "receitas"),
    consolidada: () => false,
  },
  {
    id: "pesagem",
    titulo: "Pesagem",
    doSegmento: (segmento) => temRecurso(segmento, "pagarAposPesagem"),
    consolidada: () => false,
  },
]

export const ABAS_DO_DASHBOARD: readonly InfoAba[] = ABAS.map(({ id, titulo }) => ({ id, titulo }))

export function abasDo(segmento: SegmentoPainelId, contexto?: ContextoDasAbas): readonly InfoAba[] {
  return ABAS.filter((aba) => {
    if (contexto?.permitida && !contexto.permitida(aba.id)) return false
    if (contexto?.consolidado) return !aba.consolidada || aba.consolidada(contexto.segmentos)
    return !aba.doSegmento || aba.doSegmento(segmento)
  }).map(({ id, titulo }) => ({ id, titulo }))
}

export function abaEscolhida(
  valor: string | null,
  segmento: SegmentoPainelId,
  contexto?: ContextoDasAbas,
): AbaId {
  const abas = abasDo(segmento, contexto)
  return abas.find((aba) => aba.id === valor)?.id ?? abas[0]?.id ?? "resumo"
}

const TECLAS_DAS_ABAS = /^[1-9]$/

export function abaDaTecla(tecla: string, abas: readonly InfoAba[]): AbaId | null {
  if (!TECLAS_DAS_ABAS.test(tecla)) return null
  return abas[Number(tecla) - 1]?.id ?? null
}
