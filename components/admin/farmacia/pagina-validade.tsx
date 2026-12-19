"use client"

import { format, parseISO } from "date-fns"
import { ArrowLeftRightIcon, SnowflakeIcon, Trash2Icon } from "lucide-react"
import { AnimatePresence } from "motion/react"
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useState } from "react"
import { toast } from "sonner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAgora } from "@/hooks/use-agora"
import { useProdutos } from "@/lib/admin/dados/consultas-cardapio"
import { useFarmacia } from "@/lib/admin/farmacia-estado"
import type { ValoresDosFiltros } from "@/lib/admin/filtros/estado"
import { situacaoDoLote, type ValidadeLote } from "@/lib/admin/regras/farmacia"
import {
  camposDosFiltrosDaValidade,
  filtrarLotes,
  REPOSICOES_DO_LOTE,
  type ReposicaoLote,
  VALIDADES_DO_LOTE,
  VISOES_PRONTAS_DA_VALIDADE,
} from "@/lib/admin/regras/filtro-validade"
import {
  type DestinoDoLote,
  divisaoDosLotes,
  notaDosLotes,
  textoDoDestino,
  textoDosLotes,
} from "@/lib/admin/regras/lote-farmacia"
import { alternarMarca, marcarVarios } from "@/lib/admin/regras/selecao"
import type { TomStatus } from "@/lib/admin/regras/status"
import { plural } from "@/lib/formato"
import { lotesDemo } from "@/lib/mock/admin/farmacia"
import { cn } from "@/lib/utils"
import { BotaoAcao } from "../acao-protegida"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoLista } from "../esqueletos"
import { BarraEmLote } from "../estoque/barra-em-lote"
import { FioDeAtualizacao } from "../estoque/fio-de-atualizacao"
import { LinhaAnimada } from "../estoque/linha-animada"
import { MarcadorDaLinha } from "../estoque/marcador-de-linha"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { BuscaDaLista } from "../filtros/busca-da-lista"
import { ChipsDosFiltros } from "../filtros/chips-dos-filtros"
import { FiltrosDaLista } from "../filtros/filtros-da-lista"
import { VazioDoFiltro } from "../filtros/vazio-do-filtro"
import { Traco } from "../traco"
import { SeloTarja } from "./selos"

const PARAMETROS = {
  busca: parseAsString.withDefault(""),
  validade: parseAsArrayOf(parseAsStringLiteral(VALIDADES_DO_LOTE)).withDefault([]),
  reposicao: parseAsArrayOf(parseAsStringLiteral(REPOSICOES_DO_LOTE)).withDefault([]),
}

/**
 * Tom de cada validade: vencido é o de cancelado (sai da prateleira); até 30 dias, o de
 * preparo (pede ação); até 90 e em dia ficam no cinza, e só o texto diz quanto falta.
 */
const TOM: Record<ValidadeLote, TomStatus> = {
  vencido: "cancelado",
  "vence-em-30": "preparo",
  "vence-em-90": "fim",
  "em-dia": "fim",
}

const RESUMO =
  "Cada lote com a validade dele. Vencidos saem da prateleira e vão para descarte; o que vence em 30 dias pede promoção ou devolução ao distribuidor."

const ROTULO_DESTINO: Record<DestinoDoLote, string> = {
  descarte: "Separado para descarte",
  devolucao: "Separado para devolução",
}

function textoValidade(dias: number) {
  if (dias < 0) return `Vencido há ${plural(-dias, "dia", "dias")}`
  if (dias === 0) return "Vence hoje"
  return dias <= 90 ? `Vence em ${plural(dias, "dia", "dias")}` : "Em dia"
}

/** Farmácia: lotes e validades, do que vence primeiro ao que vence por último. A quantidade geral do produto fica no módulo Estoque. */
export function PaginaValidade() {
  const agora = useAgora()
  const { data: produtos, isFetching, isError: comFalha, refetch: recarregar } = useProdutos()
  const [filtros, setFiltros] = useQueryStates(PARAMETROS)
  const [selecionados, setSelecionados] = useState<ReadonlySet<string>>(new Set())
  /** O que já foi separado: o lote fica na lista, marcado, até desfazer. Fica salvo neste navegador. */
  const tratados = useFarmacia((estado) => estado.lotes)
  const separarLotes = useFarmacia((estado) => estado.separarLotes)
  const desfazerLotes = useFarmacia((estado) => estado.desfazerLotes)

  if (!agora || !produtos) {
    return (
      <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
        <CabecalhoPagina titulo="Lotes e validade" resumo={RESUMO} />
        {comFalha ? (
          <FalhaAoCarregar titulo="Não deu para carregar os lotes" aoTentar={() => recarregar()} />
        ) : (
          <EsqueletoLista linhas={6} rotulo="Carregando os lotes" />
        )}
      </div>
    )
  }

  const lotes = lotesDemo(agora)
    .map((lote) => ({
      lote,
      situacao: situacaoDoLote(lote, agora),
      produto: produtos.find((produto) => produto.id === lote.produtoId),
    }))
    .toSorted((a, b) => a.situacao.dias - b.situacao.dias)
  const filtrosDaLista = {
    busca: filtros.busca,
    validades: filtros.validade,
    reposicao: filtros.reposicao,
  }
  const visiveis = filtrarLotes(lotes, filtrosDaLista)
  const campos = camposDosFiltrosDaValidade(lotes, filtrosDaLista)
  const valores: ValoresDosFiltros = { validade: filtros.validade, reposicao: filtros.reposicao }
  const mudarFiltros = (novos: ValoresDosFiltros) =>
    setFiltros({
      validade: novos.validade?.length ? (novos.validade as ValidadeLote[]) : null,
      reposicao: novos.reposicao?.length ? (novos.reposicao as ReposicaoLote[]) : null,
    })

  // Só entra na ação quem está na lista e ainda não foi separado.
  const pendentesVisiveis = visiveis.filter(({ lote }) => !tratados[lote.id])
  const marcados = pendentesVisiveis
    .filter(({ lote }) => selecionados.has(lote.id))
    .map(({ lote }) => lote)
  const divisao = divisaoDosLotes(marcados, agora)
  const idsDaLista = pendentesVisiveis.map(({ lote }) => lote.id)

  function separar(destino: DestinoDoLote, escolhidos: { id: string }[]) {
    const ids = escolhidos.map((lote) => lote.id)
    separarLotes(ids, destino)
    setSelecionados(new Set())
    toast.success(textoDoDestino(destino, ids.length), {
      action: { label: "Desfazer", onClick: () => desfazerLotes(ids) },
    })
  }

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina titulo="Lotes e validade" resumo={RESUMO} />

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <BuscaDaLista
            rotulo="Buscar lote"
            placeholder="Produto ou lote"
            valor={filtros.busca}
            aoMudar={(busca) => setFiltros({ busca: busca || null })}
            className="flex-1 md:w-80 md:flex-none"
          />
          <FiltrosDaLista
            tela="validade"
            campos={campos}
            valores={valores}
            aoMudar={mudarFiltros}
            resultados={visiveis.length}
            rotuloResultados={(quantos) => plural(quantos, "lote", "lotes")}
            visoesProntas={VISOES_PRONTAS_DA_VALIDADE}
          />
        </div>
        <ChipsDosFiltros campos={campos} valores={valores} aoMudar={mudarFiltros} />
      </div>

      <FioDeAtualizacao ativo={isFetching} rotulo="Atualizando os lotes" />

      <div className="border-t border-border/70">
        <Table aria-label="Lotes">
          <TableHeader>
            <TableRow>
              <TableHead>
                <span className="flex items-center gap-2">
                  <MarcadorDaLinha
                    rotulo="Selecionar todos os lotes da lista"
                    disabled={idsDaLista.length === 0}
                    checked={
                      marcados.length === 0
                        ? false
                        : marcados.length === idsDaLista.length
                          ? true
                          : "indeterminate"
                    }
                    aoMudar={(marcar) =>
                      setSelecionados((atual) => marcarVarios(atual, idsDaLista, marcar))
                    }
                  />
                  Produto
                </span>
              </TableHead>
              <TableHead className="hidden sm:table-cell">Lote</TableHead>
              <TableHead className="hidden sm:table-cell">Validade</TableHead>
              <TableHead className="text-right">Qtd.</TableHead>
              <TableHead>Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence>
              {visiveis.map(({ lote, situacao, produto }, indice) => {
                const tom = TOM[situacao.validade]
                const destino = tratados[lote.id]
                return (
                  <LinhaAnimada
                    key={lote.id}
                    indice={indice}
                    data-state={selecionados.has(lote.id) && !destino ? "selected" : undefined}
                  >
                    <TableCell className="max-w-64">
                      <span className="flex items-start gap-2">
                        <MarcadorDaLinha
                          rotulo={`Selecionar o lote ${lote.codigo}`}
                          checked={selecionados.has(lote.id) && !destino}
                          disabled={Boolean(destino)}
                          aoMudar={() => setSelecionados((atual) => alternarMarca(atual, lote.id))}
                        />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-medium whitespace-normal">
                            {produto?.nome ?? "Produto removido"}
                            {produto?.medicamento?.refrigerado && (
                              <SnowflakeIcon
                                role="img"
                                aria-label="Guardar na geladeira"
                                className="size-4 shrink-0 text-sky-600 dark:text-sky-300"
                              />
                            )}
                          </span>
                          {produto?.medicamento && (
                            <SeloTarja tarja={produto.medicamento.tarja} className="mt-1.5" />
                          )}
                          {/* No celular, o lote vem aqui, no lugar da coluna que some. */}
                          <span className="mt-1 block font-mono text-xs text-muted-foreground sm:hidden">
                            Lote {lote.codigo}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="hidden font-mono text-xs sm:table-cell">
                      {lote.codigo}
                    </TableCell>
                    <TableCell className="hidden tabular-nums sm:table-cell">
                      {format(parseISO(lote.validade), "dd/MM/yyyy")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span
                        className={cn(
                          "font-medium",
                          situacao.estoqueBaixo && "text-(--tom-preparo-texto)",
                        )}
                      >
                        {lote.quantidade}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        mín. {lote.minimo}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="flex flex-col gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-2 text-[13px] leading-tight font-medium sm:whitespace-nowrap",
                            situacao.validade === "em-dia"
                              ? "text-muted-foreground"
                              : "text-foreground",
                          )}
                        >
                          <Traco tom={tom} />
                          {textoValidade(situacao.dias)}
                        </span>
                        {/* No celular, a data vem aqui, no lugar da coluna que some. */}
                        <span className="text-xs text-muted-foreground tabular-nums sm:hidden">
                          {format(parseISO(lote.validade), "dd/MM/yyyy")}
                        </span>
                        {situacao.estoqueBaixo && (
                          <span className="pl-[11px] text-xs text-muted-foreground">
                            Estoque baixo
                          </span>
                        )}
                        {destino && (
                          <span className="pl-[11px] text-xs font-medium">
                            {ROTULO_DESTINO[destino]}
                          </span>
                        )}
                      </span>
                    </TableCell>
                  </LinhaAnimada>
                )
              })}
            </AnimatePresence>
          </TableBody>
        </Table>
        {visiveis.length === 0 && (
          <VazioDoFiltro
            titulo="Nenhum lote com esses filtros"
            descricao="A busca olha o produto e o código do lote. Mude a busca ou os filtros."
            aoLimpar={() => setFiltros(null)}
          />
        )}
      </div>

      <BarraEmLote
        aberta={marcados.length > 0}
        texto={textoDosLotes(marcados.length)}
        nota={notaDosLotes(divisao.semDestino.length)}
        aoLimpar={() => setSelecionados(new Set())}
      >
        <BotaoAcao
          acao="editar"
          type="button"
          variant="outline"
          size="sm"
          className="max-md:h-11"
          disabled={divisao.devolver.length === 0}
          onClick={() => separar("devolucao", divisao.devolver)}
        >
          <ArrowLeftRightIcon data-icon="inline-start" />
          Devolver {plural(divisao.devolver.length, "lote", "lotes")}
        </BotaoAcao>
        <BotaoAcao
          acao="editar"
          type="button"
          size="sm"
          className="max-md:h-11"
          disabled={divisao.descartar.length === 0}
          onClick={() => separar("descarte", divisao.descartar)}
        >
          <Trash2Icon data-icon="inline-start" />
          Descartar {plural(divisao.descartar.length, "vencido", "vencidos")}
        </BotaoAcao>
      </BarraEmLote>
    </div>
  )
}
