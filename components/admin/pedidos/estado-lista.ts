"use client"

import {
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs"
import {
  ORDEM_CANAIS,
  ORDEM_MOTIVOS,
  ORDEM_ORIGENS,
  ORDEM_PAGAMENTOS,
  ORDEM_STATUS,
} from "@/lib/admin/regras/campos-filtro-pedidos"
import type { FilialId } from "@/lib/filiais/tipos"

const STATUS = ORDEM_STATUS
const TIPOS = ORDEM_CANAIS
const PAGAMENTOS = ORDEM_PAGAMENTOS
const ORIGENS = ORDEM_ORIGENS
const MOTIVOS = ORDEM_MOTIVOS
const COLUNAS = ["numero", "criadoEm", "total"] as const
export type ColunaOrdenavel = (typeof COLUNAS)[number]

/** Filtros, ordem e página da lista de pedidos, no endereço da página. */
export const PARAMETROS_LISTA = {
  busca: parseAsString.withDefault(""),
  status: parseAsArrayOf(parseAsStringLiteral(STATUS)).withDefault([]),
  canal: parseAsArrayOf(parseAsStringLiteral(TIPOS)).withDefault([]),
  pagamento: parseAsArrayOf(parseAsStringLiteral(PAGAMENTOS)).withDefault([]),
  /** Só pelo endereço (vem dos gráficos da visão geral): aparece como etiqueta removível. */
  origem: parseAsArrayOf(parseAsStringLiteral(ORIGENS)).withDefault([]),
  /** Telefones do cliente (só dígitos), vindos da aba Clientes. Etiqueta removível. */
  cliente: parseAsArrayOf(parseAsString).withDefault([]),
  /** Motivos de cancelamento, vindos da aba Operação. Etiqueta removível. */
  motivo: parseAsArrayOf(parseAsStringLiteral(MOTIVOS)).withDefault([]),
  /** Bairros da entrega, vindos da aba Entrega. Etiqueta removível. */
  bairro: parseAsArrayOf(parseAsString).withDefault([]),
  /** Ids de motoboy (ou "sem-motoboy"), vindos da aba Entrega. Etiqueta removível. */
  motoboy: parseAsArrayOf(parseAsString).withDefault([]),
  ordem: parseAsStringLiteral(COLUNAS).withDefault("criadoEm"),
  crescente: parseAsStringLiteral(["sim"] as const),
  pagina: parseAsInteger.withDefault(1),
}

export function useEstadoLista() {
  return useQueryStates(PARAMETROS_LISTA)
}

export type PedidoAberto = { id: number; filialId?: FilialId }

const PARAMETROS_PEDIDO_ABERTO = {
  pedido: parseAsInteger,
  filial: parseAsString,
}

export function usePedidoAberto() {
  const [estado, setEstado] = useQueryStates(PARAMETROS_PEDIDO_ABERTO, {
    history: "push",
  })
  const aberto: PedidoAberto | null =
    estado.pedido === null
      ? null
      : { id: estado.pedido, ...(estado.filial ? { filialId: estado.filial } : {}) }
  const abrir = (alvo: PedidoAberto | null) =>
    setEstado({ pedido: alvo?.id ?? null, filial: alvo?.filialId ?? null })
  return [aberto, abrir] as const
}
