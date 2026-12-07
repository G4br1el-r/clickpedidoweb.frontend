import { emReais } from "./formato"
import { lojaAtual } from "./loja-atual"
import type { Pedido } from "./sacola"
import { type SegmentoId, textosDoSegmento } from "./segmentos"

const VALIDADE_PIX_MS = 30 * 60 * 1000

const SIMULACAO = {
  pagamentoPix: 14,
  pagamentoCartao: 5,
  etapas: [0, 6, 16, 28],
}

export type EtapaPedido = { titulo: string; texto: string }

const ETAPA_ENTREGA = 2
const ETAPA_FINAL = 3

export function etapasDoPedido(
  tipo: Pedido["tipo"],
  segmento: SegmentoId,
  agendado = false,
): EtapaPedido[] {
  const textos = textosDoSegmento(segmento)
  if (segmento === "salao" && agendado) {
    return [
      { titulo: "Agendado", texto: "Seu horário está reservado." },
      { titulo: "Confirmado", texto: textos.preparo },
      { titulo: "Em atendimento", texto: "Seu atendimento está em andamento." },
      { titulo: "Concluído", texto: textos.fim },
    ]
  }
  const retirada = tipo === "retirada"
  return [
    { titulo: "Pedido recebido", texto: "A loja já viu seu pedido." },
    { titulo: textos.preparoCurto.titulo, texto: textos.preparo },
    retirada
      ? { titulo: "Pronto para retirar", texto: "Pode vir buscar no balcão." }
      : { titulo: "Saiu para entrega", texto: "O entregador está a caminho." },
    {
      titulo: retirada ? "Retirado" : "Entregue",
      texto: textos.fim,
    },
  ]
}

const FRACOES_DAS_ETAPAS = [0, 0.1, 0.55, 1]
const MS_POR_MINUTO = 60_000
const TEMPO_PADRAO_MIN = [30, 45]

function minutosDaLoja(tipo: Pedido["tipo"]) {
  const loja = lojaAtual()
  const tempo = tipo === "retirada" ? loja.retirada.tempo : loja.entrega.tempo
  const [minimo, maximo] = tempo.match(/\d+/g)?.map(Number) ?? TEMPO_PADRAO_MIN
  return { minimo, maximo: maximo ?? minimo }
}

export function horariosDasEtapas(tipo: Pedido["tipo"], momentos: number[]) {
  const { minimo, maximo } = minutosDaLoja(tipo)
  const duracao = ((minimo + maximo) / 2) * MS_POR_MINUTO
  return FRACOES_DAS_ETAPAS.map((fracao) => Math.round(momentos[0] + duracao * fracao))
}

export function etaDaEntrega(
  tipo: Pedido["tipo"],
  situacao: SituacaoPedido,
  agora: number,
): number | null {
  if (tipo === "retirada" || !situacao.pago || situacao.atual !== ETAPA_ENTREGA) return null
  const horarios = horariosDasEtapas(tipo, situacao.momentos)
  const andado = progressoDaRota(situacao, agora)
  const virtual =
    horarios[ETAPA_ENTREGA] + (horarios[ETAPA_FINAL] - horarios[ETAPA_ENTREGA]) * andado
  return Math.max(1, Math.ceil((horarios[ETAPA_FINAL] - virtual) / MS_POR_MINUTO))
}

export function progressoDaRota(situacao: SituacaoPedido, agora: number) {
  const inicio = situacao.momentos[ETAPA_ENTREGA]
  const fim = situacao.momentos[ETAPA_FINAL]
  return Math.min(1, Math.max(0, (agora - inicio) / (fim - inicio)))
}

export function avisoDaEtapa(
  tipo: Pedido["tipo"],
  segmento: SegmentoId,
  indice: number,
  agendado = false,
): string | null {
  const textos = textosDoSegmento(segmento)
  const retirada = tipo === "retirada"
  if (segmento === "salao" && agendado) {
    return (
      [
        null,
        "Seu horário foi confirmado",
        "Seu atendimento começou",
        `Atendimento concluído. ${textos.fimCurto}`,
      ][indice] ?? null
    )
  }
  return (
    [
      null,
      textos.preparo,
      retirada ? "Seu pedido está pronto para retirar" : "Seu pedido saiu para entrega",
      `${retirada ? "Pedido retirado" : "Pedido entregue"}. ${textos.fimCurto}`,
    ][indice] ?? null
  )
}

export const tituloDaAba = (etapa: string, loja: string) => `${etapa} · ${loja}`

export type StatusDoPedido = {
  chave: string
  titulo: string
  texto: string
  situacao: SituacaoPedido
  etapas: EtapaPedido[]
}

export function statusDoPedido(
  pedido: Pedido,
  agora: number,
  segmento: SegmentoId,
): StatusDoPedido {
  const situacao = situacaoDoPedido(pedido, agora)
  const etapas = etapasDoPedido(pedido.tipo, segmento, Boolean(pedido.agendamento))
  if (!situacao.pago) {
    return pedido.pagamento === "pix"
      ? {
          chave: "pix",
          titulo: "Aguardando o Pix",
          texto: "Pague para a loja começar o preparo.",
          situacao,
          etapas,
        }
      : {
          chave: "cartao",
          titulo: "Confirmando o pagamento",
          texto: "Isso leva só alguns segundos.",
          situacao,
          etapas,
        }
  }
  const etapa = etapas[situacao.atual]
  return {
    chave: `etapa-${situacao.atual}`,
    titulo: etapa.titulo,
    texto: etapa.texto,
    situacao,
    etapas,
  }
}

const AVISO_APROVADO = 8

export const horario = (momento: number) =>
  new Date(momento).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })

export function previsaoDoPedido(tipo: Pedido["tipo"], inicio: number) {
  const { minimo, maximo } = minutosDaLoja(tipo)
  return `${horario(inicio + minimo * MS_POR_MINUTO)} – ${horario(inicio + maximo * MS_POR_MINUTO)}`
}

export function codigoPix(pedido: Pedido) {
  const valor = pedido.total.toFixed(2)
  return `00020126580014br.gov.bcb.pix0136demo-clickpedido-${pedido.numero}5204000053039865406${valor}5802BR5913${lojaAtual().nome.slice(0, 13)}6009SAO PAULO62070503***6304DEMO`
}

export function tempoRestantePix(criadoEm: number | undefined, agora: number) {
  const restante = Math.max(0, (criadoEm ?? agora) + VALIDADE_PIX_MS - agora)
  const minutos = String(Math.floor(restante / 60_000)).padStart(2, "0")
  const segundos = String(Math.floor((restante % 60_000) / 1000)).padStart(2, "0")
  return `${minutos}:${segundos}`
}

export function pixExpirado(criadoEm: number | undefined, agora: number) {
  return (criadoEm ?? agora) + VALIDADE_PIX_MS <= agora
}

export function progressoDoPix(criadoEm: number | undefined, agora: number) {
  const restante = (criadoEm ?? agora) + VALIDADE_PIX_MS - agora
  return Math.min(1, Math.max(0, restante / VALIDADE_PIX_MS))
}

export type SituacaoPedido = {
  pago: boolean
  atual: number
  concluido: boolean
  atualNaLista: number
  momentos: number[]
  pagamentoAcabouDeConfirmar: boolean
  criadoEm: number
}

export function situacaoDoPedido(pedido: Pedido, agora: number): SituacaoPedido {
  const criadoEm = pedido.criadoEm ?? agora
  const decorrido = (agora - criadoEm) / 1000
  const online = pedido.pagamento === "pix" || pedido.pagamento === "cartao-online"
  const esperaPagamento = !online
    ? 0
    : pedido.pagamento === "pix"
      ? SIMULACAO.pagamentoPix
      : SIMULACAO.pagamentoCartao
  const pago = decorrido >= esperaPagamento
  const momentos = SIMULACAO.etapas.map(
    (segundos) => criadoEm + (esperaPagamento + segundos) * 1000,
  )
  const atual = pago ? Math.max(0, momentos.filter((momento) => agora >= momento).length - 1) : -1
  const concluido = atual === SIMULACAO.etapas.length - 1
  return {
    pago,
    atual,
    concluido,
    atualNaLista: concluido ? SIMULACAO.etapas.length : Math.max(atual, 0),
    momentos,
    pagamentoAcabouDeConfirmar: online && pago && decorrido < esperaPagamento + AVISO_APROVADO,
    criadoEm,
  }
}

export function descricaoDoTroco(troco: number | null | undefined, total: number) {
  return troco ? `Troco para ${emReais(troco)} (volta ${emReais(troco - total)})` : "Sem troco"
}

export function proximaMudanca(pedido: Pedido, agora: number): number | null {
  const situacao = situacaoDoPedido(pedido, agora)
  const futuro = situacao.pago
    ? situacao.momentos.find((momento) => momento > agora)
    : situacao.momentos[0]
  return futuro ?? null
}

export const ENTREGADOR_DEMO = { nome: "Rafael" }

export function pedidosDoAparelho(pedidos: Pedido[], ultimoPedido: Pedido | null): Pedido[] {
  return ultimoPedido && !pedidos.some((pedido) => pedido.numero === ultimoPedido.numero)
    ? [ultimoPedido, ...pedidos]
    : pedidos
}
