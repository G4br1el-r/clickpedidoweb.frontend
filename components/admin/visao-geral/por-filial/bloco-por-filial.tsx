"use client"

import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { LinhaPorFilial } from "@/lib/filiais/por-filial"
import { emReais } from "@/lib/formato"
import { BaixarCsv } from "../exportar"
import { Secao } from "../partes"

export function BlocoPorFilial({ linhas }: { linhas: LinhaPorFilial[] }) {
  return (
    <Secao
      titulo="Por filial"
      descricao="Como cada filial vendeu no período"
      acao={
        linhas.length > 0 && (
          <BaixarCsv
            tabela="Por filial"
            linhas={linhas}
            colunas={[
              { titulo: "Filial", valor: (linha) => linha.nome },
              { titulo: "Pedidos", tipo: "numero", valor: (linha) => linha.pedidos },
              { titulo: "Faturamento", tipo: "dinheiro", valor: (linha) => linha.faturamento },
              { titulo: "Ticket médio", tipo: "dinheiro", valor: (linha) => linha.ticket },
              {
                titulo: "% do total",
                tipo: "numero",
                valor: (linha) => Math.round(linha.percentual),
              },
            ]}
          />
        )
      }
    >
      {linhas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma filial com vendas no período.</p>
      ) : (
        <Table aria-label="Por filial">
          <TableHeader>
            <TableRow>
              <TableHead>Filial</TableHead>
              <TableHead className="text-right">Pedidos</TableHead>
              <TableHead className="text-right">Faturamento</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Ticket médio</TableHead>
              <TableHead className="hidden text-right sm:table-cell">% do total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((linha) => (
              <TableRow key={linha.filialId}>
                <TableCell className="max-w-48 font-medium">
                  <div className="flex flex-col gap-1.5">
                    <span className="truncate">{linha.nome}</span>
                    <Progress value={linha.percentual} aria-hidden="true" className="h-1" />
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{linha.pedidos}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {emReais(linha.faturamento)}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {emReais(linha.ticket)}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {Math.round(linha.percentual)}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Secao>
  )
}
