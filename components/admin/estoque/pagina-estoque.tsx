"use client"

import NumberFlow from "@number-flow/react"
import {
  type ColumnDef,
  createSortedRowModel,
  FlexRender,
  rowSortingFeature,
  type SortingState,
  sortFn_basic,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  ClipboardCheckIcon,
  HistoryIcon,
  type LucideIcon,
  MinusCircleIcon,
  MoreHorizontalIcon,
  PlusCircleIcon,
  SearchXIcon,
  Settings2Icon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { AnimatePresence } from "motion/react"
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useDeferredValue, useMemo, useState } from "react"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useCategorias, useProdutos } from "@/lib/admin/dados/consultas-cardapio"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { ValoresDosFiltros } from "@/lib/admin/filtros/estado"
import { emQuantidade, resumoDoEstoque } from "@/lib/admin/regras/estoque"
import {
  camposDosFiltrosDoEstoque,
  filtrarEstoque,
  type LinhaDoEstoque,
  SITUACOES_DO_ESTOQUE,
  type SituacaoDoProduto,
  situacaoDoProduto,
  VISOES_PRONTAS_DO_ESTOQUE,
} from "@/lib/admin/regras/filtro-estoque"
import { normalizar } from "@/lib/admin/regras/filtro-pedidos"
import {
  filialDoLote,
  linhasParaSelecionarTodas,
  planoDoMinimo,
  podeMarcarNoLote,
  selecaoDaFilial,
  textoDosProdutos,
} from "@/lib/admin/regras/lote-estoque"
import { alternarMarca, marcarVarios } from "@/lib/admin/regras/selecao"
import type { TomStatus } from "@/lib/admin/regras/status"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { emReais, plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { BotaoAcao, Cadeado, useBloqueio } from "../acao-protegida"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoPagina } from "../esqueletos"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { BuscaDaLista } from "../filtros/busca-da-lista"
import { ChipsDosFiltros } from "../filtros/chips-dos-filtros"
import { FiltrosDaLista } from "../filtros/filtros-da-lista"
import { BlocoEntrando } from "../movimento/entrada-admin"
import { Indicador, Regua } from "../regua"
import { Traco } from "../traco"
import { BarraEmLote } from "./barra-em-lote"
import { FioDeAtualizacao } from "./fio-de-atualizacao"
import {
  type AcaoEstoque,
  HistoricoEstoque,
  JanelaConfigurar,
  JanelaContagem,
  JanelaEntrada,
  JanelaMinimoEmLote,
  JanelaSaida,
} from "./janelas-estoque"
import { LinhaAnimada } from "./linha-animada"
import { MarcadorDaLinha } from "./marcador-de-linha"

type Situacao = SituacaoDoProduto

const PARAMETROS = {
  busca: parseAsString.withDefault(""),
  situacao: parseAsArrayOf(parseAsStringLiteral(SITUACOES_DO_ESTOQUE)).withDefault([]),
  categoria: parseAsArrayOf(parseAsString).withDefault([]),
}

/**
 * Situação como etiqueta: traço na cor e o nome ao lado. Zerado e negativo usam o tom de
 * cancelado; no mínimo, o de preparo; o que está em dia fica no cinza, para não gritar.
 */
const SELO: Record<Situacao, { rotulo: string; tom: TomStatus | null }> = {
  ok: { rotulo: "OK", tom: "fim" },
  baixo: { rotulo: "Baixo", tom: "preparo" },
  zerado: { rotulo: "Zerado", tom: "cancelado" },
  negativo: { rotulo: "Negativo", tom: "cancelado" },
  "sem-controle": { rotulo: "Sem controle", tom: null },
}

/** Linha da tabela: o produto com a categoria e a situação já resolvidas. */
type Linha = LinhaDoEstoque

const recursos = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic },
})

type Meta = { classe?: string; rotuloOrdem?: string }

function SeloSituacao({ situacao }: { situacao: Situacao }) {
  const { rotulo, tom } = SELO[situacao]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[13px] leading-none font-medium whitespace-nowrap",
        situacao === "ok" || situacao === "sem-controle"
          ? "text-muted-foreground"
          : "text-foreground",
      )}
    >
      {tom && <Traco tom={tom} />}
      {rotulo}
    </span>
  )
}

function ItemDoMenu({
  acao,
  Icone,
  rotulo,
  altera = true,
  aoEscolher,
}: {
  acao: AcaoEstoque
  Icone: LucideIcon
  rotulo: string
  altera?: boolean
  aoEscolher: (acao: AcaoEstoque) => void
}) {
  const { bloqueado } = useBloqueio(altera ? "editar" : undefined)
  return (
    <DropdownMenuItem disabled={bloqueado} onSelect={() => aoEscolher(acao)}>
      {bloqueado ? <Cadeado /> : <Icone />}
      {rotulo}
    </DropdownMenuItem>
  )
}

function Acoes({ linha, aoEscolher }: { linha: Linha; aoEscolher: (acao: AcaoEstoque) => void }) {
  const controlado = linha.situacao !== "sem-controle"
  const item = (acao: AcaoEstoque, Icone: LucideIcon, rotulo: string, altera = true) => (
    <ItemDoMenu acao={acao} Icone={Icone} rotulo={rotulo} altera={altera} aoEscolher={aoEscolher} />
  )
  return (
    // Sem modal: a janela que abre em seguida recebe o foco e os cliques.
    <DropdownMenu modal={false}>
      <Dica texto={`Ações de ${linha.produto.nome}`}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Ações de ${linha.produto.nome}`}
            className="max-md:size-11"
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
      </Dica>
      <DropdownMenuContent align="end">
        {controlado && (
          <>
            <DropdownMenuGroup>
              {item("entrada", PlusCircleIcon, "Entrada")}
              {item("saida", MinusCircleIcon, "Saída")}
              {item("contagem", ClipboardCheckIcon, "Contagem")}
              {item("historico", HistoryIcon, "Histórico", false)}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>{item("configurar", Settings2Icon, "Configurar")}</DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Número da régua com o traço do tom ao lado, só quando há algo a olhar. */
function NumeroComTom({ valor, tom }: { valor: number; tom: TomStatus }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {valor > 0 && <Traco tom={tom} className="h-6" />}
      <NumberFlow value={valor} locales="pt-BR" />
    </span>
  )
}

/**
 * Estoque da loja: a régua do que importa, a lista dos produtos com saldo e situação,
 * e as ações de cada um (entrada, saída, contagem, histórico e configuração).
 */
export function PaginaEstoque() {
  const { escopo } = useEscopoDoAdmin()
  const { data: produtos, isFetching, isError: produtosFalhou, refetch: recarregar } = useProdutos()
  const { data: categorias = [] } = useCategorias()
  const [filtros, setFiltros] = useQueryStates(PARAMETROS)
  const buscaAdiada = useDeferredValue(filtros.busca)
  const [ordenacao, setOrdenacao] = useState<SortingState>([])
  const [aberto, setAberto] = useState<{ acao: AcaoEstoque; chave: string } | null>(null)
  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(new Set())
  const [definindoMinimo, setDefinindoMinimo] = useState(false)

  const filtrosDaLista = useMemo(
    () => ({ busca: buscaAdiada, situacoes: filtros.situacao, categorias: filtros.categoria }),
    [buscaAdiada, filtros.situacao, filtros.categoria],
  )
  const linhas = useMemo(
    () => filtrarEstoque(produtos ?? [], categorias, filtrosDaLista),
    [produtos, categorias, filtrosDaLista],
  )
  const campos = useMemo(
    () => camposDosFiltrosDoEstoque(produtos ?? [], categorias, filtrosDaLista),
    [produtos, categorias, filtrosDaLista],
  )
  const valores: ValoresDosFiltros = { situacao: filtros.situacao, categoria: filtros.categoria }
  const mudarFiltros = (novos: ValoresDosFiltros) =>
    setFiltros({
      situacao: novos.situacao?.length ? (novos.situacao as SituacaoDoProduto[]) : null,
      categoria: novos.categoria?.length ? [...novos.categoria] : null,
    })

  const colunas = useMemo<ColumnDef<typeof recursos, Linha>[]>(
    () => [
      {
        id: "selecionar",
        header: () => <span className="sr-only">Selecionar</span>,
        enableSorting: false,
        // O marcador é desenhado na tabela, que conhece a seleção; a coluna só reserva o lugar.
        cell: () => null,
        meta: { classe: "w-11 pr-0 md:w-10" } satisfies Meta,
      },
      {
        id: "produto",
        header: "Produto",
        accessorFn: (linha) => normalizar(linha.produto.nome),
        sortFn: "basic",
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate font-medium">{row.original.produto.nome}</span>
            <span className="truncate text-xs text-muted-foreground">{row.original.categoria}</span>
            {/* No celular, a situação vem aqui, no lugar da coluna que some. */}
            <span className="sm:hidden">
              <SeloSituacao situacao={row.original.situacao} />
            </span>
          </div>
        ),
        meta: { classe: "max-w-36 sm:max-w-72", rotuloOrdem: "produto" } satisfies Meta,
      },
      {
        id: "situacao",
        header: "Situação",
        enableSorting: false,
        cell: ({ row }) => <SeloSituacao situacao={row.original.situacao} />,
        meta: { classe: "hidden w-36 sm:table-cell" } satisfies Meta,
      },
      {
        id: "saldo",
        header: "Saldo",
        accessorFn: (linha) => linha.produto.estoque?.quantidade ?? 0,
        sortFn: "basic",
        cell: ({ row }) => {
          const { produto, situacao } = row.original
          if (situacao === "sem-controle") return <span className="text-muted-foreground">—</span>
          const estoque = produto.estoque
          return (
            <div className="flex flex-col items-end gap-0.5 tabular-nums">
              <span className="font-semibold">
                {emQuantidade(estoque?.quantidade ?? 0, produto.unidade)}
              </span>
              <span className="text-xs text-muted-foreground md:hidden">
                mín. {emQuantidade(estoque?.minimo ?? 0, produto.unidade)}
              </span>
            </div>
          )
        },
        meta: { classe: "text-right", rotuloOrdem: "saldo" } satisfies Meta,
      },
      {
        id: "minimo",
        header: "Mínimo",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.produto.estoque?.controlar
            ? emQuantidade(row.original.produto.estoque.minimo, row.original.produto.unidade)
            : "—",
        meta: {
          classe: "hidden text-right text-muted-foreground tabular-nums md:table-cell",
        } satisfies Meta,
      },
      {
        id: "custo",
        header: "Custo",
        enableSorting: false,
        cell: ({ row }) => {
          const custo = row.original.produto.custo
          return custo !== undefined ? emReais(custo) : "—"
        },
        meta: {
          classe: "hidden text-right text-muted-foreground tabular-nums lg:table-cell",
        } satisfies Meta,
      },
      {
        id: "acoes",
        header: () => <span className="sr-only">Ações</span>,
        enableSorting: false,
        cell: ({ row }) => (
          <Acoes
            linha={row.original}
            aoEscolher={(acao) => setAberto({ acao, chave: chaveDaLinha(row.original.produto) })}
          />
        ),
        meta: { classe: "w-12 text-right" } satisfies Meta,
      },
    ],
    [],
  )

  const tabela = useTable({
    features: recursos,
    data: linhas,
    columns: colunas,
    getRowId: (linha) => chaveDaLinha(linha.produto),
    state: { sorting: ordenacao },
    enableSortingRemoval: true,
    onSortingChange: setOrdenacao,
  })

  if (!produtos && produtosFalhou) {
    return (
      <div className="flex flex-1 flex-col p-4 md:p-6 lg:px-8">
        <FalhaAoCarregar titulo="Não foi possível carregar o estoque" aoTentar={recarregar} />
      </div>
    )
  }

  if (!produtos) {
    return <EsqueletoPagina rotulo="Carregando o estoque" className="flex-1 lg:px-8" />
  }

  // Só conta o que está na lista: quem saiu por um filtro não entra na ação em lote.
  const marcados = linhas.filter((linha) => selecionados.has(chaveDaLinha(linha.produto)))
  const marcadosNaLista = marcados.length
  const produtosMarcados = marcados.map((linha) => linha.produto)
  const semControleMarcados = planoDoMinimo(produtosMarcados, Number.NaN).semControle.length
  const linhasDaTabela = tabela.getRowModel().rows
  const grupos = escopo.consolidado
    ? escopo.emEscopo
        .map((filial) => ({
          filial,
          linhas: linhasDaTabela.filter((linha) => linha.original.produto.filialId === filial.id),
        }))
        .filter((grupo) => grupo.linhas.length > 0)
    : [{ filial: null, linhas: linhasDaTabela }]
  const filialDaSelecao = filialDoLote(produtosMarcados)
  const alvoDoSelecionarTodos = linhasParaSelecionarTodas(
    grupos.flatMap((grupo) => grupo.linhas.map((linha) => linha.original.produto)),
    filialDaSelecao,
  )
  const chavesDoSelecionarTodos = alvoDoSelecionarTodos.map(chaveDaLinha)
  const marcadosNoAlvo = alvoDoSelecionarTodos.filter((produto) =>
    selecionados.has(chaveDaLinha(produto)),
  ).length
  const nomeDaFilial = (filialId: string | undefined) =>
    escopo.emEscopo.find((filial) => filial.id === filialId)?.nome
  const rotuloDoSelecionarTodos = escopo.consolidado
    ? `Selecionar todos os produtos de ${nomeDaFilial(alvoDoSelecionarTodos[0]?.filialId)}`
    : "Selecionar todos os produtos da lista"

  const resumo = resumoDoEstoque(produtos)
  const negativos = produtos.filter((produto) => situacaoDoProduto(produto) === "negativo")
  // O produto aberto vem da lista mais nova: o saldo da janela acompanha o servidor.
  const produtoAberto = aberto && produtos.find((produto) => chaveDaLinha(produto) === aberto.chave)
  const fechar = () => setAberto(null)

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Estoque"
        resumo="As vendas baixam o saldo sozinhas; aqui entram as compras, as perdas e a contagem."
      />

      <AnimatePresence>
        {negativos.length > 0 && (
          <BlocoEntrando key="negativos" role="alert" className="flex gap-3 text-sm">
            <Traco tom="cancelado" className="mt-0.5 h-auto self-stretch" />
            <div className="flex flex-col gap-0.5">
              <p className="font-medium">
                {plural(negativos.length, "produto", "produtos")} com saldo negativo
              </p>
              <p className="text-muted-foreground">
                Pedidos do site entraram sem saldo (
                {negativos
                  .map((item) =>
                    escopo.consolidado ? `${item.nome}, ${nomeDaFilial(item.filialId)}` : item.nome,
                  )
                  .join("; ")}
                ). Faça a contagem para acertar.
              </p>
            </div>
          </BlocoEntrando>
        )}
      </AnimatePresence>

      <BlocoEntrando como="section" aria-label="Resumo do estoque">
        <Regua>
          <Indicador rotulo="Controlados" detalhe="Com o saldo acompanhado">
            <NumberFlow value={resumo.controlados} locales="pt-BR" />
          </Indicador>
          <Indicador rotulo="Abaixo do mínimo" detalhe="Hora de repor">
            <NumeroComTom valor={resumo.baixos} tom="preparo" />
          </Indicador>
          <Indicador rotulo="Zerados" detalhe="Esgotados para venda">
            <NumeroComTom valor={resumo.zerados} tom="cancelado" />
          </Indicador>
          <Indicador rotulo="Valor em estoque" detalhe="Saldo × custo">
            {/* Dinheiro é o número mais largo: no celular encolhe para caber na coluna. */}
            <span className="max-lg:text-[clamp(1rem,5.5vw,1.75rem)]">
              <NumberFlow
                value={resumo.valorParado}
                locales="pt-BR"
                format={{ style: "currency", currency: "BRL" }}
              />
            </span>
          </Indicador>
        </Regua>
      </BlocoEntrando>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <BuscaDaLista
            rotulo="Buscar produto"
            placeholder="Buscar produto"
            valor={filtros.busca}
            aoMudar={(busca) => setFiltros({ busca: busca || null })}
            className="flex-1 md:w-80 md:flex-none"
          />
          <FiltrosDaLista
            tela="estoque"
            campos={campos}
            valores={valores}
            aoMudar={mudarFiltros}
            resultados={linhas.length}
            rotuloResultados={(quantos) => plural(quantos, "produto", "produtos")}
            visoesProntas={VISOES_PRONTAS_DO_ESTOQUE}
          />
        </div>
        <ChipsDosFiltros campos={campos} valores={valores} aoMudar={mudarFiltros} />
      </div>

      <FioDeAtualizacao ativo={isFetching} rotulo="Atualizando o estoque" />

      {linhas.length === 0 ? (
        <Empty className="border-t border-border/70">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>Nenhum produto aqui</EmptyTitle>
            <EmptyDescription>
              {filtros.situacao.length === 0 && resumo.controlados === 0
                ? "Nenhum produto tem o estoque controlado. Escolha “Sem controle” e configure um."
                : "Mude a busca, a categoria ou a situação."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="border-t border-border/70">
          <Table aria-label="Estoque">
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
                    if (cabecalho.column.id === "selecionar") {
                      return (
                        <TableHead key={cabecalho.id} className={meta?.classe}>
                          <MarcadorDaLinha
                            rotulo={rotuloDoSelecionarTodos}
                            checked={
                              marcadosNoAlvo === 0
                                ? false
                                : marcadosNoAlvo === alvoDoSelecionarTodos.length
                                  ? true
                                  : "indeterminate"
                            }
                            aoMudar={(marcar) =>
                              setSelecionados((atual) =>
                                marcarVarios(
                                  selecaoDaFilial(
                                    atual,
                                    produtos,
                                    alvoDoSelecionarTodos[0]?.filialId,
                                  ),
                                  chavesDoSelecionarTodos,
                                  marcar,
                                ),
                              )
                            }
                          />
                        </TableHead>
                      )
                    }
                    return (
                      <TableHead
                        key={cabecalho.id}
                        className={meta?.classe}
                        aria-sort={
                          ordem === "asc"
                            ? "ascending"
                            : ordem === "desc"
                              ? "descending"
                              : undefined
                        }
                      >
                        {cabecalho.column.getCanSort() ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "-mx-2 h-8 max-md:h-11",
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
            {grupos.map((grupo) => (
              <TableBody
                key={grupo.filial?.id ?? "estoque"}
                aria-label={grupo.filial ? `Estoque de ${grupo.filial.nome}` : undefined}
              >
                {grupo.filial && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={colunas.length} className="bg-muted/40 py-2">
                      <h2 className="text-sm font-semibold">{grupo.filial.nome}</h2>
                    </TableCell>
                  </TableRow>
                )}
                <AnimatePresence>
                  {grupo.linhas.map((linha, indice) => (
                    <LinhaAnimada
                      key={linha.id}
                      indice={indice}
                      aria-label={linha.original.produto.nome}
                      data-state={
                        selecionados.has(chaveDaLinha(linha.original.produto))
                          ? "selected"
                          : undefined
                      }
                    >
                      {linha.getAllCells().map((celula) => {
                        const meta = celula.column.columnDef.meta as Meta | undefined
                        const produto = linha.original.produto
                        const chave = chaveDaLinha(produto)
                        return (
                          <TableCell key={celula.id} className={meta?.classe}>
                            {celula.column.id === "selecionar" ? (
                              <MarcadorDaLinha
                                rotulo={`Selecionar o produto ${produto.nome}`}
                                checked={selecionados.has(chave)}
                                disabled={!podeMarcarNoLote(produto, filialDaSelecao)}
                                aoMudar={() =>
                                  setSelecionados((atual) =>
                                    alternarMarca(
                                      selecaoDaFilial(atual, produtos, produto.filialId),
                                      chave,
                                    ),
                                  )
                                }
                              />
                            ) : (
                              <FlexRender cell={celula} />
                            )}
                          </TableCell>
                        )
                      })}
                    </LinhaAnimada>
                  ))}
                </AnimatePresence>
              </TableBody>
            ))}
          </Table>
        </div>
      )}
      <p className="text-[13px] text-muted-foreground tabular-nums" aria-live="polite">
        {plural(linhas.length, "produto", "produtos")}
      </p>

      <BarraEmLote
        aberta={marcadosNaLista > 0}
        texto={textoDosProdutos(marcadosNaLista)}
        nota={
          semControleMarcados > 0
            ? `${semControleMarcados} sem controle: o mínimo não vale para eles`
            : undefined
        }
        aoLimpar={() => setSelecionados(new Set())}
      >
        <BotaoAcao
          acao="editar"
          type="button"
          size="sm"
          className="max-md:h-11"
          disabled={semControleMarcados === marcadosNaLista}
          onClick={() => setDefinindoMinimo(true)}
        >
          <SlidersHorizontalIcon data-icon="inline-start" />
          Definir mínimo
        </BotaoAcao>
      </BarraEmLote>

      {definindoMinimo && (
        <JanelaMinimoEmLote
          produtos={produtosMarcados}
          aoFechar={() => setDefinindoMinimo(false)}
          aoConcluir={() => setSelecionados(new Set())}
        />
      )}

      {produtoAberto && aberto?.acao === "entrada" && (
        <JanelaEntrada produto={produtoAberto} aoFechar={fechar} />
      )}
      {produtoAberto && aberto?.acao === "saida" && (
        <JanelaSaida produto={produtoAberto} aoFechar={fechar} />
      )}
      {produtoAberto && aberto?.acao === "contagem" && (
        <JanelaContagem produto={produtoAberto} aoFechar={fechar} />
      )}
      {produtoAberto && aberto?.acao === "historico" && (
        <HistoricoEstoque produto={produtoAberto} aoFechar={fechar} />
      )}
      {produtoAberto && aberto?.acao === "configurar" && (
        <JanelaConfigurar produto={produtoAberto} aoFechar={fechar} />
      )}
    </div>
  )
}
