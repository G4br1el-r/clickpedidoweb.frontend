"use client"

import NumberFlow from "@number-flow/react"
import {
  ArrowRightIcon,
  CheckIcon,
  MessageSquarePlusIcon,
  PlusIcon,
  ShoppingBagIcon,
  Trash2Icon,
} from "lucide-react"
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react"
import { useEffect, useId, useRef, useState } from "react"
import { toast } from "sonner"
import { Foto } from "@/components/foto"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { ID_AVISO_DESFAZER } from "@/lib/aviso-adicao"
import { gravarObservacaoNoRascunho, LIMITE_OBSERVACAO_PEDIDO, lerRascunho } from "@/lib/checkout"
import { faixaDaEntrega } from "@/lib/entrega"
import { emReais, formatoMoeda } from "@/lib/formato"
import { vibrar } from "@/lib/haptico"
import { useLoja } from "@/lib/loja-atual"
import { montarItemSacola } from "@/lib/produto"
import {
  calcularSubtotal,
  chavesRealcadas,
  descricaoDaQuantidade,
  faltaParaMinimo,
  type ItemRemovido,
  type ItemSacola,
  intercalarRemovidos,
  rotuloDoBotaoDaSacola,
  totalDoItem,
  useSacola,
} from "@/lib/sacola"
import { completaOMinimo } from "@/lib/sugestoes-sacola"
import type { Produto } from "@/lib/tipos"
import { SeletorQuantidade } from "./seletor-quantidade"

const CURVA_TELA = [0.77, 0, 0.175, 1] as const

function PrecoLinha({ item }: { item: ItemSacola }) {
  const descricao = descricaoDaQuantidade(item)
  return (
    <p className="flex shrink-0 flex-col items-end gap-0.5 leading-tight tabular-nums">
      {descricao && <span className="text-[13px] text-muted-foreground">{descricao}</span>}
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className="h-3.5 w-[3px] shrink-0 rounded-full bg-primary" />
        <NumberFlow
          value={totalDoItem(item)}
          locales="pt-BR"
          format={formatoMoeda}
          className="text-[15px] font-semibold tracking-[-0.01em]"
        />
      </span>
    </p>
  )
}

const ENTRADA_LINHA_S = 0.24
const SAIDA_LINHA_S = 0.22
const SAIDA_OPACIDADE_S = 0.1
const SAIDA_REDUZIDA_S = 0.12
const EASE_ENTRADA = [0.23, 1, 0.32, 1] as const
export const TEMPO_DESFAZER_MS = 5000
const PULSO_MINIMO_ESCALA = 1.03
const PULSO_MINIMO_S = 0.3
const REALCE_S = 0.9

function LinhaAnimada({
  children,
  chave,
  realce,
}: {
  children: React.ReactNode
  chave: string
  realce?: number
}) {
  const reduzido = useReducedMotion()
  return (
    <motion.li
      data-chave={chave}
      className="relative overflow-hidden"
      initial={reduzido ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={
        reduzido
          ? { opacity: 0, transition: { duration: SAIDA_REDUZIDA_S } }
          : {
              opacity: 0,
              height: 0,
              transition: {
                opacity: { duration: SAIDA_OPACIDADE_S },
                height: { duration: SAIDA_LINHA_S, ease: CURVA_TELA },
              },
            }
      }
      transition={{ duration: ENTRADA_LINHA_S, ease: EASE_ENTRADA }}
    >
      {realce !== undefined && (
        <motion.span
          key={realce}
          data-testid="realce-linha"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-lg bg-primary/10"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: REALCE_S, ease: "easeOut" }}
        />
      )}
      {children}
    </motion.li>
  )
}

function AvisoDesfazer({
  texto,
  nome,
  aoDesfazer,
  aoExpirar,
}: {
  texto: string
  nome?: string
  aoDesfazer: () => void
  aoExpirar: (tinhaFoco: boolean) => void
}) {
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const expirar = useRef(aoExpirar)
  expirar.current = aoExpirar

  useEffect(() => {
    botao.current?.focus({ preventScroll: true })
    const prazo = window.setTimeout(() => {
      expirar.current(Boolean(raiz.current?.contains(document.activeElement)))
    }, TEMPO_DESFAZER_MS)
    return () => window.clearTimeout(prazo)
  }, [])

  return (
    <div ref={raiz} className="flex min-h-14 items-center gap-3 py-1.5">
      <Trash2Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm leading-snug text-muted-foreground">
        {nome && <span className="font-medium text-foreground wrap-anywhere">{nome} </span>}
        {texto}
      </p>
      <Button
        ref={botao}
        type="button"
        variant="secondary"
        size="toque"
        className="h-11 w-auto shrink-0 rounded-full px-4"
        aria-label={`Desfazer: ${nome ? `${nome} ` : ""}${texto}`}
        onClick={aoDesfazer}
      >
        Desfazer
      </Button>
    </div>
  )
}

function LinhaSacola({
  item,
  posicao,
  aoRemover,
  aoAlterar,
  realce,
}: {
  item: ItemSacola
  posicao: number
  aoRemover: (item: ItemSacola, posicao: number) => void
  aoAlterar: (chave: string, quantidade: number) => void
  realce?: number
}) {
  return (
    <LinhaAnimada chave={`item:${item.chave}`} realce={realce}>
      <div className="flex gap-3 py-3.5">
        <Foto src={item.imagem} alt="" sizes="56px" className="size-14 shrink-0 rounded-xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-medium tracking-[-0.01em] wrap-anywhere">
              {item.nome}
            </p>
            {item.resumo.length > 0 && (
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                {item.resumo.join(" · ")}
              </p>
            )}
            {item.observacao && (
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                Observação: {item.observacao}
              </p>
            )}
          </div>
          <div className="flex items-end justify-between gap-3">
            <SeletorQuantidade
              tamanho="linha"
              nome={item.nome}
              valor={item.quantidade}
              aoMudar={(valor) => aoAlterar(item.chave, valor)}
              aoRemover={() => aoRemover(item, posicao)}
            />
            <PrecoLinha item={item} />
          </div>
        </div>
      </div>
    </LinhaAnimada>
  )
}

const CONFIRMACAO_ADICAO_MS = 1200
const ICONE_ENTRADA_S = 0.15
const ICONE_ESCALA_INICIAL = 0.5

function AdicionarMais({ produtos, falta }: { produtos: Produto[]; falta: number }) {
  const idTitulo = useId()
  const adicionar = useSacola((estado) => estado.adicionar)
  const reduzido = useReducedMotion()
  const [adicionados, setAdicionados] = useState<string[]>([])
  const [anuncio, setAnuncio] = useState("")
  const prazos = useRef(new Map<string, number>())

  useEffect(() => {
    const ativos = prazos.current
    return () => {
      for (const prazo of ativos.values()) window.clearTimeout(prazo)
    }
  }, [])

  function adicionarSugestao(produto: Produto) {
    vibrar()
    adicionar(montarItemSacola(produto, [], 1, ""))
    setAnuncio(`${produto.nome} adicionada`)
    setAdicionados((atuais) => [...atuais.filter((id) => id !== produto.id), produto.id])
    window.clearTimeout(prazos.current.get(produto.id))
    prazos.current.set(
      produto.id,
      window.setTimeout(() => {
        setAdicionados((atuais) => atuais.filter((id) => id !== produto.id))
      }, CONFIRMACAO_ADICAO_MS),
    )
  }

  if (produtos.length === 0) return null
  return (
    <section className="border-t border-border/70 px-5 py-3">
      <h3 id={idTitulo} className="text-sm font-medium">
        {falta > 0 ? "Adicionar mais" : "Combina com seu pedido"}
      </h3>
      <span role="status" className="sr-only">
        {anuncio}
      </span>
      <ul aria-labelledby={idTitulo} className="mt-1 divide-y divide-border/70">
        {produtos.map((produto) => {
          const confirmado = adicionados.includes(produto.id)
          return (
            <li key={produto.id} className="flex items-center gap-3 py-2">
              <Foto
                src={produto.imagem}
                alt=""
                sizes="40px"
                className="size-10 shrink-0 rounded-lg"
              />
              <p className="min-w-0 flex-1 text-sm leading-tight">
                <span className="block truncate font-medium">{produto.nome}</span>
                <span className="block truncate text-muted-foreground tabular-nums">
                  {emReais(produto.preco)}
                  {completaOMinimo(produto.preco, falta) && (
                    <>
                      {" · "}
                      <span className="text-sucesso">Completa o mínimo</span>
                    </>
                  )}
                </span>
              </p>
              <Button
                type="button"
                variant="secondary"
                size="toque"
                className="rounded-full"
                aria-label={confirmado ? `${produto.nome} adicionada` : `Adicionar ${produto.nome}`}
                onClick={() => adicionarSugestao(produto)}
              >
                <motion.span
                  key={confirmado ? "check" : "mais"}
                  aria-hidden="true"
                  className="flex"
                  initial={reduzido ? { opacity: 0 } : { opacity: 0, scale: ICONE_ESCALA_INICIAL }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: ICONE_ENTRADA_S, ease: EASE_ENTRADA }}
                >
                  {confirmado ? <CheckIcon /> : <PlusIcon />}
                </motion.span>
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ObservacaoDoPedido() {
  const { id: lojaId } = useLoja()
  const [texto, setTexto] = useState(() => lerRascunho(lojaId)?.observacao ?? "")
  const [aberta, setAberta] = useState(texto.length > 0)

  function mudar(valor: string) {
    setTexto(valor)
    gravarObservacaoNoRascunho(lojaId, valor)
  }

  if (!aberta) {
    return (
      <Button
        type="button"
        variant="ghost"
        className="-ml-2.5 h-11 w-fit gap-2 px-2.5 text-sm text-muted-foreground"
        onClick={() => setAberta(true)}
      >
        <MessageSquarePlusIcon data-icon="inline-start" />
        Adicionar observação ao pedido
      </Button>
    )
  }
  return (
    <Textarea
      autoFocus={texto.length === 0}
      aria-label="Observação do pedido"
      value={texto}
      maxLength={LIMITE_OBSERVACAO_PEDIDO}
      onChange={(evento) => mudar(evento.target.value)}
      placeholder="Ex.: tocar a campainha duas vezes"
      className="min-h-16 resize-none rounded-xl text-base"
    />
  )
}

export function ConteudoSacola({
  aoContinuar,
  botaoVazio,
  sugestoes = [],
  desfazer = "toast",
  aoAdicionarMais,
  realcarNovas = false,
}: {
  realcarNovas?: boolean
  aoContinuar: () => void
  aoAdicionarMais?: () => void
  botaoVazio?: React.ReactNode
  sugestoes?: Produto[]
  desfazer?: "toast" | "inline"
}) {
  const idFalta = useId()
  const lojaEscolhida = useLoja()
  const itens = useSacola((estado) => estado.itens)
  const esvaziar = useSacola((estado) => estado.esvaziar)
  const restaurarItens = useSacola((estado) => estado.restaurarItens)
  const removerItem = useSacola((estado) => estado.remover)
  const restaurar = useSacola((estado) => estado.restaurar)
  const [removidos, setRemovidos] = useState<ItemRemovido[]>([])
  const [esvaziada, setEsvaziada] = useState<ItemSacola[] | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const inline = desfazer === "inline"
  const alterarQuantidade = useSacola((estado) => estado.alterarQuantidade)
  const anteriores = useRef(itens)
  const alteradaAqui = useRef<string | null>(null)
  const [realce, setRealce] = useState<{ chaves: string[]; id: number }>({ chaves: [], id: 0 })
  const pulso = useAnimationControls()
  const reduzido = useReducedMotion()
  const linhas = intercalarRemovidos(itens, removidos)
  const subtotal = calcularSubtotal(itens)
  const { pedidoMinimo } = lojaEscolhida
  const falta = faltaParaMinimo(subtotal, pedidoMinimo)
  const total = subtotal

  useEffect(() => {
    const novas = chavesRealcadas(anteriores.current, itens).filter(
      (chave) => chave !== alteradaAqui.current,
    )
    anteriores.current = itens
    alteradaAqui.current = null
    if (realcarNovas && novas.length > 0) {
      setRealce((atual) => ({ chaves: novas, id: atual.id + 1 }))
    }
  }, [itens, realcarNovas])

  function alterarNaLinha(chave: string, quantidade: number) {
    alteradaAqui.current = chave
    alterarQuantidade(chave, quantidade)
  }

  function focarLinha(posicao: number) {
    requestAnimationFrame(() => {
      const contexto = raiz.current?.parentElement
      const linhas = contexto?.querySelectorAll<HTMLElement>("li[data-chave^='item:']") ?? []
      const alvo =
        linhas[posicao]?.querySelector<HTMLElement>("button") ??
        contexto?.querySelector<HTMLElement>('[data-testid="continuar"]')
      alvo?.focus({ preventScroll: true })
    })
  }

  function removerComDesfazer(item: ItemSacola, posicao: number) {
    removerItem(item.chave)
    if (!inline) {
      toast(`${item.nome} saiu da sacola`, {
        id: ID_AVISO_DESFAZER,
        icon: <Trash2Icon className="size-4" />,
        action: { label: "Desfazer", onClick: () => restaurar(item, posicao) },
      })
      return
    }
    setRemovidos((atuais) => [...atuais, { id: item.chave, item, posicao }])
  }

  function desfazerRemocao({ id, item, posicao }: ItemRemovido) {
    restaurar(item, posicao)
    setRemovidos((atuais) => atuais.filter((removido) => removido.id !== id))
    focarLinha(posicao)
  }

  function expirarRemocao({ id, posicao }: ItemRemovido, tinhaFoco: boolean) {
    setRemovidos((atuais) => atuais.filter((removido) => removido.id !== id))
    if (tinhaFoco) focarLinha(posicao)
  }

  function esvaziarComDesfazer() {
    const anteriores = itens
    esvaziar()
    if (!inline) {
      toast("Sacola esvaziada", {
        id: ID_AVISO_DESFAZER,
        icon: <Trash2Icon className="size-4" />,
        action: { label: "Desfazer", onClick: () => restaurarItens(anteriores) },
      })
      return
    }
    setEsvaziada(anteriores)
  }

  function pulsarMinimo() {
    if (reduzido) return
    void pulso.start({
      scale: [1, PULSO_MINIMO_ESCALA, 1],
      transition: { duration: PULSO_MINIMO_S, ease: EASE_ENTRADA },
    })
  }

  function continuar() {
    vibrar()
    if (falta > 0) {
      if (aoAdicionarMais) aoAdicionarMais()
      else pulsarMinimo()
      return
    }
    aoContinuar()
  }

  return (
    <>
      {esvaziada && (
        <div className="px-5">
          <AvisoDesfazer
            texto="Sacola esvaziada"
            aoDesfazer={() => {
              restaurarItens(esvaziada)
              setEsvaziada(null)
            }}
            aoExpirar={() => setEsvaziada(null)}
          />
        </div>
      )}
      {itens.length === 0 && removidos.length > 0 && (
        <ul className="px-5">
          {removidos.map((removido) => (
            <LinhaAnimada key={`removido:${removido.id}`} chave={`removido:${removido.id}`}>
              <AvisoDesfazer
                nome={removido.item.nome}
                texto="removido"
                aoDesfazer={() => desfazerRemocao(removido)}
                aoExpirar={(tinhaFoco) => expirarRemocao(removido, tinhaFoco)}
              />
            </LinhaAnimada>
          ))}
        </ul>
      )}
      {itens.length === 0 ? (
        <Empty className="gap-5 px-5 pt-6 pb-8">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="size-11 rounded-full [&_svg]:size-5">
              <ShoppingBagIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base font-semibold tracking-[-0.01em]">
              Sua sacola está vazia
            </EmptyTitle>
            <EmptyDescription>Escolha algo do cardápio para começar.</EmptyDescription>
          </EmptyHeader>
          {botaoVazio}
        </Empty>
      ) : (
        <>
          <motion.div
            animate={pulso}
            style={{ transformOrigin: "left center" }}
            className="px-5 pt-1 pb-3"
            data-testid="pedido-minimo"
          >
            {falta > 0 ? (
              <div className="flex flex-col gap-2">
                <p id={idFalta} className="text-sm font-medium tabular-nums">
                  Faltam {emReais(falta)} para o pedido mínimo
                </p>
                <Progress
                  value={Math.min(100, (subtotal / pedidoMinimo) * 100)}
                  aria-label="Progresso até o pedido mínimo"
                  className="[&_[data-slot=progress-indicator]]:duration-500 [&_[data-slot=progress-indicator]]:ease-saida"
                />
              </div>
            ) : (
              <p className="flex items-center gap-1.5 text-sm font-medium text-sucesso">
                <CheckIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
                Pedido mínimo atingido
              </p>
            )}
          </motion.div>

          {itens.length > 1 && (
            <div className="flex items-center justify-end border-t border-border/70 px-5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-mr-2.5 text-muted-foreground pointer-coarse:h-11"
                onClick={esvaziarComDesfazer}
              >
                <Trash2Icon data-icon="inline-start" />
                Esvaziar sacola
              </Button>
            </div>
          )}

          <div className="contents [@media(max-height:32rem)]:block [@media(max-height:32rem)]:min-h-0 [@media(max-height:32rem)]:flex-1 [@media(max-height:32rem)]:overflow-y-auto">
            <div
              ref={raiz}
              className="min-h-0 flex-1 overflow-y-auto border-t border-border/70 px-5 [@media(max-height:32rem)]:flex-none [@media(max-height:32rem)]:overflow-visible"
            >
              <ul className="divide-y divide-border/70">
                <AnimatePresence initial={false}>
                  {linhas.map((linha, indice) =>
                    linha.tipo === "item" ? (
                      <LinhaSacola
                        key={linha.item.chave}
                        item={linha.item}
                        posicao={
                          linhas.slice(0, indice).filter(({ tipo }) => tipo === "item").length
                        }
                        aoRemover={removerComDesfazer}
                        aoAlterar={alterarNaLinha}
                        realce={realce.chaves.includes(linha.item.chave) ? realce.id : undefined}
                      />
                    ) : (
                      <LinhaAnimada
                        key={`removido:${linha.removido.id}`}
                        chave={`removido:${linha.removido.id}`}
                      >
                        <AvisoDesfazer
                          nome={linha.removido.item.nome}
                          texto="removido"
                          aoDesfazer={() => desfazerRemocao(linha.removido)}
                          aoExpirar={(tinhaFoco) => expirarRemocao(linha.removido, tinhaFoco)}
                        />
                      </LinhaAnimada>
                    ),
                  )}
                </AnimatePresence>
              </ul>
            </div>

            <AdicionarMais produtos={sugestoes} falta={falta} />

            <div className="flex flex-col gap-3.5 border-t border-border/70 px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <ObservacaoDoPedido />
              <dl className="flex flex-col gap-1 text-sm tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Entrega</dt>
                  <dd className="text-right text-muted-foreground">
                    {faixaDaEntrega(lojaEscolhida.entrega.bairros) ?? "No próximo passo"}
                  </dd>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <dt className="text-base font-semibold tracking-[-0.01em]">Total sem entrega</dt>
                  <dd className="text-lg font-semibold tracking-[-0.015em]">
                    <NumberFlow value={total} locales="pt-BR" format={formatoMoeda} />
                  </dd>
                </div>
              </dl>
              <Button
                type="button"
                size="cta"
                className="w-full justify-between"
                onClick={continuar}
                aria-describedby={falta > 0 ? idFalta : undefined}
                data-testid="continuar"
              >
                {rotuloDoBotaoDaSacola(falta)}
                {falta === 0 ? (
                  <ArrowRightIcon className="size-5" aria-hidden="true" />
                ) : (
                  <PlusIcon className="size-5" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>
        </>
      )}
    </>
  )
}
