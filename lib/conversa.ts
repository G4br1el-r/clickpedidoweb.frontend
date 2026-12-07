import { horarioMarcado, previaDoAcompanhamento, textoDoEta } from "./acompanhamento"
import {
  avisoDaEtapa,
  codigoPix,
  etaDaEntrega,
  horario,
  horariosDasEtapas,
  type SituacaoPedido,
  situacaoDoPedido,
} from "./pedido"
import type { Pedido } from "./sacola"
import { textosDoSegmento } from "./segmentos"
import type { Loja } from "./tipos"

const relogio = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" })

export function horaDaMensagem(criadoEm: number | undefined, minutosDepois = 0) {
  if (criadoEm === undefined) return undefined
  return relogio.format(criadoEm + minutosDepois * 60_000)
}

export type MarcoConversa = { em: number; lida: boolean; visiveis: number; digitando: boolean }

export const LEITURA_MS = 500
export const ATE_DIGITAR_MS = 300
export const PAUSA_MS = 400
const MS_POR_LETRA = 18
const DIGITACAO_MIN_MS = 700
const DIGITACAO_MAX_MS = 1400

export function tempoDigitando(texto: string) {
  return Math.min(DIGITACAO_MAX_MS, Math.max(DIGITACAO_MIN_MS, texto.length * MS_POR_LETRA))
}

export function roteiroDaConversa(mensagens: string[]): MarcoConversa[] {
  const marcos: MarcoConversa[] = [
    { em: 0, lida: false, visiveis: 0, digitando: false },
    { em: LEITURA_MS, lida: true, visiveis: 0, digitando: false },
  ]
  let agora = LEITURA_MS + ATE_DIGITAR_MS
  mensagens.forEach((texto, indice) => {
    marcos.push({ em: agora, lida: true, visiveis: indice, digitando: true })
    agora += tempoDigitando(texto)
    marcos.push({ em: agora, lida: true, visiveis: indice + 1, digitando: false })
    agora += PAUSA_MS
  })
  return marcos
}

const ETAPA_ENTREGA = 2
const ETAPA_FINAL = 3
const MINUTOS_DA_RESPOSTA = 1

export type MensagemDaLoja = {
  id: string
  texto: string
  hora?: string
  acao?: "acompanhar" | "pix"
  codigo?: string
}

function extraDoSegmento(pedido: Pedido, loja: Loja): string | null {
  if (loja.segmento === "farmacia" && pedido.receita) {
    const destino = pedido.tipo === "retirada" ? "o balcão" : "o entregador"
    return pedido.receita.retida
      ? `Recebemos sua receita. Tenha a via original em mãos para ${destino}.`
      : "Recebemos sua receita. A farmacêutica confere antes de separar."
  }
  if (loja.segmento === "acougue") {
    return "O peso final pode variar um pouco: o valor é ajustado na pesagem."
  }
  return null
}

export function mensagensDaLoja(pedido: Pedido, loja: Loja): string[] {
  const textos = textosDoSegmento(loja.segmento)
  const extra = extraDoSegmento(pedido, loja)
  const salaoMarcado = loja.segmento === "salao" ? pedido.agendamento : undefined
  const previsao = salaoMarcado
    ? `Seu horário está marcado para ${horarioMarcado(salaoMarcado.inicio, pedido.criadoEm ?? Date.now())}. Te esperamos!`
    : pedido.tipo === "retirada"
      ? `Fica pronto em ${loja.retirada.tempo}. Avisamos por aqui quando puder buscar.`
      : `A previsão de entrega é de ${loja.entrega.tempo}. Avisamos por aqui quando sair.`
  return [
    `Recebemos seu pedido nº ${pedido.numero}. Obrigado por escolher a ${loja.nome}!`,
    textos.preparoConversa,
    ...(extra ? [extra] : []),
    previsao,
  ]
}

type Agendada = MensagemDaLoja & { em: number }

export function mensagensDaConversa(pedido: Pedido, loja: Loja, agora: number): MensagemDaLoja[] {
  const situacao = situacaoDoPedido(pedido, agora)
  const { momentos, criadoEm } = situacao
  const horarios = horariosDasEtapas(pedido.tipo, momentos)
  const retirada = pedido.tipo === "retirada"
  const agendado = Boolean(pedido.agendamento)
  const online = pedido.pagamento === "pix" || pedido.pagamento === "cartao-online"
  const [recebido, ...resto] = mensagensDaLoja(pedido, loja)
  const previsao = resto[resto.length - 1]
  const preparos = resto.slice(0, -1)
  const aviso = (indice: number) => avisoDaEtapa(pedido.tipo, loja.segmento, indice, agendado)
  const etaInicial = etaDaEntrega(
    pedido.tipo,
    { ...situacao, pago: true, atual: ETAPA_ENTREGA },
    momentos[ETAPA_ENTREGA],
  )

  const textoDaSaida =
    loja.segmento === "salao" && agendado
      ? "Seu atendimento começou. Qualquer coisa, é só chamar por aqui."
      : retirada
        ? "Seu pedido está pronto! Pode vir buscar no balcão."
        : `Saiu para entrega! ${textoDoEta(etaInicial ?? 0)}.`

  const todas: Agendada[] = [
    { id: "recebido", texto: recebido, em: criadoEm, hora: horaDaMensagem(criadoEm) },
    ...(pedido.pagamento === "pix"
      ? [
          {
            id: "pix",
            texto: "Para começar, pague com o Pix copia e cola:",
            em: criadoEm,
            hora: horaDaMensagem(criadoEm),
            acao: "pix" as const,
            codigo: codigoPix(pedido),
          },
        ]
      : []),
    ...(online
      ? [
          {
            id: "pago",
            texto: "Pagamento confirmado! Já começamos o seu pedido.",
            em: momentos[0],
            hora: horaDaMensagem(criadoEm, MINUTOS_DA_RESPOSTA),
          },
        ]
      : []),
    ...preparos.map((texto, indice) => ({
      id: indice === 0 ? "preparo" : "extra",
      texto,
      em: momentos[0],
      hora: horaDaMensagem(criadoEm, MINUTOS_DA_RESPOSTA),
    })),
    {
      id: "previsao",
      texto: previsao,
      em: momentos[0],
      hora: horaDaMensagem(criadoEm, MINUTOS_DA_RESPOSTA),
      acao: "acompanhar",
    },
    {
      id: "saiu",
      texto: textoDaSaida,
      em: momentos[ETAPA_ENTREGA],
      hora: horario(horarios[ETAPA_ENTREGA]),
      acao: "acompanhar",
    },
    {
      id: "entregue",
      texto: aviso(ETAPA_FINAL) ?? "",
      em: momentos[ETAPA_FINAL],
      hora: horario(horarios[ETAPA_FINAL]),
      acao: "acompanhar",
    },
  ]
  return todas
    .filter(({ em }) => em <= agora)
    .filter(({ id }) => id !== "pago" || situacao.pago)
    .map(({ em: _em, ...mensagem }) => mensagem)
}

export const RESPOSTAS_RAPIDAS = [
  { id: "onde", rotulo: "Onde está meu pedido?" },
  { id: "endereco", rotulo: "Quero mudar o endereço" },
] as const

export type RespostaRapidaId = (typeof RESPOSTAS_RAPIDAS)[number]["id"]

export function respostaRapida(
  id: RespostaRapidaId,
  pedido: Pedido,
  loja: Loja,
  agora: number,
): string {
  if (id === "onde") {
    const { estado, detalhe } = previaDoAcompanhamento(pedido, agora, loja.segmento)
    return `Seu pedido está em "${estado}". ${detalhe}.`
  }
  if (pedido.tipo === "retirada") {
    return "Seu pedido é para retirar no balcão, então não há endereço de entrega."
  }
  const { atual } = situacaoDoPedido(pedido, agora)
  return atual >= ETAPA_ENTREGA
    ? `O pedido já saiu, então não dá mais para mudar o endereço. Se precisar, ligue: ${loja.telefone}.`
    : "Claro! Mande o novo endereço por aqui que atualizamos antes de sair."
}

export function rodapeDaConversa(situacao: SituacaoPedido) {
  return situacao.concluido
    ? { rotulo: "Fazer novo pedido", href: "/" }
    : { rotulo: "Acompanhar pedido", href: "/pedido" }
}
