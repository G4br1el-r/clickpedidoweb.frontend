import type {
  FormaPagamento,
  MotivoCancelamento,
  OrigemPedido,
  Pedido,
  StatusPedido,
  TipoPedido,
} from "../dados/tipos"
import { contarComOsOutrosFiltros } from "../filtros/facetas"
import { telefoneDoCliente } from "./dashboard/clientes"
import { ehValido } from "./dashboard/comum"

/** O motivo no filtro: o cancelado sem motivo aparece como "Não informado". */
export type MotivoDoFiltro = MotivoCancelamento | "nao-informado"

/** O motivo do pedido cancelado, ou "nao-informado"; o que não foi cancelado não tem. */
export const motivoDoPedido = (pedido: Pedido): MotivoDoFiltro | undefined =>
  pedido.status === "cancelado" ? (pedido.motivoCancelamento ?? "nao-informado") : undefined

export type FiltrosLista = {
  busca?: string
  status?: StatusPedido[]
  tipos?: TipoPedido[]
  pagamentos?: FormaPagamento[]
  origens?: OrigemPedido[]
  /** Telefones do cliente, só os dígitos com DDD. */
  clientes?: string[]
  motivos?: MotivoDoFiltro[]
  /** Nomes de bairro da entrega; a comparação ignora acento e maiúsculas. */
  bairros?: string[]
  /** Ids de motoboy, ou `SEM_MOTOBOY` para as entregas sem ninguém anotado. */
  motoboys?: string[]
}

/** No filtro de motoboy: a entrega que não tem motoboy anotado. */
export const SEM_MOTOBOY = "sem-motoboy"

/** O motoboy do pedido no filtro: o id, `SEM_MOTOBOY` na entrega sem ninguém, nada fora da entrega. */
export const motoboyDoPedido = (pedido: Pedido) =>
  pedido.tipo === "entrega" ? (pedido.motoboyId ?? SEM_MOTOBOY) : undefined

/** Minúsculas e sem acento: "João" acha "joao". */
export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

function combinaBusca(pedido: Pedido, busca: string) {
  const texto = normalizar(busca).trim()
  if (!texto) return true
  const digitos = busca.replace(/\D/g, "")
  if (digitos && String(pedido.numero) === digitos.replace(/^0+/, "")) return true
  // Telefone a partir de 4 dígitos, para "12" não achar todo mundo.
  if (digitos.length >= 4 && pedido.cliente.telefone.includes(digitos)) return true
  return (
    normalizar(pedido.cliente.nome).includes(texto) ||
    pedido.itens.some((item) => normalizar(item.nome).includes(texto))
  )
}

const aceita = <T>(lista: T[] | undefined, valor: T) => !lista?.length || lista.includes(valor)

/**
 * Busca (número, cliente, telefone ou item) combinada com os filtros de status, canal,
 * pagamento, origem, cliente, motivo do cancelamento, bairro e motoboy.
 */
export function filtrarPedidos(
  pedidos: Pedido[],
  {
    busca = "",
    status,
    tipos,
    pagamentos,
    origens,
    clientes,
    motivos,
    bairros,
    motoboys,
  }: FiltrosLista,
) {
  const bairrosNormais = bairros?.map((bairro) => normalizar(bairro).trim())
  return pedidos.filter(
    (pedido) =>
      aceita(status, pedido.status) &&
      aceita(tipos, pedido.tipo) &&
      aceita(pagamentos, pedido.pagamento) &&
      aceita(origens, pedido.origem) &&
      (!clientes?.length || clientes.includes(telefoneDoCliente(pedido.cliente.telefone) ?? "")) &&
      (!motivos?.length || motivos.includes(motivoDoPedido(pedido) as MotivoDoFiltro)) &&
      (!bairrosNormais?.length ||
        bairrosNormais.includes(normalizar(pedido.endereco?.bairro ?? "").trim())) &&
      (!motoboys?.length || motoboys.includes(motoboyDoPedido(pedido) ?? "")) &&
      combinaBusca(pedido, busca),
  )
}

type CampoFacetado = Exclude<keyof FiltrosLista, "busca">

const VALOR_DA_FACETA: Record<CampoFacetado, (pedido: Pedido) => string | undefined> = {
  status: (pedido) => pedido.status,
  tipos: (pedido) => pedido.tipo,
  pagamentos: (pedido) => pedido.pagamento,
  origens: (pedido) => pedido.origem,
  motivos: motivoDoPedido,
  bairros: (pedido) => pedido.endereco?.bairro,
  motoboys: motoboyDoPedido,
  clientes: (pedido) => telefoneDoCliente(pedido.cliente.telefone) ?? undefined,
}

export function facetasDosPedidos(
  pedidos: readonly Pedido[],
  filtros: FiltrosLista,
): Record<CampoFacetado, Map<string, number>> {
  const filtrar = (lista: readonly Pedido[], valores: FiltrosLista) =>
    filtrarPedidos([...lista], valores)
  const contar = (campo: CampoFacetado) =>
    contarComOsOutrosFiltros(pedidos, filtros, campo, filtrar, VALOR_DA_FACETA[campo])
  return {
    status: contar("status"),
    tipos: contar("tipos"),
    pagamentos: contar("pagamentos"),
    origens: contar("origens"),
    motivos: contar("motivos"),
    bairros: contar("bairros"),
    motoboys: contar("motoboys"),
    clientes: contar("clientes"),
  }
}

/** Quantos pedidos a lista tem e quanto somam as vendas válidas. */
export function totaisDaLista(pedidos: Pedido[]) {
  const validos = pedidos.filter(ehValido)
  return {
    pedidos: pedidos.length,
    validos: validos.length,
    faturamento: Math.round(validos.reduce((soma, pedido) => soma + pedido.total, 0) * 100) / 100,
  }
}
