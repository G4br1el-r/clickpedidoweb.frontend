import { format } from "date-fns"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { rotuloStatus, tomDoStatus } from "@/lib/admin/regras/status"
import { siglaDaFilial } from "@/lib/filiais/sigla"
import type { Filial } from "@/lib/filiais/tipos"
import { emReais } from "@/lib/formato"
import { SeloStatus } from "../pedidos/selos"
import { Traco } from "../traco"

export function PedidosRecentes({
  pedidos,
  filiais,
}: {
  pedidos: Pedido[]
  filiais?: Pick<Filial, "id" | "nome">[]
}) {
  const nomeDaFilial = (filialId?: string) =>
    filiais?.find((filial) => filial.id === filialId)?.nome
  return (
    <div className="@container">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nº</TableHead>
            <TableHead className="hidden @[40rem]:table-cell">Hora</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="hidden @[28rem]:table-cell">Situação</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pedidos.map((pedido) => {
            const filial = nomeDaFilial(pedido.filialId)
            return (
              <TableRow key={`${pedido.filialId ?? ""}:${pedido.id}`}>
                <TableCell className="font-medium tabular-nums">
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-2 @[28rem]:hidden">
                      <Traco tom={tomDoStatus(pedido.status)} />
                      <span className="sr-only">{rotuloStatus(pedido.tipo, pedido.status)}</span>
                    </span>
                    #{pedido.numero}
                    {filial && (
                      <span title={filial} className="text-xs font-normal text-muted-foreground">
                        {siglaDaFilial(filial)}
                      </span>
                    )}
                  </span>
                </TableCell>
                <TableCell className="hidden tabular-nums @[40rem]:table-cell">
                  {format(new Date(pedido.criadoEm), "dd/MM HH:mm")}
                </TableCell>
                <TableCell className="max-w-28 truncate @[28rem]:max-w-40">
                  {pedido.cliente.nome}
                </TableCell>
                <TableCell className="text-right tabular-nums">{emReais(pedido.total)}</TableCell>
                <TableCell className="hidden @[28rem]:table-cell">
                  <SeloStatus pedido={pedido} />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
