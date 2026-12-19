"use client"

import {
  type ColumnDef,
  createPaginatedRowModel,
  createSortedRowModel,
  FlexRender,
  type PaginationState,
  rowPaginationFeature,
  rowSortingFeature,
  type SortingState,
  sortFn_basic,
  tableFeatures,
  type Updater,
  useTable,
} from "@tanstack/react-table"
import { format } from "date-fns"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  SearchXIcon,
} from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAcao } from "@/lib/admin/acesso"
import type {
  FormaPagamento,
  MotivoCancelamento,
  Motoboy,
  OrigemPedido,
  Pedido,
  StatusPedido,
  TipoPedido,
} from "@/lib/admin/dados/tipos"
import { quantosFiltrosAtivos, type ValoresDosFiltros } from "@/lib/admin/filtros/estado"
import {
  camposDosFiltrosDePedidos,
  VISOES_PRONTAS_DE_PEDIDOS,
} from "@/lib/admin/regras/campos-filtro-pedidos"
import { COLUNAS_DO_CSV_DE_PEDIDOS } from "@/lib/admin/regras/csv-pedidos"
import {
  type FiltrosLista,
  filtrarPedidos,
  type MotivoDoFiltro,
  totaisDaLista,
} from "@/lib/admin/regras/filtro-pedidos"
import { alternarSelecao, divisaoDoLote } from "@/lib/admin/regras/lote-pedidos"
import { formatarTelefone } from "@/lib/admin/regras/mensagens"
import { pedidosEscondidos } from "@/lib/admin/regras/pedidos-escondidos"
import { rotuloCanal, rotuloPagamento } from "@/lib/admin/regras/rotulos"
import { linhaVizinha } from "@/lib/admin/regras/teclado-da-lista"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { emReais, plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { EtiquetaDeFilial } from "../filial-do-cadastro"
import { BuscaDaLista } from "../filtros/busca-da-lista"
import { ChipsDosFiltros } from "../filtros/chips-dos-filtros"
import { FiltrosDaLista } from "../filtros/filtros-da-lista"
import { BaixarCsv, useBaixarCsv } from "../visao-geral/exportar"
import { BarraDeLote } from "./barra-de-lote"
import { type ColunaOrdenavel, useEstadoLista, usePedidoAberto } from "./estado-lista"
import { rotuloSituacao, SeloStatus, TempoNaEtapa } from "./selos"
import { useTecladoDaLista } from "./use-teclado-da-lista"

const POR_PAGINA = 20
const lista = <T extends string>(valores: readonly string[] | undefined) =>
  valores?.length ? (valores as T[]) : null
const quando = (pedido: Pedido) => format(new Date(pedido.criadoEm), "dd/MM HH:mm")

/** Ordenação e paginação no navegador: só os recursos usados entram no pacote. */
const recursos = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { basic: sortFn_basic },
})

/** Classes de cada coluna: as secundárias somem em telas menores, sem rolagem lateral. */
type Meta = { classe?: string; rotuloOrdem?: string }

const COLUNAS: ColumnDef<typeof recursos, Pedido>[] = [
  {
    id: "numero",
    header: "Nº",
    accessorFn: (pedido) => pedido.numero,
    sortFn: "basic",
    meta: { classe: "w-16", rotuloOrdem: "número" } satisfies Meta,
  },
  {
    id: "criadoEm",
    header: "Data",
    // Número: a primeira ordem é do mais novo para o mais antigo.
    accessorFn: (pedido) => Date.parse(pedido.criadoEm),
    sortFn: "basic",
    cell: ({ row }) => <span className="tabular-nums">{quando(row.original)}</span>,
    meta: { classe: "hidden md:table-cell", rotuloOrdem: "data" } satisfies Meta,
  },
  {
    id: "cliente",
    header: "Cliente",
    enableSorting: false,
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate font-medium">{row.original.cliente.nome}</span>
        <span className="flex">
          <EtiquetaDeFilial filialId={row.original.filialId} />
        </span>
        <span className="hidden text-xs text-muted-foreground tabular-nums md:inline">
          {formatarTelefone(row.original.cliente.telefone)}
        </span>
        {/* No celular, data e status vêm aqui, no lugar das colunas que somem. */}
        <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground md:hidden">
          <span className="tabular-nums">{quando(row.original)}</span>
          <SeloStatus pedido={row.original} />
          <TempoNaEtapa pedido={row.original} />
        </span>
      </div>
    ),
    meta: { classe: "max-w-44" } satisfies Meta,
  },
  {
    id: "canal",
    header: "Canal",
    enableSorting: false,
    cell: ({ row }) => rotuloCanal(row.original.tipo),
    meta: { classe: "hidden lg:table-cell" } satisfies Meta,
  },
  {
    id: "itens",
    header: "Itens",
    enableSorting: false,
    cell: ({ row }) => (
      <span className="line-clamp-1 text-muted-foreground">
        {row.original.itens.map((item) => `${item.quantidade}× ${item.nome}`).join(", ")}
      </span>
    ),
    meta: { classe: "hidden max-w-56 xl:table-cell" } satisfies Meta,
  },
  {
    id: "total",
    header: "Total",
    accessorFn: (pedido) => pedido.total,
    sortFn: "basic",
    cell: ({ row }) => <span className="tabular-nums">{emReais(row.original.total)}</span>,
    meta: { classe: "text-right", rotuloOrdem: "total" } satisfies Meta,
  },
  {
    id: "pagamento",
    header: "Pagamento",
    enableSorting: false,
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span>{rotuloPagamento(row.original.pagamento)}</span>
        <span className="text-xs text-muted-foreground">
          {rotuloSituacao(row.original.situacaoPagamento)}
        </span>
      </div>
    ),
    meta: { classe: "hidden lg:table-cell" } satisfies Meta,
  },
  {
    id: "status",
    header: "Status",
    enableSorting: false,
    cell: ({ row }) => (
      <span className="flex flex-col items-start gap-1">
        <SeloStatus pedido={row.original} />
        <TempoNaEtapa pedido={row.original} />
      </span>
    ),
    meta: { classe: "hidden md:table-cell" } satisfies Meta,
  },
]

const NO_ENDERECO = {
  busca: "busca",
  status: "status",
  tipos: "canal",
  pagamentos: "pagamento",
  origens: "origem",
  clientes: "cliente",
  motivos: "motivo",
  bairros: "bairro",
  motoboys: "motoboy",
} as const satisfies Record<keyof FiltrosLista, string>

/** Tabela de pedidos com busca, filtros com contagem, ordenação e paginação, tudo no endereço. */
export function ListaPedidos({
  pedidos,
  motoboys = [],
  aoAvancarLote,
  avancandoLote = false,
  aoCancelarLote,
  aoImprimirLote,
  aoAtribuirMotoboy,
}: {
  pedidos: Pedido[]
  /** Para dar nome ao motoboy na etiqueta do filtro. */
  motoboys?: Motoboy[]
  /** Com esta ação, a lista ganha caixas de seleção e a barra para avançar vários de uma vez. */
  aoAvancarLote?: (pedidos: Pedido[]) => unknown
  avancandoLote?: boolean
  aoCancelarLote?: (pedidos: Pedido[], motivo: MotivoCancelamento | undefined) => unknown
  aoImprimirLote?: (pedidos: Pedido[]) => void
  aoAtribuirMotoboy?: (pedidos: Pedido[], motoboyId: string) => unknown
}) {
  const [estado, setEstado] = useEstadoLista()
  const [, abrirPedido] = usePedidoAberto()
  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(new Set())
  const { permitido: podeEditar } = useAcao("editar")
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const corpo = useRef<HTMLTableSectionElement>(null)
  const comLote = Boolean(aoAvancarLote) && podeEditar

  const filtros = useMemo<FiltrosLista>(
    () => ({
      busca: estado.busca,
      status: estado.status,
      tipos: estado.canal,
      pagamentos: estado.pagamento,
      origens: estado.origem,
      clientes: estado.cliente,
      motivos: estado.motivo,
      bairros: estado.bairro,
      motoboys: estado.motoboy,
    }),
    [
      estado.busca,
      estado.status,
      estado.canal,
      estado.pagamento,
      estado.origem,
      estado.cliente,
      estado.motivo,
      estado.bairro,
      estado.motoboy,
    ],
  )
  const filtrados = useMemo(() => filtrarPedidos(pedidos, filtros), [pedidos, filtros])
  const campos = useMemo(
    () => camposDosFiltrosDePedidos(pedidos, filtros, motoboys),
    [pedidos, filtros, motoboys],
  )
  const valores: ValoresDosFiltros = {
    status: estado.status,
    canal: estado.canal,
    pagamento: estado.pagamento,
    origem: estado.origem,
    motivo: estado.motivo,
    bairro: estado.bairro,
    motoboy: estado.motoboy,
    cliente: estado.cliente,
  }
  const totais = totaisDaLista(filtrados)
  const escondidos = useMemo(
    () => (filtrados.length === 0 ? pedidosEscondidos(pedidos, filtros) : null),
    [filtrados.length, pedidos, filtros],
  )
  const nomeDoFiltro = (chave: keyof FiltrosLista) =>
    chave === "busca"
      ? "a busca"
      : (campos.find((campo) => campo.id === NO_ENDERECO[chave])?.titulo ?? chave)
  const temFiltro = estado.busca !== "" || quantosFiltrosAtivos(valores) > 0
  const mudarFiltros = (novos: ValoresDosFiltros) =>
    setEstado({
      status: lista<StatusPedido>(novos.status),
      canal: lista<TipoPedido>(novos.canal),
      pagamento: lista<FormaPagamento>(novos.pagamento),
      origem: lista<OrigemPedido>(novos.origem),
      motivo: lista<MotivoDoFiltro>(novos.motivo),
      bairro: lista(novos.bairro),
      motoboy: lista(novos.motoboy),
      cliente: lista(novos.cliente),
      pagina: null,
    })

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const ordenacao: SortingState = [{ id: estado.ordem, desc: estado.crescente !== "sim" }]
  const tabela = useTable({
    features: recursos,
    data: filtrados,
    columns: COLUNAS,
    getRowId: chaveDaLinha,
    state: {
      sorting: ordenacao,
      pagination: { pageIndex: estado.pagina - 1, pageSize: POR_PAGINA },
    },
    enableSortingRemoval: false,
    // A página volta para a 1 quando os filtros mudam (no endereço), não a cada renderização.
    autoResetPageIndex: false,
    onSortingChange: (atualizar: Updater<SortingState>) => {
      const [nova] = typeof atualizar === "function" ? atualizar(ordenacao) : atualizar
      void setEstado({
        ordem: (nova?.id as ColunaOrdenavel) ?? "criadoEm",
        crescente: nova && !nova.desc ? "sim" : null,
        pagina: 1,
      })
    },
    onPaginationChange: (atualizar: Updater<PaginationState>) => {
      const atual = { pageIndex: estado.pagina - 1, pageSize: POR_PAGINA }
      const nova = typeof atualizar === "function" ? atualizar(atual) : atualizar
      void setEstado({ pagina: nova.pageIndex + 1 })
    },
  })

  const paginaAtual = tabela.getRowModel().rows.map((linha) => linha.original)
  const marcadosNaPagina = paginaAtual.filter((pedido) =>
    selecionados.has(chaveDaLinha(pedido)),
  ).length
  // Só conta quem ainda aparece na lista: um filtro novo não deixa pedido escondido marcado.
  const marcados = tabela
    .getPrePaginatedRowModel()
    .rows.map((linha) => linha.original)
    .filter((pedido) => selecionados.has(chaveDaLinha(pedido)))
  const baixarCsv = useBaixarCsv()
  const marcarPagina = (marcar: boolean) =>
    setSelecionados((atual) => {
      const novo = new Set(atual)
      for (const pedido of paginaAtual) {
        if (marcar) novo.add(chaveDaLinha(pedido))
        else novo.delete(chaveDaLinha(pedido))
      }
      return novo
    })
  const limparDepois = (resultado: unknown) => {
    const limparSelecao = () => setSelecionados(new Set())
    if (resultado instanceof Promise) void resultado.then(limparSelecao)
    else limparSelecao()
  }
  const avancarLote = (lote: Pedido[]) => limparDepois(aoAvancarLote?.(lote))

  const linhas = () => [...(corpo.current?.querySelectorAll<HTMLElement>(":scope > tr") ?? [])]
  useTecladoDaLista(corpo, (acao, alvo) => {
    if (acao === "filtros") {
      setFiltrosAbertos(true)
      return true
    }
    const todas = linhas()
    const daLinha = alvo?.closest("tr")
    const atual = daLinha ? todas.indexOf(daLinha) : -1
    if (acao === "proximo" || acao === "anterior") {
      const destino = linhaVizinha(atual < 0 ? null : atual, todas.length, acao)
      if (destino === null) return false
      todas[destino].focus()
      return true
    }
    const pedido = atual < 0 ? undefined : paginaAtual[atual]
    if (!pedido) return false
    if (acao === "abrir") abrirPedido(pedido)
    if (acao === "marcar" && comLote)
      setSelecionados((selecao) => alternarSelecao(selecao, chaveDaLinha(pedido)))
    if (acao === "avancar" && comLote && divisaoDoLote([pedido]).avancaveis.length > 0)
      avancarLote([pedido])
    return true
  })

  const limpar = () =>
    setEstado({
      busca: null,
      status: null,
      canal: null,
      pagamento: null,
      origem: null,
      cliente: null,
      motivo: null,
      bairro: null,
      motoboy: null,
      pagina: null,
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <BuscaDaLista
            rotulo="Buscar pedido"
            placeholder="Nº, cliente, telefone ou item"
            valor={estado.busca}
            aoMudar={(busca) => setEstado({ busca: busca || null, pagina: null })}
            className="flex-1 max-sm:basis-full md:w-80 md:flex-none"
          />
          <FiltrosDaLista
            tela="pedidos"
            campos={campos}
            valores={valores}
            aoMudar={mudarFiltros}
            resultados={filtrados.length}
            rotuloResultados={(quantos) => plural(quantos, "pedido", "pedidos")}
            visoesProntas={VISOES_PRONTAS_DE_PEDIDOS}
            aberta={filtrosAbertos}
            aoMudarAberta={setFiltrosAbertos}
          />
          <BaixarCsv tabela="Pedidos" colunas={COLUNAS_DO_CSV_DE_PEDIDOS} linhas={filtrados} />
        </div>
        <ChipsDosFiltros campos={campos} valores={valores} aoMudar={mudarFiltros} />
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {plural(totais.pedidos, "pedido", "pedidos")} · {emReais(totais.faturamento)} em vendas
        válidas
      </p>

      {filtrados.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>
              {temFiltro ? "Nenhum pedido com esses filtros" : "Nenhum pedido neste período"}
            </EmptyTitle>
            <EmptyDescription>
              {temFiltro && escondidos && escondidos.total > 0
                ? `Sem filtro nenhum, o período tem ${plural(escondidos.total, "pedido", "pedidos")}.`
                : temFiltro
                  ? "Mude a busca, os filtros ou o período."
                  : "Escolha outro período para ver mais pedidos."}
            </EmptyDescription>
          </EmptyHeader>
          {temFiltro && (
            <EmptyContent className="flex-row flex-wrap justify-center">
              {escondidos?.filtros.map(({ chave, quantos }) => (
                <Button
                  key={chave}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEstado({ [NO_ENDERECO[chave]]: null, pagina: null })}
                >
                  {`Tirar ${nomeDoFiltro(chave)}: ${quantos === 1 ? "volta 1 pedido" : `voltam ${quantos} pedidos`}`}
                </Button>
              ))}
              <Button type="button" size="sm" onClick={limpar}>
                Limpar filtros
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="border-t border-border/70">
          <Table>
            <TableHeader>
              {tabela.getHeaderGroups().map((grupo) => (
                <TableRow key={grupo.id}>
                  {grupo.headers.map((cabecalho) => {
                    const meta = cabecalho.column.columnDef.meta as Meta | undefined
                    const ordem = cabecalho.column.getIsSorted()
                    const Seta =
                      ordem === "asc"
                        ? ArrowUpIcon
                        : ordem === "desc"
                          ? ArrowDownIcon
                          : ChevronsUpDownIcon
                    return (
                      <TableHead
                        key={cabecalho.id}
                        className={cn(
                          meta?.classe,
                          "max-sm:px-1",
                          // Com a caixa de seleção, o título "Nº" divide a coluna com ela e não quebra.
                          cabecalho.column.id === "numero" &&
                            comLote &&
                            "whitespace-nowrap sm:w-24",
                        )}
                        aria-sort={
                          ordem === "asc"
                            ? "ascending"
                            : ordem === "desc"
                              ? "descending"
                              : undefined
                        }
                      >
                        {cabecalho.column.id === "numero" && comLote && (
                          <Checkbox
                            aria-label="Selecionar todos desta página"
                            className="mr-2 align-middle"
                            checked={
                              marcadosNaPagina === 0
                                ? false
                                : marcadosNaPagina === paginaAtual.length
                                  ? true
                                  : "indeterminate"
                            }
                            onCheckedChange={(marcar) => marcarPagina(marcar === true)}
                          />
                        )}
                        {cabecalho.column.getCanSort() ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "-mx-2 h-8",
                              meta?.classe?.includes("text-right") && "ml-auto flex",
                            )}
                            aria-label={`Ordenar por ${meta?.rotuloOrdem}`}
                            onClick={cabecalho.column.getToggleSortingHandler()}
                          >
                            <FlexRender header={cabecalho} />
                            <Seta
                              data-icon="inline-end"
                              className={ordem ? undefined : "opacity-40"}
                            />
                          </Button>
                        ) : (
                          <FlexRender header={cabecalho} />
                        )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody ref={corpo}>
              {tabela.getRowModel().rows.map((linha) => (
                <TableRow
                  key={linha.id}
                  tabIndex={-1}
                  className="cursor-pointer outline-none focus-visible:bg-muted focus-visible:shadow-[inset_3px_0_0_var(--ring)]"
                  onClick={() => abrirPedido(linha.original)}
                >
                  {linha.getAllCells().map((celula) => {
                    const meta = celula.column.columnDef.meta as Meta | undefined
                    return (
                      <TableCell key={celula.id} className={cn(meta?.classe, "max-sm:px-1")}>
                        {celula.column.id === "numero" ? (
                          <span className="inline-flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                            {comLote && (
                              <Checkbox
                                aria-label={`Selecionar o pedido #${linha.original.numero}`}
                                checked={selecionados.has(chaveDaLinha(linha.original))}
                                onClick={(evento) => evento.stopPropagation()}
                                onCheckedChange={() =>
                                  setSelecionados((atual) =>
                                    alternarSelecao(atual, chaveDaLinha(linha.original)),
                                  )
                                }
                              />
                            )}
                            <Button
                              type="button"
                              variant="link"
                              className="h-auto p-0 font-semibold text-foreground tabular-nums"
                              aria-label={`Abrir o pedido #${linha.original.numero}`}
                              onClick={(evento) => {
                                evento.stopPropagation()
                                abrirPedido(linha.original)
                              }}
                            >
                              #{linha.original.numero}
                            </Button>
                          </span>
                        ) : (
                          <FlexRender cell={celula} />
                        )}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {comLote && (
        <BarraDeLote
          selecionados={marcados}
          aoAvancar={avancarLote}
          aoLimpar={() => setSelecionados(new Set())}
          avancando={avancandoLote}
          aoCancelar={
            aoCancelarLote
              ? (lote, motivo) => limparDepois(aoCancelarLote(lote, motivo))
              : undefined
          }
          aoImprimir={aoImprimirLote}
          motoboy={
            aoAtribuirMotoboy
              ? {
                  opcoes: motoboys,
                  aoAtribuir: (lote, motoboyId) => limparDepois(aoAtribuirMotoboy(lote, motoboyId)),
                }
              : undefined
          }
          aoExportar={
            baixarCsv ? (lote) => baixarCsv(COLUNAS_DO_CSV_DE_PEDIDOS, lote, "seleção") : undefined
          }
          todos={
            paginaAtual.length > 0 &&
            marcadosNaPagina === paginaAtual.length &&
            marcados.length < filtrados.length
              ? {
                  quantos: filtrados.length,
                  aoSelecionar: () => setSelecionados(new Set(filtrados.map(chaveDaLinha))),
                }
              : undefined
          }
        />
      )}

      {paginas > 1 && (
        <div className="flex items-center justify-end gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">
            Página {estado.pagina} de {paginas}
          </span>
          <Dica texto="Página anterior">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Página anterior"
              disabled={estado.pagina <= 1}
              onClick={() => setEstado({ pagina: estado.pagina - 1 })}
            >
              <ChevronLeftIcon />
            </Button>
          </Dica>
          <Dica texto="Próxima página">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Próxima página"
              disabled={estado.pagina >= paginas}
              onClick={() => setEstado({ pagina: estado.pagina + 1 })}
            >
              <ChevronRightIcon />
            </Button>
          </Dica>
        </div>
      )}
    </div>
  )
}
