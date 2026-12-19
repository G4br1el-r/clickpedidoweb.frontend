import { format } from "date-fns"
import type { Pedido } from "../dados/tipos"
import type { ColunaCsv } from "./dashboard/csv"
import { rotuloCanal, rotuloPagamento } from "./rotulos"
import { rotuloStatus } from "./status"

export const COLUNAS_DO_CSV_DE_PEDIDOS: ColunaCsv<Pedido>[] = [
  { titulo: "Nº", tipo: "numero", valor: (pedido) => pedido.numero },
  { titulo: "Data", tipo: "data", valor: (pedido) => new Date(pedido.criadoEm) },
  { titulo: "Hora", valor: (pedido) => format(new Date(pedido.criadoEm), "HH:mm") },
  { titulo: "Cliente", valor: (pedido) => pedido.cliente.nome },
  { titulo: "Telefone", valor: (pedido) => pedido.cliente.telefone },
  { titulo: "Canal", valor: (pedido) => rotuloCanal(pedido.tipo) },
  { titulo: "Status", valor: (pedido) => rotuloStatus(pedido.tipo, pedido.status) },
  { titulo: "Pagamento", valor: (pedido) => rotuloPagamento(pedido.pagamento) },
  { titulo: "Total", tipo: "dinheiro", valor: (pedido) => pedido.total },
]
