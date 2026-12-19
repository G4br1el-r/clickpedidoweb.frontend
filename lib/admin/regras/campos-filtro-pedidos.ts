import type { FormaPagamento, OrigemPedido, Pedido, StatusPedido, TipoPedido } from "../dados/tipos"
import type { CampoDeFiltro, OpcaoComQuantidade, VisaoDeFiltros } from "../filtros/estado"
import { telefoneDoCliente } from "./dashboard/clientes"
import {
  type FiltrosLista,
  facetasDosPedidos,
  type MotivoDoFiltro,
  SEM_MOTOBOY,
} from "./filtro-pedidos"
import { formatarTelefone } from "./mensagens"
import {
  MOTIVOS_CANCELAMENTO,
  rotuloCanal,
  rotuloMotivo,
  rotuloOrigem,
  rotuloPagamento,
} from "./rotulos"
import { rotuloStatusComum } from "./status"

export const ORDEM_STATUS: readonly StatusPedido[] = [
  "aguardando-pagamento",
  "recebido",
  "em-preparo",
  "pronto",
  "saiu-para-entrega",
  "concluido",
  "cancelado",
]
export const ORDEM_CANAIS: readonly TipoPedido[] = ["entrega", "retirada", "mesa", "atendimento"]
export const ORDEM_PAGAMENTOS: readonly FormaPagamento[] = [
  "pix",
  "cartao-online",
  "dinheiro",
  "cartao-na-entrega",
  "pagar-apos-pesagem",
]
export const ORDEM_ORIGENS: readonly OrigemPedido[] = ["site", "pdv", "garcom", "painel"]
export const ORDEM_MOTIVOS: readonly MotivoDoFiltro[] = [...MOTIVOS_CANCELAMENTO, "nao-informado"]

type Contagem = Map<string, number>

function naOrdem<T extends string>(
  ordem: readonly T[],
  contagem: Contagem,
  escolhidos: readonly string[] = [],
  rotulo: (valor: T) => string,
): OpcaoComQuantidade[] {
  return ordem
    .filter((valor) => contagem.has(valor) || escolhidos.includes(valor))
    .map((valor) => ({ valor, rotulo: rotulo(valor), quantidade: contagem.get(valor) ?? 0 }))
}

function porQuantidade(
  contagem: Contagem,
  escolhidos: readonly string[] = [],
  rotulo: (valor: string) => string,
): OpcaoComQuantidade[] {
  const valores = [...new Set([...contagem.keys(), ...escolhidos])]
  return valores
    .map((valor) => ({ valor, rotulo: rotulo(valor), quantidade: contagem.get(valor) ?? 0 }))
    .sort((a, b) => b.quantidade - a.quantidade || a.rotulo.localeCompare(b.rotulo, "pt-BR"))
}

export function camposDosFiltrosDePedidos(
  pedidos: readonly Pedido[],
  filtros: FiltrosLista,
  motoboys: readonly { id: string; nome: string }[],
): CampoDeFiltro[] {
  const facetas = facetasDosPedidos(pedidos, filtros)
  const nomeDoCliente = new Map(
    pedidos.map((pedido) => [telefoneDoCliente(pedido.cliente.telefone), pedido.cliente.nome]),
  )
  const nomeDoMotoboy = (id: string) =>
    id === SEM_MOTOBOY ? "Sem motoboy" : (motoboys.find((motoboy) => motoboy.id === id)?.nome ?? id)
  const motoboysPorNome = porQuantidade(facetas.motoboys, filtros.motoboys, nomeDoMotoboy).sort(
    (a, b) =>
      Number(b.valor === SEM_MOTOBOY) - Number(a.valor === SEM_MOTOBOY) ||
      a.rotulo.localeCompare(b.rotulo, "pt-BR"),
  )

  return [
    {
      id: "status",
      titulo: "Status",
      opcoes: naOrdem(ORDEM_STATUS, facetas.status, filtros.status, rotuloStatusComum),
    },
    {
      id: "canal",
      titulo: "Canal",
      opcoes: naOrdem(ORDEM_CANAIS, facetas.tipos, filtros.tipos, rotuloCanal),
    },
    {
      id: "pagamento",
      titulo: "Pagamento",
      opcoes: naOrdem(ORDEM_PAGAMENTOS, facetas.pagamentos, filtros.pagamentos, rotuloPagamento),
    },
    {
      id: "origem",
      titulo: "Origem",
      opcoes: naOrdem(ORDEM_ORIGENS, facetas.origens, filtros.origens, rotuloOrigem),
    },
    {
      id: "motivo",
      titulo: "Motivo",
      opcoes: naOrdem(ORDEM_MOTIVOS, facetas.motivos, filtros.motivos, (motivo) =>
        rotuloMotivo(motivo === "nao-informado" ? undefined : motivo),
      ),
    },
    {
      id: "bairro",
      titulo: "Bairro",
      opcoes: porQuantidade(facetas.bairros, filtros.bairros, (bairro) => bairro),
    },
    { id: "motoboy", titulo: "Motoboy", opcoes: motoboysPorNome },
    {
      id: "cliente",
      titulo: "Cliente",
      opcoes: porQuantidade(facetas.clientes, filtros.clientes, formatarTelefone).map((opcao) => {
        const nome = nomeDoCliente.get(opcao.valor)
        return nome ? { ...opcao, detalhe: nome } : opcao
      }),
    },
  ]
}

const EM_ANDAMENTO: StatusPedido[] = ["recebido", "em-preparo", "pronto", "saiu-para-entrega"]

export const VISOES_PRONTAS_DE_PEDIDOS: readonly VisaoDeFiltros[] = [
  { id: "em-andamento", nome: "Em andamento", valores: { status: EM_ANDAMENTO } },
  {
    id: "aguardando-pagamento",
    nome: "Aguardando pagamento",
    valores: { status: ["aguardando-pagamento"] },
  },
  { id: "prontos", nome: "Prontos para sair", valores: { status: ["pronto"] } },
  {
    id: "entregas-sem-motoboy",
    nome: "Entregas sem motoboy",
    valores: { canal: ["entrega"], motoboy: [SEM_MOTOBOY] },
  },
  {
    id: "mesas-abertas",
    nome: "Mesas abertas",
    valores: { canal: ["mesa"], status: ["recebido", "em-preparo", "pronto"] },
  },
  { id: "cancelados", nome: "Cancelados", valores: { status: ["cancelado"] } },
]
