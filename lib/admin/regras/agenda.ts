import { addDays, addMinutes, endOfDay, startOfDay } from "date-fns"
import type { HorarioFuncionamento, Pedido, StatusPedido } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { filtrarPedidos } from "./filtro-pedidos"

/** De quanto em quanto tempo a agenda oferece horários. */
export const INTERVALO_MIN = 30

/** Atendimento que ainda ocupa a agenda: marcado ou em andamento. */
const ocupa = (pedido: Pedido) =>
  pedido.agendamento !== undefined &&
  (pedido.status === "recebido" || pedido.status === "em-preparo")

const minutosDe = (hora: string) => {
  const [h, m] = hora.split(":").map(Number)
  return h * 60 + m
}

const inicioDe = (pedido: Pedido) => Date.parse(pedido.agendamento?.inicio ?? pedido.criadoEm)
const fimDe = (pedido: Pedido) => inicioDe(pedido) + (pedido.agendamento?.duracaoMin ?? 0) * 60_000

/** Horário da loja no dia, ou `null` se fecha. */
export function expediente(dia: Date, horarios: HorarioFuncionamento[]) {
  const horario = horarios.find((item) => item.dia === dia.getDay())
  if (!horario?.aberto) return null
  const meiaNoite = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate())
  return {
    abre: addMinutes(meiaNoite, minutosDe(horario.abre)),
    fecha: addMinutes(meiaNoite, minutosDe(horario.fecha)),
  }
}

/** Quantos atendimentos acontecem ao mesmo tempo, no pior momento do intervalo. */
function picoNoIntervalo(inicio: number, fim: number, agendamentos: Pedido[]) {
  const cruzam = agendamentos.filter((item) => inicioDe(item) < fim && fimDe(item) > inicio)
  // O pico acontece no início do intervalo ou no início de algum atendimento dentro dele.
  const momentos = [inicio, ...cruzam.map(inicioDe).filter((momento) => momento > inicio)]
  return Math.max(
    0,
    ...momentos.map(
      (momento) =>
        cruzam.filter((item) => inicioDe(item) <= momento && fimDe(item) > momento).length,
    ),
  )
}

export type ConsultaHorarios = {
  dia: Date
  duracaoMin: number
  agendamentos: Pedido[]
  horarios: HorarioFuncionamento[]
  /** Quantos atendimentos cabem ao mesmo tempo. */
  capacidade: number
  agora: Date
  /** Na remarcação, o próprio agendamento não ocupa lugar. */
  ignorarId?: number
}

/**
 * Horários em que o serviço cabe: dia aberto, de 30 em 30 min, terminando até o
 * fechamento, ainda não passou e sem ultrapassar a capacidade em nenhum momento.
 */
export function horariosLivres({
  dia,
  duracaoMin,
  agendamentos,
  horarios,
  capacidade,
  agora,
  ignorarId,
}: ConsultaHorarios): Date[] {
  const dele = expediente(dia, horarios)
  if (!dele) return []
  // Só o que cai no expediente deste dia: a agenda inteira pode ter meses.
  const abre = dele.abre.getTime()
  const fecha = dele.fecha.getTime()
  const ativos = agendamentos.filter(
    (item) => ocupa(item) && item.id !== ignorarId && inicioDe(item) < fecha && fimDe(item) > abre,
  )
  const livres: Date[] = []
  for (
    let inicio = dele.abre;
    addMinutes(inicio, duracaoMin) <= dele.fecha;
    inicio = addMinutes(inicio, INTERVALO_MIN)
  ) {
    if (inicio < agora) continue
    const fim = addMinutes(inicio, duracaoMin).getTime()
    if (picoNoIntervalo(inicio.getTime(), fim, ativos) < capacidade) livres.push(inicio)
  }
  return livres
}

/**
 * Posição dos blocos na linha do tempo: quem se cruza fica lado a lado. `faixas` é
 * quantas colunas o grupo de atendimentos que se cruzam precisa.
 */
type Faixa = { faixa: number; faixas: number }

export function faixasDoDia(agendamentos: Pedido[]): Map<number, Faixa>
export function faixasDoDia<K>(
  agendamentos: Pedido[],
  chaveDe: (pedido: Pedido) => K,
): Map<K, Faixa>
export function faixasDoDia(
  agendamentos: Pedido[],
  chaveDe: (pedido: Pedido) => unknown = (pedido) => pedido.id,
): Map<unknown, Faixa> {
  const resultado = new Map<unknown, Faixa>()
  const ordenados = agendamentos.toSorted((a, b) => inicioDe(a) - inicioDe(b) || a.id - b.id)
  let grupo: Pedido[] = []
  let fimDoGrupo = -Infinity
  // Em cada faixa, quando ela fica livre.
  let livreEm: number[] = []

  const fecharGrupo = () => {
    for (const item of grupo) {
      const atual = resultado.get(chaveDe(item))
      if (atual) atual.faixas = livreEm.length
    }
    grupo = []
    livreEm = []
    fimDoGrupo = -Infinity
  }

  for (const item of ordenados) {
    if (inicioDe(item) >= fimDoGrupo) fecharGrupo()
    let faixa = livreEm.findIndex((momento) => momento <= inicioDe(item))
    if (faixa < 0) faixa = livreEm.push(0) - 1
    livreEm[faixa] = fimDe(item)
    resultado.set(chaveDe(item), { faixa, faixas: 0 })
    grupo.push(item)
    fimDoGrupo = Math.max(fimDoGrupo, fimDe(item))
  }
  fecharGrupo()
  return resultado
}

type Contagem = { quantidade: number; total: number }

/** Hoje, amanhã e os próximos 7 dias (com hoje), pelo dia do atendimento e sem cancelados. */
export function resumoDaAgenda(pedidos: Pedido[], agora: Date) {
  const hoje = startOfDay(agora)
  const contar = (de: Date, ate: Date): Contagem => {
    const nele = pedidos.filter(
      (pedido) =>
        pedido.agendamento &&
        pedido.status !== "cancelado" &&
        inicioDe(pedido) >= de.getTime() &&
        inicioDe(pedido) < ate.getTime(),
    )
    return {
      quantidade: nele.length,
      total: Math.round(nele.reduce((soma, pedido) => soma + pedido.total, 0) * 100) / 100,
    }
  }
  return {
    hoje: contar(hoje, addDays(hoje, 1)),
    amanha: contar(addDays(hoje, 1), addDays(hoje, 2)),
    semana: contar(hoje, addDays(hoje, 7)),
  }
}

export type FiltroAgenda = {
  busca?: string
  status?: readonly StatusPedido[]
  servicos?: readonly string[]
  de?: Date
  ate?: Date
}

const STATUS_DA_AGENDA: readonly { valor: StatusPedido; rotulo: string }[] = [
  { valor: "recebido", rotulo: "Marcado" },
  { valor: "em-preparo", rotulo: "Em atendimento" },
  { valor: "concluido", rotulo: "Concluído" },
  { valor: "cancelado", rotulo: "Cancelado" },
]

export const VISOES_PRONTAS_DA_AGENDA: readonly VisaoDeFiltros[] = [
  { id: "marcados", nome: "Marcados", valores: { status: ["recebido"] } },
  { id: "em-atendimento", nome: "Em atendimento", valores: { status: ["em-preparo"] } },
  { id: "cancelados", nome: "Cancelados", valores: { status: ["cancelado"] } },
]

const servicosDe = (pedido: Pedido) => pedido.itens.map((item) => item.nome)

/** Lista da agenda: só agendamentos, pelo período e a hora do atendimento, com busca, status e serviço. */
export function listaDaAgenda(
  pedidos: readonly Pedido[],
  { busca, status, servicos, de, ate }: FiltroAgenda,
) {
  const inicio = de ? startOfDay(de).getTime() : -Infinity
  const fim = ate ? endOfDay(ate).getTime() : Infinity
  const doPeriodo = pedidos.filter(
    (pedido) =>
      pedido.agendamento &&
      inicioDe(pedido) >= inicio &&
      inicioDe(pedido) <= fim &&
      (!servicos?.length || servicosDe(pedido).some((nome) => servicos.includes(nome))),
  )
  return filtrarPedidos(doPeriodo, {
    ...(busca ? { busca } : {}),
    ...(status?.length ? { status: [...status] } : {}),
  }).toSorted((a, b) => inicioDe(a) - inicioDe(b))
}

export function camposDosFiltrosDaAgenda(
  pedidos: readonly Pedido[],
  filtros: FiltroAgenda,
): [CampoDeFiltro, CampoDeFiltro] {
  const semStatus = listaDaAgenda(pedidos, { ...filtros, status: undefined })
  const porServico = new Map<string, number>()
  for (const pedido of listaDaAgenda(pedidos, { ...filtros, servicos: undefined })) {
    for (const nome of new Set(servicosDe(pedido))) {
      porServico.set(nome, (porServico.get(nome) ?? 0) + 1)
    }
  }
  return [
    {
      id: "status",
      titulo: "Status",
      opcoes: STATUS_DA_AGENDA.map(({ valor, rotulo }) => ({
        valor,
        rotulo,
        quantidade: semStatus.filter((pedido) => pedido.status === valor).length,
      })),
    },
    {
      id: "servico",
      titulo: "Serviço",
      opcoes: [...porServico]
        .toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b, "pt-BR"))
        .map(([nome, quantidade]) => ({ valor: nome, rotulo: nome, quantidade })),
    },
  ]
}
