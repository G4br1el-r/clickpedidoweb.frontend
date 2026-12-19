import { isSameDay } from "date-fns"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import type { ItemPedido, Pedido, StatusPedido } from "../dados/tipos"
import { maisAntigoPrimeiro, prontoAindaNaTela, SEGUNDOS_DOS_PRONTOS_PADRAO } from "./exibicao"
import type { Urgencia } from "./fila"

export type FiltroCozinha = "todos" | "mesas" | "entrega" | "retirada"

export type ColunaCozinha = {
  id: "afazer" | "preparando" | "prontos"
  titulo: string
  status: StatusPedido
  pedidos: Pedido[]
}

const rodadaDo = (item: ItemPedido) => item.rodada ?? 1

/**
 * O que a cozinha prepara. Na comanda, só a última rodada enviada é nova; as
 * anteriores já foram servidas e aparecem apagadas. Item sem cozinha (bebida
 * lançada direto na mesa) não aparece.
 */
export function itensDaCozinha(pedido: Pedido): { atuais: ItemPedido[]; anteriores: ItemPedido[] } {
  const daCozinha = pedido.itens.filter((item) => item.vaiParaCozinha ?? pedido.enviarParaCozinha)
  const ultima = Math.max(0, ...daCozinha.map(rodadaDo))
  return {
    atuais: daCozinha.filter((item) => rodadaDo(item) === ultima),
    anteriores: daCozinha.filter((item) => rodadaDo(item) !== ultima),
  }
}

/**
 * A cozinha já preparou (ou está preparando) o item: ele foi para a cozinha e a comanda
 * está em preparo ou pronta. Tirar ou diminuir esse item pede confirmação.
 */
export const cozinhaJaPreparou = (comanda: Pedido, item: ItemPedido) =>
  (item.vaiParaCozinha ?? comanda.enviarParaCozinha) &&
  (comanda.status === "em-preparo" || comanda.status === "pronto")

function chaveDaRodada(pedido: Pedido): string | null {
  const [primeiro] = itensDaCozinha(pedido).atuais
  return primeiro ? `${chaveDaLinha(pedido)}:${rodadaDo(primeiro)}` : null
}

export const rodadasNaCozinha = (pedidos: Pedido[]): Set<string> =>
  new Set(pedidos.map(chaveDaRodada).filter((chave) => chave !== null))

/** Rodadas que chegaram desde a última leitura: pedido novo ou mais itens numa comanda. */
export function rodadasNovas(conhecidas: ReadonlySet<string>, pedidos: Pedido[]): string[] {
  return pedidos
    .filter((pedido) => pedido.status === "recebido")
    .map(chaveDaRodada)
    .filter((chave) => chave !== null && !conhecidas.has(chave)) as string[]
}

/** Quando a rodada atual chegou à cozinha: o lançamento do garçom ou a criação do pedido. */
export function chegada(pedido: Pedido): number {
  const lancado = itensDaCozinha(pedido).atuais.find((item) => item.lancadoEm)?.lancadoEm
  return Date.parse(lancado ?? pedido.criadoEm)
}

export const minutosNaCozinha = (pedido: Pedido, agora: Date) =>
  Math.floor((agora.getTime() - chegada(pedido)) / 60_000)

/** Há quantos minutos o preparo começou; só existe para o pedido que está em preparo. */
export function minutosEmPreparo(pedido: Pedido, agora: Date): number | null {
  if (pedido.status !== "em-preparo") return null
  const inicio = pedido.historico.findLast((etapa) => etapa.status === "em-preparo")?.em
  return Math.max(
    0,
    Math.floor((agora.getTime() - Date.parse(inicio ?? pedido.atualizadoEm)) / 60_000),
  )
}

/** Âmbar a partir de 15 minutos e vermelho a partir de 25, contando da chegada da rodada. */
export function urgenciaNaCozinha(pedido: Pedido, agora: Date): Urgencia {
  const minutos = minutosNaCozinha(pedido, agora)
  if (minutos >= 25) return "atrasado"
  if (minutos >= 15) return "atencao"
  return "normal"
}

const PASSA_NO_FILTRO: Record<FiltroCozinha, (pedido: Pedido) => boolean> = {
  todos: () => true,
  mesas: (pedido) => pedido.tipo === "mesa",
  entrega: (pedido) => pedido.tipo === "entrega",
  retirada: (pedido) => pedido.tipo === "retirada",
}

/**
 * Quadro da cozinha. Fica de fora o salão (atendimento), o que não tem nada a
 * preparar e o pronto há mais do tempo escolhido: dali em diante, entrega e retirada
 * seguem pela Fila e a mesa fecha em Mesas.
 */
export function colunasDaCozinha(
  pedidos: Pedido[],
  filtro: FiltroCozinha,
  agora: Date,
  segundosDosProntos = SEGUNDOS_DOS_PRONTOS_PADRAO,
): ColunaCozinha[] {
  const naCozinha = pedidos.filter(
    (pedido) =>
      pedido.tipo !== "atendimento" &&
      PASSA_NO_FILTRO[filtro](pedido) &&
      itensDaCozinha(pedido).atuais.length > 0,
  )
  const com = (status: StatusPedido) =>
    naCozinha.filter((pedido) => pedido.status === status).sort((a, b) => chegada(a) - chegada(b))
  const recente = (pedido: Pedido) =>
    prontoAindaNaTela(pedido.atualizadoEm, agora, segundosDosProntos)

  return [
    { id: "afazer", titulo: "A fazer", status: "recebido", pedidos: com("recebido") },
    { id: "preparando", titulo: "Preparando", status: "em-preparo", pedidos: com("em-preparo") },
    { id: "prontos", titulo: "Prontos", status: "pronto", pedidos: com("pronto").filter(recente) },
  ]
}

/** As colunas numa lista só, do que chegou primeiro ao último. */
export const listaDaCozinha = (colunas: ColunaCozinha[]): Pedido[] =>
  maisAntigoPrimeiro(
    colunas.flatMap((coluna) => coluna.pedidos),
    chegada,
  )

const passouPelaCozinha = (pedido: Pedido) =>
  pedido.tipo !== "atendimento" && itensDaCozinha(pedido).atuais.length > 0

const ENCERRADOS: StatusPedido[] = ["concluido", "cancelado"]

/** Tudo que passou pela cozinha hoje: o que anda no quadro e o que já se encerrou, do mais novo ao mais antigo. */
export function pedidosDaCozinhaDeHoje(pedidos: Pedido[], agora: Date): Pedido[] {
  const unicos = [...new Map(pedidos.map((pedido) => [chaveDaLinha(pedido), pedido])).values()]
  return unicos
    .filter(
      (pedido) =>
        passouPelaCozinha(pedido) &&
        (!ENCERRADOS.includes(pedido.status) || isSameDay(new Date(pedido.atualizadoEm), agora)),
    )
    .sort((a, b) => Date.parse(b.criadoEm) - Date.parse(a.criadoEm))
}

export type KpiDaCozinha = { status: StatusPedido; titulo: string; total: number }

/** Um número por coluna do quadro e o que a cozinha entregou hoje. */
export function kpisDaCozinha(
  colunas: ColunaCozinha[],
  doDia: Pedido[],
  agora: Date,
): KpiDaCozinha[] {
  const concluidos = pedidosDaCozinhaDeHoje(doDia, agora).filter(
    (pedido) => pedido.status === "concluido",
  )
  return [
    ...colunas.map(({ status, titulo, pedidos }) => ({ status, titulo, total: pedidos.length })),
    { status: "concluido", titulo: "Concluídos hoje", total: concluidos.length },
  ]
}
