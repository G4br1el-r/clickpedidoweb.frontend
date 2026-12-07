"use client"

import {
  ArrowLeftIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  InfoIcon,
  ShoppingBagIcon,
} from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { AlternarTema } from "@/components/alternar-tema"
import { Dica } from "@/components/dica"
import { useRelogio } from "@/components/pedido/use-relogio"
import { registroSegmentos } from "@/components/segmentos/registro"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { previaDoAcompanhamento } from "@/lib/acompanhamento"
import {
  ATE_DIGITAR_MS,
  horaDaMensagem,
  LEITURA_MS,
  type MensagemDaLoja,
  mensagensDaConversa,
  PAUSA_MS,
  RESPOSTAS_RAPIDAS,
  type RespostaRapidaId,
  respostaRapida,
  rodapeDaConversa,
  tempoDigitando,
} from "@/lib/conversa"
import { emReais } from "@/lib/formato"
import { vibrar } from "@/lib/haptico"
import { useLoja } from "@/lib/loja-atual"
import { proximaMudanca, situacaoDoPedido } from "@/lib/pedido"
import { type Pedido, totalDoItem, useSacola } from "@/lib/sacola"
import { cn } from "@/lib/utils"

const CURVA = [0.23, 1, 0.32, 1] as const

const PERTO_DO_FIM_PX = 240

type Lado = "loja" | "cliente"

function Entrada({
  lado,
  atraso = 0,
  children,
}: {
  lado: Lado
  atraso?: number
  children: ReactNode
}) {
  const reduzido = useReducedMotion()
  return (
    <motion.div
      className={cn("flex", lado === "cliente" ? "justify-end" : "justify-start")}
      style={{ transformOrigin: lado === "cliente" ? "100% 100%" : "0% 100%" }}
      initial={reduzido ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reduzido ? 0.16 : 0.28, ease: CURVA, delay: atraso }}
    >
      {children}
    </motion.div>
  )
}

function Balao({
  lado,
  bico = true,
  className,
  children,
}: {
  lado: Lado
  bico?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "relative rounded-[18px] px-3.5 pt-2 pb-1.5 text-[15px] leading-[1.45]",
        lado === "loja"
          ? "border border-border/70 bg-card text-card-foreground"
          : "bg-secondary text-secondary-foreground",
        bico && (lado === "loja" ? "rounded-tl-md" : "rounded-tr-md"),
        className,
      )}
    >
      {children}
    </div>
  )
}

function Hora({ hora, children }: { hora?: string; children?: ReactNode }) {
  if (!hora) return null
  return (
    <span className="flex items-center justify-end gap-1 text-xs leading-none text-muted-foreground tabular-nums">
      {hora}
      {children}
    </span>
  )
}

function MensagemLoja({
  texto,
  hora,
  bico,
  children,
}: {
  texto: string
  hora?: string
  bico: boolean
  children?: ReactNode
}) {
  return (
    <Entrada lado="loja">
      <article className="max-w-[85%] md:max-w-md">
        <Balao lado="loja" bico={bico}>
          <p>
            {texto}
            {hora && !children && <span aria-hidden="true" className="inline-block w-10" />}
          </p>
          {children}
          {hora && children ? (
            <div className="mt-1">
              <Hora hora={hora} />
            </div>
          ) : (
            hora && (
              <span className="absolute right-3 bottom-2">
                <Hora hora={hora} />
              </span>
            )
          )}
        </Balao>
      </article>
    </Entrada>
  )
}

function CodigoPix({ codigo, pago }: { codigo: string; pago: boolean }) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
    } catch {
      return
    } finally {
      vibrar()
      toast.success("Código Pix copiado")
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-border/70 pt-2">
      <p className="truncate rounded-lg bg-secondary px-2.5 py-2 font-mono text-xs text-muted-foreground">
        {codigo}
      </p>
      {pago ? (
        <p className="flex items-center gap-1.5 text-[13px] font-medium text-sucesso">
          <CheckIcon aria-hidden="true" className="size-3.5" />
          Pago
        </p>
      ) : (
        <Button type="button" variant="outline" className="h-11 w-full rounded-xl" onClick={copiar}>
          <CopyIcon data-icon="inline-start" />
          Copiar
        </Button>
      )}
    </div>
  )
}

function CartaoAcompanhar({ estado, detalhe }: { estado: string; detalhe: string }) {
  return (
    <Link
      href="/pedido"
      className="mt-2 flex items-center gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium">Acompanhe seu pedido</span>
        <span className="block text-[15px] leading-snug font-semibold tracking-[-0.01em]">
          {estado}
        </span>
        <span className="block text-[13px] text-muted-foreground tabular-nums">{detalhe}</span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}

function Digitando({ bico }: { bico: boolean }) {
  const loja = useLoja()
  const reduzido = useReducedMotion()
  return (
    <Entrada lado="loja">
      <div role="status" aria-label={`${loja.nome} está digitando`}>
        <Balao lado="loja" bico={bico} className="px-4 py-3.5">
          <span className="flex h-2 items-center gap-1" aria-hidden="true">
            {[0, 0.16, 0.32].map((atraso) => (
              <motion.span
                key={atraso}
                className="size-1.5 rounded-full bg-muted-foreground"
                animate={
                  reduzido ? { opacity: [0.4, 1, 0.4] } : { opacity: [0.4, 1, 0.4], y: [0, -3, 0] }
                }
                transition={{
                  duration: 1,
                  delay: atraso,
                  ease: "easeInOut",
                  repeat: Number.POSITIVE_INFINITY,
                }}
              />
            ))}
          </span>
        </Balao>
      </div>
    </Entrada>
  )
}

function Recibo({ lida }: { lida: boolean }) {
  const reduzido = useReducedMotion()
  return (
    <span role="img" aria-label={lida ? "Lida" : "Enviada"} className="inline-flex size-4">
      <motion.span
        key={lida ? "lida" : "enviada"}
        className={cn("inline-flex", lida && "text-marca-texto")}
        initial={lida ? (reduzido ? { opacity: 0 } : { opacity: 0, scale: 0.8 }) : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: CURVA }}
      >
        {lida ? (
          <CheckCheckIcon aria-hidden="true" className="size-4" />
        ) : (
          <CheckIcon aria-hidden="true" className="size-4" />
        )}
      </motion.span>
    </span>
  )
}

function ResumoPedido({ pedido, lida }: { pedido: Pedido; lida: boolean }) {
  const suave = "text-[13px] leading-snug text-muted-foreground"

  return (
    <Entrada lado="cliente" atraso={0.05}>
      <article aria-label="Seu pedido" className="w-[min(88%,22rem)]">
        <Balao lado="cliente" className="pt-2.5 pb-2">
          <p className="font-medium">Olá! Quero fazer este pedido:</p>
          <ul className="mt-2 flex flex-col gap-2 border-t border-border/70 pt-2">
            {pedido.itens.map((item) => (
              <li key={item.chave} className="flex items-start justify-between gap-4">
                <div className="min-w-0 wrap-anywhere">
                  <span className="block font-medium">
                    {item.quantidade}× {item.nome}
                  </span>
                  {item.resumo.length > 0 && (
                    <span className={cn(suave, "block")}>{item.resumo.join(" · ")}</span>
                  )}
                  {item.observacao && (
                    <span className={cn(suave, "block")}>Observação: {item.observacao}</span>
                  )}
                </div>
                <span className="shrink-0 text-sm tabular-nums">{emReais(totalDoItem(item))}</span>
              </li>
            ))}
          </ul>
          <div className={cn(suave, "mt-2 border-t border-border/70 pt-2")}>
            {pedido.tipo === "retirada" ? (
              <p>Retirada no balcão</p>
            ) : (
              <>
                <p className="flex justify-between gap-4">
                  <span>Entrega</span>{" "}
                  <span className="tabular-nums">{emReais(pedido.taxaEntrega)}</span>
                </p>
                {pedido.endereco && <p className="wrap-anywhere">{pedido.endereco}</p>}
              </>
            )}
          </div>
          <p className="mt-2 flex items-baseline gap-2 tabular-nums">
            <span
              aria-hidden="true"
              className="h-3.5 w-[3px] shrink-0 self-center rounded-full bg-primary"
            />
            <span className="font-medium">
              Total<span className="sr-only">:</span>
            </span>{" "}
            <span className="ml-auto text-base font-semibold tracking-[-0.01em]">
              {emReais(pedido.total)}
            </span>
          </p>
          <div className="mt-1">
            <Hora hora={horaDaMensagem(pedido.criadoEm)}>
              <Recibo lida={lida} />
            </Hora>
          </div>
        </Balao>
      </article>
    </Entrada>
  )
}

function Esperando() {
  const loja = useLoja()
  const { Carregador } = registroSegmentos[loja.segmento]
  return (
    <motion.div
      role="status"
      aria-label="Abrindo a conversa"
      className="flex flex-1 items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, delay: 0.2 }}
    >
      <Carregador className="size-10" />
    </motion.div>
  )
}

function Situacao({ digitando }: { digitando: boolean }) {
  return (
    <motion.p
      key={digitando ? "digitando" : "online"}
      className={cn(
        "mt-0.5 flex items-center gap-1.5 text-[13px] leading-tight",
        digitando ? "text-marca-texto" : "text-sucesso",
      )}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: CURVA }}
    >
      {digitando ? (
        "digitando…"
      ) : (
        <>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          online
        </>
      )}
    </motion.p>
  )
}

type EntradaDaConversa =
  | { chave: string; tipo: "roteiro"; id: string }
  | { chave: string; tipo: "cliente" | "resposta"; texto: string; hora?: string }

const RESPOSTA_RAPIDA_ATRASO_MS = ATE_DIGITAR_MS

export function ConversaSimulada() {
  const pedido = useSacola((estado) => estado.ultimoPedido)
  const hidratada = useSacola((estado) => estado.hidratada)
  const loja = useLoja()
  const reduzido = useReducedMotion()
  const router = useRouter()
  const [acordarEm, setAcordarEm] = useState<number | null>(null)
  const agora = useRelogio(acordarEm)
  const [entradas, setEntradas] = useState<EntradaDaConversa[]>([])
  const [lida, setLida] = useState(false)
  const [digitando, setDigitando] = useState(false)
  const [respondendo, setRespondendo] = useState(false)

  const mensagens = useMemo(
    () => (pedido ? mensagensDaConversa(pedido, loja, agora) : []),
    [pedido, loja, agora],
  )
  const reveladas = entradas.filter(({ tipo }) => tipo === "roteiro").length
  const pendentes = mensagens.length - reveladas
  const proxima = pedido ? proximaMudanca(pedido, agora) : null

  useEffect(() => setAcordarEm(proxima), [proxima])

  useEffect(() => {
    if (!pedido) return
    if (reduzido) {
      setLida(true)
      return
    }
    const leitura = setTimeout(() => setLida(true), LEITURA_MS)
    return () => clearTimeout(leitura)
  }, [pedido, reduzido])

  const mensagensRef = useRef(mensagens)
  mensagensRef.current = mensagens
  const reveladasRef = useRef(reveladas)
  reveladasRef.current = reveladas

  const revelar = useCallback((quantas: number) => {
    setEntradas((atuais) => {
      const jaReveladas = atuais.filter(({ tipo }) => tipo === "roteiro").length
      const novas = mensagensRef.current
        .slice(jaReveladas, jaReveladas + quantas)
        .map(({ id }): EntradaDaConversa => ({ chave: id, tipo: "roteiro", id }))
      return [...atuais, ...novas]
    })
  }, [])

  const numeroDoPedido = pedido?.numero
  const totalDeMensagens = mensagens.length
  useEffect(() => {
    if (numeroDoPedido === undefined || respondendo) return
    const inicio = reveladasRef.current
    if (inicio >= totalDeMensagens) {
      setDigitando(false)
      return
    }
    if (reduzido) {
      revelar(totalDeMensagens - inicio)
      return
    }
    const agendados: ReturnType<typeof setTimeout>[] = []
    let relogio = inicio === 0 ? LEITURA_MS + ATE_DIGITAR_MS : PAUSA_MS
    for (let indice = inicio; indice < totalDeMensagens; indice++) {
      const texto = mensagensRef.current[indice].texto
      agendados.push(setTimeout(() => setDigitando(true), relogio))
      relogio += tempoDigitando(texto)
      agendados.push(
        setTimeout(() => {
          setDigitando(false)
          revelar(1)
        }, relogio),
      )
      relogio += PAUSA_MS
    }
    return () => agendados.forEach(clearTimeout)
  }, [numeroDoPedido, totalDeMensagens, respondendo, reduzido, revelar])

  function pular() {
    setLida(true)
    setDigitando(false)
    revelar(pendentes)
  }

  const mensagemDaEntrada = (entrada: EntradaDaConversa) =>
    entrada.tipo === "roteiro" ? mensagens.find(({ id }) => id === entrada.id) : undefined

  const ultimaHora = [...entradas]
    .reverse()
    .map((entrada) =>
      entrada.tipo === "roteiro" ? mensagemDaEntrada(entrada)?.hora : entrada.hora,
    )
    .find(Boolean)

  function perguntar(id: RespostaRapidaId, rotulo: string) {
    if (!pedido) return
    const resposta = respostaRapida(id, pedido, loja, agora)
    const chave = `${id}-${entradas.length}`
    setRespondendo(true)
    setEntradas((atuais) => [
      ...atuais,
      { chave: `${chave}-cliente`, tipo: "cliente", texto: rotulo, hora: ultimaHora },
    ])
    if (reduzido) {
      setEntradas((atuais) => [
        ...atuais,
        { chave: `${chave}-resposta`, tipo: "resposta", texto: resposta, hora: ultimaHora },
      ])
      setRespondendo(false)
      return
    }
    setTimeout(() => setDigitando(true), RESPOSTA_RAPIDA_ATRASO_MS)
    setTimeout(() => {
      setDigitando(false)
      setEntradas((atuais) => [
        ...atuais,
        { chave: `${chave}-resposta`, tipo: "resposta", texto: resposta, hora: ultimaHora },
      ])
      setRespondendo(false)
    }, RESPOSTA_RAPIDA_ATRASO_MS + tempoDigitando(resposta))
  }

  const novidade = entradas.length * 2 + (digitando ? 1 : 0)
  useEffect(() => {
    if (novidade === 0) return
    const fim = document.documentElement.scrollHeight
    if (fim - (window.scrollY + window.innerHeight) > PERTO_DO_FIM_PX) return
    window.scrollTo({ top: fim, behavior: reduzido ? "auto" : "smooth" })
  }, [novidade, reduzido])

  function voltar() {
    if (window.history.length > 1) router.back()
    else router.push("/pedido")
  }

  if (hidratada && !pedido) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] items-center bg-background">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBagIcon />
            </EmptyMedia>
            <EmptyTitle className="text-lg font-semibold tracking-[-0.015em]">
              Nenhum pedido por aqui
            </EmptyTitle>
            <EmptyDescription>Monte um pedido no cardápio para ver a conversa.</EmptyDescription>
          </EmptyHeader>
          <Button asChild size="cta">
            <Link href="/">Ver cardápio</Link>
          </Button>
        </Empty>
      </main>
    )
  }

  const situacao = pedido ? situacaoDoPedido(pedido, agora) : null
  const rodape = situacao ? rodapeDaConversa(situacao) : null
  const previa = pedido ? previaDoAcompanhamento(pedido, agora, loja.segmento) : null
  const ultimaComCartao = [...entradas]
    .reverse()
    .map(mensagemDaEntrada)
    .find((mensagem) => mensagem?.acao === "acompanhar")
  const terminouRoteiro = Boolean(pedido) && lida && pendentes <= 0 && !respondendo

  function desenhar(entrada: EntradaDaConversa, indice: number) {
    const anterior = entradas[indice - 1]
    const bico = !anterior || anterior.tipo === "cliente"
    if (entrada.tipo === "cliente") {
      return (
        <Entrada key={entrada.chave} lado="cliente">
          <article className="max-w-[85%] md:max-w-md">
            <Balao lado="cliente" className="pt-2 pb-1.5">
              <p>
                {entrada.texto}
                {entrada.hora && <span aria-hidden="true" className="inline-block w-10" />}
              </p>
              {entrada.hora && (
                <span className="absolute right-3 bottom-2">
                  <Hora hora={entrada.hora} />
                </span>
              )}
            </Balao>
          </article>
        </Entrada>
      )
    }
    if (entrada.tipo === "resposta") {
      return (
        <MensagemLoja key={entrada.chave} texto={entrada.texto} hora={entrada.hora} bico={bico} />
      )
    }
    const mensagem: MensagemDaLoja | undefined = mensagemDaEntrada(entrada)
    if (!mensagem) return null
    return (
      <MensagemLoja key={entrada.chave} texto={mensagem.texto} hora={mensagem.hora} bico={bico}>
        {mensagem.acao === "pix" && mensagem.codigo && (
          <CodigoPix codigo={mensagem.codigo} pago={Boolean(situacao?.pago)} />
        )}
        {mensagem.acao === "acompanhar" && mensagem === ultimaComCartao && previa && (
          <CartaoAcompanhar estado={previa.estado} detalhe={previa.detalhe} />
        )}
      </MensagemLoja>
    )
  }

  return (
    <main className="flex min-h-dvh w-full flex-col bg-background">
      <header
        data-testid="topo-conversa"
        className="sticky top-0 z-10 border-b border-border/70 bg-background"
      >
        <div className="mx-auto flex h-16 w-full max-w-[720px] items-center gap-2 px-2 md:px-4">
          <Dica texto="Voltar ao acompanhamento">
            <Button
              type="button"
              variant="ghost"
              size="toque"
              aria-label="Voltar ao acompanhamento"
              onClick={voltar}
            >
              <ArrowLeftIcon />
            </Button>
          </Dica>
          <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-border/70">
            <Image src={loja.logo} alt="" fill sizes="40px" />
          </span>
          <div className="ml-1 min-w-0 flex-1">
            <h1 className="truncate text-[15px] leading-tight font-semibold tracking-[-0.015em]">
              {loja.nome}
            </h1>
            <Situacao digitando={digitando} />
          </div>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            Simulação
          </span>
          <AlternarTema />
        </div>
      </header>

      <div
        role="log"
        aria-label="Conversa com a loja"
        className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-1.5 px-4 pt-4 pb-6 md:px-6"
      >
        <p className="mx-auto mb-3 flex max-w-[20rem] items-start gap-2 rounded-xl bg-secondary px-3 py-2 text-center text-xs leading-snug text-muted-foreground">
          <InfoIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          Conversa simulada. Nenhuma mensagem foi enviada de verdade.
        </p>

        {!hidratada && <Esperando />}

        {pedido && <ResumoPedido pedido={pedido} lida={lida} />}

        {pedido && (entradas.length > 0 || digitando) && (
          <div className="mt-3 flex flex-col gap-1.5">
            {entradas.map(desenhar)}
            {digitando && (
              <Digitando
                key={`digitando-${entradas.length}`}
                bico={!entradas.length || entradas[entradas.length - 1].tipo === "cliente"}
              />
            )}
          </div>
        )}

        {pedido && !terminouRoteiro && !reduzido && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-full px-4 text-[13px] text-muted-foreground"
              onClick={pular}
            >
              Pular a conversa
            </Button>
          </div>
        )}
      </div>

      {pedido && rodape && (
        <div className="sticky bottom-0 border-t border-border/70 bg-background">
          <div className="mx-auto flex w-full max-w-[720px] flex-col gap-2.5 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
            {terminouRoteiro && (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
                {RESPOSTAS_RAPIDAS.map(({ id, rotulo }) => (
                  <Button
                    key={id}
                    type="button"
                    variant="outline"
                    className="h-11 shrink-0 rounded-full px-3 text-[13px]"
                    onClick={() => perguntar(id, rotulo)}
                  >
                    {rotulo}
                  </Button>
                ))}
              </div>
            )}
            <Button asChild size="cta" className="w-full md:mx-auto md:w-80">
              <Link href={rodape.href}>{rodape.rotulo}</Link>
            </Button>
          </div>
        </div>
      )}
    </main>
  )
}
