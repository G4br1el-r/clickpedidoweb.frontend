"use client"

import { PackagePlusIcon, PlusIcon, SearchXIcon, TagsIcon } from "lucide-react"
import { AnimatePresence, useIsPresent } from "motion/react"
import Link from "next/link"
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useCallback, useMemo } from "react"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCategorias, useProdutos } from "@/lib/admin/dados/consultas-cardapio"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { Categoria, Produto } from "@/lib/admin/dados/tipos"
import type { ValoresDosFiltros } from "@/lib/admin/filtros/estado"
import {
  camposDosFiltrosDoCardapio,
  filtrarProdutos,
  ORDENS_DO_CARDAPIO,
  type OrdemDoCardapio,
  ordenarProdutos,
  SITUACOES_DO_PRODUTO,
  type SituacaoProduto,
  VISOES_PRONTAS_DO_CARDAPIO,
} from "@/lib/admin/regras/cardapio"
import { temRecurso, tituloDoModulo } from "@/lib/admin/segmentos-painel"
import { agruparPorFilial } from "@/lib/filiais/agrupar-por-filial"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import type { FilialId } from "@/lib/filiais/tipos"
import { plural } from "@/lib/formato"
import { BotaoAcao } from "../acao-protegida"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { BuscaDaLista } from "../filtros/busca-da-lista"
import { ChipsDosFiltros } from "../filtros/chips-dos-filtros"
import { FiltrosDaLista } from "../filtros/filtros-da-lista"
import { BlocoEntrando } from "../movimento/entrada-admin"
import { AtualizandoLista } from "./atualizando-lista"
import { BarraDeLoteCardapio } from "./barra-de-lote-cardapio"
import { EsqueletoCardapio } from "./esqueletos-cardapio"
import { FormularioProduto } from "./formulario-produto"
import { LinhaProduto } from "./linha-produto"
import { useLoteCardapio } from "./use-lote-cardapio"

const PARAMETROS = {
  busca: parseAsString.withDefault(""),
  categoria: parseAsArrayOf(parseAsString).withDefault([]),
  situacao: parseAsArrayOf(parseAsStringLiteral(SITUACOES_DO_PRODUTO)).withDefault([]),
  ordem: parseAsStringLiteral(ORDENS_DO_CARDAPIO).withDefault("cardapio"),
}

const ROTULO_DA_ORDEM: Record<OrdemDoCardapio, string> = {
  cardapio: "Ordem do cardápio",
  nome: "Nome",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  "menor-margem": "Menor margem",
}

const PARAMETROS_DO_PRODUTO = {
  produto: parseAsString,
  filial: parseAsString,
}

/** Produto aberto no formulário: `?produto=novo` ou o id. */
export function useProdutoAberto() {
  const [{ produto, filial }, definir] = useQueryStates(PARAMETROS_DO_PRODUTO, {
    history: "push",
  })
  const abrir = useCallback(
    (id: string, filialId?: FilialId) => definir({ produto: id, filial: filialId ?? null }),
    [definir],
  )
  const fechar = useCallback(() => definir({ produto: null, filial: null }), [definir])
  return { produto, filial, abrir, fechar }
}

/**
 * Uma categoria da lista. Direta no `AnimatePresence`: quando o filtro esvazia a categoria,
 * ela some com um fade e, nesse meio tempo, já não conta para o leitor de tela.
 */
function SecaoDaCategoria({
  categoria,
  produtos,
  mostrarBalcao,
  marcados,
  bloqueado,
  nivelDoTitulo,
  aoMarcar,
  aoEditar,
}: {
  categoria: Categoria
  produtos: Produto[]
  mostrarBalcao: boolean
  marcados: ReadonlySet<string>
  bloqueado: (produto: Produto) => boolean
  nivelDoTitulo: "h2" | "h3"
  aoMarcar: (produto: Produto) => void
  aoEditar: (produto: Produto) => void
}) {
  const Titulo = nivelDoTitulo
  const presente = useIsPresent()
  return (
    // Listas longas (a adega tem 255 produtos): o navegador só desenha o que aparece.
    <BlocoEntrando
      como="section"
      aria-label={`${categoria.nome}, ${plural(produtos.length, "produto", "produtos")}`}
      aria-hidden={presente ? undefined : true}
      className="flex flex-col [contain-intrinsic-size:auto_480px] [content-visibility:auto]"
    >
      <div className="flex items-baseline gap-2.5 border-b border-border/70 pb-2.5">
        <Titulo className="text-[15px] font-semibold tracking-[-0.01em]">{categoria.nome}</Titulo>
        <span className="text-[13px] text-muted-foreground tabular-nums">{produtos.length}</span>
        {!categoria.ativa && (
          <span className="text-[13px] text-muted-foreground">· Categoria oculta no cardápio</span>
        )}
      </div>
      {/* A linha decide o layout pelo espaço da lista, não pela janela: com a lateral aberta, o tablet tem pouco espaço. */}
      <ul className="@container flex flex-col divide-y divide-border/70">
        <AnimatePresence>
          {produtos.map((produto, indice) => (
            <LinhaProduto
              key={chaveDaLinha(produto)}
              produto={produto}
              indice={indice}
              mostrarBalcao={mostrarBalcao}
              marcado={marcados.has(chaveDaLinha(produto))}
              bloqueado={bloqueado(produto)}
              aoMarcar={() => aoMarcar(produto)}
              aoEditar={() => aoEditar(produto)}
            />
          ))}
        </AnimatePresence>
      </ul>
    </BlocoEntrando>
  )
}

function SecoesDasCategorias({
  categorias,
  produtos,
  mostrarBalcao,
  lote,
  nivelDoTitulo,
  aoEditar,
}: {
  categorias: Categoria[]
  produtos: Produto[]
  mostrarBalcao: boolean
  lote: ReturnType<typeof useLoteCardapio>
  nivelDoTitulo: "h2" | "h3"
  aoEditar: (produto: Produto) => void
}) {
  return (
    <AnimatePresence>
      {categorias.map((categoria) => {
        const daCategoria = produtos.filter(
          (produto) =>
            produto.categoriaId === categoria.id && produto.filialId === categoria.filialId,
        )
        if (daCategoria.length === 0) return null
        return (
          <SecaoDaCategoria
            key={chaveDaLinha(categoria)}
            categoria={categoria}
            produtos={daCategoria}
            mostrarBalcao={mostrarBalcao}
            marcados={lote.marcados}
            bloqueado={lote.bloqueado}
            nivelDoTitulo={nivelDoTitulo}
            aoMarcar={lote.marcar}
            aoEditar={aoEditar}
          />
        )
      })}
    </AnimatePresence>
  )
}

/** Cardápio da loja: produtos por categoria, com busca, filtros e ações na própria linha. */
export function PaginaCardapio() {
  const { segmento, escopo, filiais } = useEscopoDoAdmin()
  const {
    data: produtos,
    isFetching,
    isError: produtosFalhou,
    refetch: recarregarProdutos,
  } = useProdutos()
  const {
    data: categorias,
    isError: categoriasFalhou,
    refetch: recarregarCategorias,
  } = useCategorias()
  const [filtros, setFiltros] = useQueryStates(PARAMETROS)
  const { abrir: abrirProduto } = useProdutoAberto()
  const mostrarBalcao = temRecurso(segmento, "precoBalcao")

  const filtrosDaLista = useMemo(
    () => ({ busca: filtros.busca, categorias: filtros.categoria, situacoes: filtros.situacao }),
    [filtros.busca, filtros.categoria, filtros.situacao],
  )
  const filtrados = useMemo(
    () =>
      produtos ? ordenarProdutos(filtrarProdutos(produtos, filtrosDaLista), filtros.ordem) : [],
    [produtos, filtrosDaLista, filtros.ordem],
  )
  const campos = useMemo(
    () => camposDosFiltrosDoCardapio(produtos ?? [], categorias ?? [], filtrosDaLista),
    [produtos, categorias, filtrosDaLista],
  )
  const valores: ValoresDosFiltros = { situacao: filtros.situacao, categoria: filtros.categoria }
  const mudarFiltros = (novos: ValoresDosFiltros) =>
    setFiltros({
      situacao: novos.situacao?.length ? (novos.situacao as SituacaoProduto[]) : null,
      categoria: novos.categoria?.length ? [...novos.categoria] : null,
    })
  const limpar = () => setFiltros({ busca: null, categoria: null, situacao: null })
  const lote = useLoteCardapio(filtrados, produtos)
  const filialDoLote = lote.selecionados[0]?.filialId
  const categoriasDoLote = useMemo(
    () => (categorias ?? []).filter((categoria) => categoria.filialId === filialDoLote),
    [categorias, filialDoLote],
  )
  const grupos = useMemo(() => agruparPorFilial(filtrados, filiais), [filtrados, filiais])
  const editar = (produto: Produto) =>
    abrirProduto(produto.id, escopo.consolidado ? produto.filialId : undefined)

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo={tituloDoModulo("cardapio", segmento)}
        resumo="Edite o preço direto na linha: Enter salva, Esc desfaz. Marque vários produtos para mudar de uma vez."
        acoes={
          <>
            <Button asChild variant="outline" size="sm" className="max-md:h-11">
              <Link href="/admin/categorias">
                <TagsIcon data-icon="inline-start" />
                Categorias
              </Link>
            </Button>
            <BotaoAcao
              acao="criar"
              type="button"
              size="sm"
              className="active:scale-[0.97] max-md:h-11"
              onClick={() => abrirProduto("novo")}
            >
              <PlusIcon data-icon="inline-start" />
              Novo produto
            </BotaoAcao>
          </>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <BuscaDaLista
            rotulo="Buscar produto"
            placeholder="Nome ou descrição"
            valor={filtros.busca}
            aoMudar={(busca) => setFiltros({ busca: busca || null })}
            className="flex-1 md:w-80 md:flex-none"
          />
          <FiltrosDaLista
            tela="cardapio"
            campos={campos}
            valores={valores}
            aoMudar={mudarFiltros}
            resultados={filtrados.length}
            rotuloResultados={(quantos) => plural(quantos, "produto", "produtos")}
            visoesProntas={VISOES_PRONTAS_DO_CARDAPIO}
          />
        </div>
        <ChipsDosFiltros campos={campos} valores={valores} aoMudar={mudarFiltros} />
      </div>

      {!produtos || !categorias ? (
        produtosFalhou || categoriasFalhou ? (
          <FalhaAoCarregar
            titulo="Não foi possível carregar o cardápio"
            aoTentar={() => {
              recarregarProdutos()
              recarregarCategorias()
            }}
          />
        ) : (
          <EsqueletoCardapio />
        )
      ) : produtos.length === 0 ? (
        <BlocoEntrando>
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PackagePlusIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhum produto cadastrado ainda</EmptyTitle>
              <EmptyDescription>
                Cadastre os produtos para eles aparecerem na loja, no PDV e no garçom.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <BotaoAcao acao="criar" type="button" size="sm" onClick={() => abrirProduto("novo")}>
                <PlusIcon data-icon="inline-start" />
                Criar o primeiro produto
              </BotaoAcao>
            </EmptyContent>
          </Empty>
        </BlocoEntrando>
      ) : filtrados.length === 0 ? (
        <BlocoEntrando>
          <Empty className="border-t border-border/70">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchXIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhum produto com esses filtros</EmptyTitle>
              <EmptyDescription>
                A busca olha o nome e a descrição. Mude a busca, a categoria ou a situação.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" size="sm" onClick={limpar}>
                Limpar filtros
              </Button>
            </EmptyContent>
          </Empty>
        </BlocoEntrando>
      ) : (
        <div className="relative flex flex-col gap-4">
          <AtualizandoLista atualizando={isFetching} rotulo="Atualizando o cardápio" />
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="marcar-todos-cardapio"
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm md:min-h-8"
            >
              <Checkbox
                id="marcar-todos-cardapio"
                aria-label="Marcar todos os visíveis"
                checked={lote.estadoGeral}
                onCheckedChange={(marcar) => lote.marcarTodos(marcar === true)}
                className="max-md:size-5"
              />
              <span>
                Marcar todos<span className="max-sm:hidden"> os visíveis</span>
              </span>
            </label>
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-muted-foreground tabular-nums max-sm:hidden">
                {plural(filtrados.length, "produto", "produtos")}
              </span>
              <Select
                value={filtros.ordem}
                onValueChange={(ordem) =>
                  setFiltros({ ordem: ordem === "cardapio" ? null : (ordem as OrdemDoCardapio) })
                }
              >
                <SelectTrigger aria-label="Ordenar">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  {ORDENS_DO_CARDAPIO.map((ordem) => (
                    <SelectItem key={ordem} value={ordem}>
                      {ROTULO_DA_ORDEM[ordem]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-8">
            {escopo.consolidado ? (
              grupos.map(({ filial, itens }) => (
                <section
                  key={filial.id}
                  aria-label={`Filial ${filial.nome}`}
                  className="flex flex-col gap-5"
                >
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-lg font-semibold tracking-[-0.01em]">{filial.nome}</h2>
                    <span className="text-[13px] text-muted-foreground tabular-nums">
                      {plural(itens.length, "produto", "produtos")}
                    </span>
                  </div>
                  <div className="flex flex-col gap-8">
                    <SecoesDasCategorias
                      categorias={categorias.filter(
                        (categoria) => categoria.filialId === filial.id,
                      )}
                      produtos={itens}
                      mostrarBalcao={mostrarBalcao}
                      lote={lote}
                      nivelDoTitulo="h3"
                      aoEditar={editar}
                    />
                  </div>
                </section>
              ))
            ) : (
              <SecoesDasCategorias
                categorias={categorias}
                produtos={filtrados}
                mostrarBalcao={mostrarBalcao}
                lote={lote}
                nivelDoTitulo="h2"
                aoEditar={editar}
              />
            )}
          </div>
        </div>
      )}

      <BarraDeLoteCardapio
        selecionados={lote.selecionados}
        categorias={categoriasDoLote}
        aoAplicar={lote.aplicar}
        aoAjustarPreco={lote.ajustarPreco}
        aoOfertar={lote.ofertar}
        aoLimpar={lote.limpar}
        aplicando={lote.aplicando}
      />

      <FormularioProduto />
    </div>
  )
}
