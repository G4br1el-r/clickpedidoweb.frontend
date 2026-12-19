"use client"

import NumberFlow from "@number-flow/react"
import { AnimatePresence } from "motion/react"
import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Pedido, StatusPedido } from "@/lib/admin/dados/tipos"
import {
  useExibicaoDePedidos,
  useExibicaoDePedidosCarregada,
} from "@/lib/admin/exibicao-de-pedidos"
import {
  contarItensDasPaginas,
  cortarEmPaginas,
  cortesUniformes,
  escalaParaCaber,
  fatiaPorCortes,
  SEGUNDOS_PARA_PASSAR_SOZINHO,
  totalDePaginas,
} from "@/lib/admin/regras/exibicao"
import { tomDoStatus } from "@/lib/admin/regras/status"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { cn } from "@/lib/utils"
import { Traco } from "../traco"
import { BotaoProntos } from "./botao-prontos"
import { Paginador } from "./paginador"
import { TabelaDePedidos } from "./tabela-de-pedidos"

const MS_POR_SEGUNDO = 1000
const PRIMEIRA_PAGINA = 0
const TABELA = "tabela"
const FILA_UNICA = "fila"
const GRADE_DA_FILA = "grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] items-start gap-3"
const FOLGA_DO_ANEL_PX = 4
const PASSO = 1
const TOLERANCIA_DE_ALTURA_PX = 1
const TENTATIVAS_DE_ESCALA = 8
const DIFERENCA_DE_ESCALA_QUE_BASTA = 0.02
const ALTURA_DO_PALCO_NA_TELA = "max(20rem, calc(100dvh - 22rem))"

function medirCortes(secao: HTMLElement, alturaDisponivel: number): number[] {
  const linhas = secao.querySelector("tbody")
    ? Array.from(secao.querySelectorAll<HTMLElement>("tbody tr"))
    : Array.from(secao.children).filter(
        (filho): filho is HTMLElement => filho instanceof HTMLElement && filho.tagName !== "H2",
      )
  if (linhas.length === 0) return []
  const alturas = linhas.map((linha) => linha.offsetHeight)
  const folga = parseFloat(getComputedStyle(secao).rowGap) || 0
  const soma = alturas.reduce((total, altura) => total + altura, 0)
  const cabecalho = secao.offsetHeight - soma - folga * (linhas.length - PASSO)
  return cortarEmPaginas(alturas, alturaDisponivel + TOLERANCIA_DE_ALTURA_PX, cabecalho, folga)
}

function medirCortesDaGrade(grade: HTMLElement, alturaDisponivel: number): number[] {
  const cartoes = Array.from(grade.children).filter(
    (filho): filho is HTMLElement => filho instanceof HTMLElement,
  )
  const linhas = new Map<number, HTMLElement[]>()
  for (const cartao of cartoes) {
    const linha = linhas.get(cartao.offsetTop) ?? []
    linha.push(cartao)
    linhas.set(cartao.offsetTop, linha)
  }
  const ordenadas = [...linhas.entries()].sort(([a], [b]) => a - b).map(([, linha]) => linha)
  const alturas = ordenadas.map((linha) => Math.max(...linha.map((cartao) => cartao.offsetHeight)))
  const folga = parseFloat(getComputedStyle(grade).rowGap) || 0
  const linhasPorPagina = cortarEmPaginas(
    alturas,
    alturaDisponivel + TOLERANCIA_DE_ALTURA_PX,
    0,
    folga,
  )
  return contarItensDasPaginas(
    linhasPorPagina,
    ordenadas.map((linha) => linha.length),
  )
}

function digitando(alvo: EventTarget | null) {
  return (
    alvo instanceof HTMLElement &&
    alvo.closest("input, textarea, select, [contenteditable]") !== null
  )
}

export type ColunaDeExibicao = {
  id: string
  titulo: string
  status: StatusPedido
  pedidos: Pedido[]
}

/**
 * Os pedidos em colunas por status, em cards, ou numa tabela única. Rolar deixa a página crescer;
 * Paginar corta em levas que cabem na tela, sem barra de rolagem, e a tela inteira troca de leva
 * (todas as colunas juntas); Tudo junto encolhe para caber todos. Quando um pedido sai, o mais
 * antigo da leva seguinte da mesma coluna sobe para o lugar dele.
 */
export function ExibicaoDePedidos({
  colunas,
  pedidos,
  emColunas,
  agora,
  naTv,
  renderCard,
  vazioDaColuna,
  mostrarTotal = true,
  aoAbrir,
  vazio,
  porPaginaFixo,
  prontos,
  emFila = false,
}: {
  colunas: ColunaDeExibicao[]
  pedidos: Pedido[]
  emColunas: boolean
  agora: Date
  naTv: boolean
  renderCard: (pedido: Pedido) => ReactElement
  vazioDaColuna: (colunaId: string) => string
  mostrarTotal?: boolean
  aoAbrir: (pedido: Pedido) => void
  vazio: ReactNode
  porPaginaFixo?: number
  prontos?: Pedido[]
  emFila?: boolean
}) {
  useExibicaoDePedidosCarregada()
  const visao = useExibicaoDePedidos((estado) => estado.visao)
  const modo = useExibicaoDePedidos((estado) => (naTv ? estado.modoDaTv : estado.modoDaTela))
  const passarSozinho = useExibicaoDePedidos((estado) => estado.passarSozinho)
  const palco = useRef<HTMLDivElement>(null)
  const interno = useRef<HTMLDivElement>(null)
  const [pagina, setPagina] = useState(PRIMEIRA_PAGINA)
  const [medidos, setMedidos] = useState<Record<string, number[]>>({})
  const secoes = useRef<Record<string, HTMLElement | null>>({})
  const [escala, setEscala] = useState(1)
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 })

  const paginando = modo === "paginar"
  const tabela = visao === "tabela"
  const kds = naTv && emFila && !tabela
  const chavesDoQuadro = new Set(
    colunas.flatMap((coluna) => coluna.pedidos.map((pedido) => chaveDaLinha(pedido))),
  )
  const itensDaFila = kds
    ? pedidos.filter((pedido) => chavesDoQuadro.has(chaveDaLinha(pedido)))
    : []
  const listas = tabela
    ? [{ id: TABELA, itens: pedidos }]
    : kds
      ? [{ id: FILA_UNICA, itens: itensDaFila }]
      : colunas.map((coluna) => ({ id: coluna.id, itens: coluna.pedidos }))
  const maiorLista = Math.max(0, ...listas.map((lista) => lista.itens.length))
  const cortesDe = (id: string, total: number): number[] => {
    if (porPaginaFixo !== undefined) return cortesUniformes(total, porPaginaFixo)
    const medido = medidos[id]
    const confere = medido?.reduce((soma, quantos) => soma + quantos, 0) === total
    return medido && confere ? medido : total > 0 ? [total] : []
  }
  const quadroPaginado = paginando && emColunas && !tabela && !kds
  const colunasPorTela = Math.max(PASSO, colunas.length)
  const pedacosDoExcesso = quadroPaginado
    ? colunas.flatMap((coluna) =>
        cortesDe(coluna.id, coluna.pedidos.length)
          .slice(PASSO)
          .map((_, posicao) => ({ coluna, corte: PASSO + posicao })),
      )
    : []
  const totalDeLevas = quadroPaginado
    ? PASSO + Math.ceil(pedacosDoExcesso.length / colunasPorTela)
    : paginando
      ? totalDePaginas(listas.map((lista) => cortesDe(lista.id, lista.itens.length)))
      : PASSO
  const levaAtual = Math.min(pagina, totalDeLevas - PASSO)
  const fatiar = (id: string, itens: Pedido[]) =>
    paginando ? fatiaPorCortes(itens, cortesDe(id, itens.length), levaAtual) : itens
  const fatia = { pagina: levaAtual, total: totalDeLevas }

  useEffect(() => {
    const el = palco.current
    if (!el) return
    const observador = new ResizeObserver(([entrada]) => {
      if (!entrada) return
      setTamanho({
        largura: Math.round(entrada.contentRect.width),
        altura: Math.round(entrada.contentRect.height),
      })
    })
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  const contextoMedido = useRef("")
  const medirNoProximo = useRef(false)
  useLayoutEffect(() => {
    const el = palco.current
    if (!el || !paginando || porPaginaFixo !== undefined) return
    const contexto = `${visao}|${listas.map((lista) => lista.itens.length).join(",")}|${emColunas}|${tamanho.largura}|${tamanho.altura}`
    if (contexto !== contextoMedido.current) {
      contextoMedido.current = contexto
      medirNoProximo.current = true
      setMedidos({})
      return
    }
    if (!medirNoProximo.current) return
    medirNoProximo.current = false
    const medidas: Record<string, number[]> = {}
    for (const lista of listas) {
      const secao = secoes.current[lista.id]
      if (secao)
        medidas[lista.id] = (lista.id === FILA_UNICA ? medirCortesDaGrade : medirCortes)(
          secao,
          el.clientHeight - FOLGA_DO_ANEL_PX * 2,
        )
    }
    setMedidos(medidas)
  })

  // biome-ignore lint/correctness/useExhaustiveDependencies: refazer a escala quando muda o que cabe
  useLayoutEffect(() => {
    const el = palco.current
    const conteudo = interno.current
    if (modo !== "junto" || !el || !conteudo) {
      setEscala(1)
      return
    }
    const altura = el.clientHeight
    let atual = 1
    for (let tentativa = 0; tentativa < TENTATIVAS_DE_ESCALA; tentativa += PASSO) {
      conteudo.style.width = `${100 / atual}%`
      const proxima = escalaParaCaber(altura, conteudo.offsetHeight)
      if (Math.abs(proxima - atual) < DIFERENCA_DE_ESCALA_QUE_BASTA) {
        atual = proxima
        break
      }
      atual = (atual + proxima) / 2
    }
    setEscala(atual)
  }, [modo, visao, maiorLista, emColunas, tamanho.largura, tamanho.altura])

  useEffect(() => {
    if (!paginando || fatia.total <= PASSO) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (digitando(evento.target)) return
      if (evento.key === "ArrowRight")
        setPagina(fatia.pagina + PASSO >= fatia.total ? PRIMEIRA_PAGINA : fatia.pagina + PASSO)
      if (evento.key === "ArrowLeft")
        setPagina(fatia.pagina === PRIMEIRA_PAGINA ? fatia.total - PASSO : fatia.pagina - PASSO)
    }
    document.addEventListener("keydown", aoTeclar)
    return () => document.removeEventListener("keydown", aoTeclar)
  }, [paginando, fatia.pagina, fatia.total])

  useEffect(() => {
    if (!paginando || !passarSozinho || fatia.total <= PASSO) return
    const relogio = setInterval(
      () => setPagina((atual) => (atual + PASSO >= fatia.total ? PRIMEIRA_PAGINA : atual + PASSO)),
      SEGUNDOS_PARA_PASSAR_SOZINHO * MS_POR_SEGUNDO,
    )
    return () => clearInterval(relogio)
  }, [paginando, passarSozinho, fatia.total])

  if (maiorLista === 0 && pedidos.length === 0) return vazio

  const secao = (
    coluna: ColunaDeExibicao,
    comTitulo: boolean,
    itensDaTela: Pedido[] = fatiar(coluna.id, coluna.pedidos),
    chave: string = coluna.id,
    medir = true,
  ) => {
    const itens = itensDaTela
    return (
      <section
        key={chave}
        aria-label={`${coluna.titulo}, ${coluna.pedidos.length}`}
        className="min-w-0 md:px-3 md:first:pl-0 md:last:pr-0"
      >
        <div
          ref={(el) => {
            if (medir) secoes.current[coluna.id] = el
          }}
          className="flex flex-col gap-2.5"
        >
          {comTitulo && (
            <h2 className="flex items-center gap-2 pb-1 text-[15px] font-semibold">
              <Traco tom={tomDoStatus(coluna.status)} />
              {coluna.titulo}
              <span className="ml-auto text-[13px] font-medium text-muted-foreground tabular-nums">
                <NumberFlow value={coluna.pedidos.length} />
              </span>
            </h2>
          )}
          {coluna.pedidos.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-3 py-8 text-center text-[13px] text-balance text-muted-foreground">
              {vazioDaColuna(coluna.id)}
            </p>
          ) : (
            <AnimatePresence initial={false}>
              {itens.map((item) => renderCard(item))}
            </AnimatePresence>
          )}
        </div>
      </section>
    )
  }

  const restantes = kds
    ? itensDaFila.length -
      cortesDe(FILA_UNICA, itensDaFila.length)
        .slice(PRIMEIRA_PAGINA, levaAtual + PASSO)
        .reduce((soma, quantos) => soma + quantos, 0)
    : 0

  const corpo = kds ? (
    <div
      ref={(el) => {
        secoes.current[FILA_UNICA] = el
      }}
      className={GRADE_DA_FILA}
    >
      <AnimatePresence initial={false}>
        {fatiar(FILA_UNICA, itensDaFila).map((item) => renderCard(item))}
      </AnimatePresence>
    </div>
  ) : tabela ? (
    <div
      ref={(el) => {
        secoes.current[TABELA] = el
      }}
    >
      <TabelaDePedidos
        pedidos={fatiar(TABELA, pedidos)}
        agora={agora}
        mostrarTotal={mostrarTotal}
        aoAbrir={aoAbrir}
      />
    </div>
  ) : emColunas ? (
    <section
      aria-label="Quadro de pedidos"
      className="grid items-stretch divide-x divide-border/70"
      style={{ gridTemplateColumns: `repeat(${colunas.length}, minmax(0, 1fr))` }}
    >
      {quadroPaginado && levaAtual > PRIMEIRA_PAGINA
        ? pedacosDoExcesso
            .slice(
              (levaAtual - PASSO) * colunasPorTela,
              (levaAtual - PASSO + PASSO) * colunasPorTela,
            )
            .map(({ coluna, corte }) =>
              secao(
                coluna,
                true,
                fatiaPorCortes(coluna.pedidos, cortesDe(coluna.id, coluna.pedidos.length), corte),
                `${coluna.id}-${corte}`,
                false,
              ),
            )
        : colunas.map((coluna) => secao(coluna, true))}
    </section>
  ) : (
    <Tabs defaultValue={colunas[0]?.id}>
      <TabsList className="w-full">
        {colunas.map((coluna) => (
          <TabsTrigger
            key={coluna.id}
            value={coluna.id}
            className="gap-1.5 text-foreground/80 dark:text-foreground/80"
          >
            <Traco tom={tomDoStatus(coluna.status)} className="h-3" />
            {coluna.titulo}
            <span className="text-xs tabular-nums">{coluna.pedidos.length}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {colunas.map((coluna) => (
        <TabsContent key={coluna.id} value={coluna.id}>
          {secao(coluna, false)}
        </TabsContent>
      ))}
    </Tabs>
  )

  const comAlturaFixa = modo !== "rolar"
  return (
    <div className={cn("flex flex-col gap-3", naTv && comAlturaFixa && "min-h-0 flex-1")}>
      {prontos && !tabela && (
        <div className="flex justify-end">
          <BotaoProntos pedidos={prontos} renderCard={renderCard} />
        </div>
      )}
      <div
        ref={palco}
        data-modo={modo}
        className={cn(
          comAlturaFixa && "-m-1 overflow-hidden p-1",
          naTv && comAlturaFixa && "min-h-0 flex-1",
        )}
        style={comAlturaFixa && !naTv ? { height: ALTURA_DO_PALCO_NA_TELA } : undefined}
      >
        <div
          ref={interno}
          style={
            modo === "junto"
              ? {
                  transform: `scale(${escala})`,
                  transformOrigin: "top left",
                  width: `${100 / escala}%`,
                }
              : undefined
          }
        >
          {corpo}
        </div>
      </div>
      {restantes > 0 && (
        <p role="status" className="text-center text-sm text-muted-foreground tabular-nums">
          {`+${restantes} ${restantes === 1 ? "pedido" : "pedidos"} na fila`}
        </p>
      )}
      {paginando && (
        <Paginador pagina={fatia.pagina} total={fatia.total} aoMudar={setPagina} grande={naTv} />
      )}
    </div>
  )
}
