"use client"

import { CheckIcon, InfoIcon, MessageCircleIcon, PillIcon, RepeatIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"
import { toast } from "sonner"
import { Entrada } from "@/components/entrada"
import { registroSegmentos } from "@/components/segmentos/registro"
import { Button } from "@/components/ui/button"
import { prazoDoAcompanhamento, textoDoEta } from "@/lib/acompanhamento"
import { useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { emReais, plural } from "@/lib/formato"
import { useLoja } from "@/lib/loja-atual"
import {
  avisoDaEtapa,
  type EtapaPedido,
  etaDaEntrega,
  horario,
  horariosDasEtapas,
  progressoDaRota,
  proximaMudanca,
  statusDoPedido,
} from "@/lib/pedido"
import { type Pedido, useSacola } from "@/lib/sacola"
import { textosDoSegmento } from "@/lib/segmentos"
import { cn } from "@/lib/utils"
import { Avaliacao } from "./avaliacao"
import { BlocoPix } from "./bloco-pix"
import { ResumoPedido } from "./resumo-pedido"
import { RotaDoEntregador } from "./rota-entregador"
import { TopoPedido } from "./topo-pedido"
import { useAvisoDeEtapa } from "./use-aviso-de-etapa"
import { useRelogio } from "./use-relogio"

const CURVA = [0.23, 1, 0.32, 1] as const
const PREENCHER_S = 0.5
const ETAPA_NA_RUA = 2

function Regua({ fatos }: { fatos: { rotulo: string; valor: string }[] }) {
  return (
    <dl className="grid grid-cols-2 border-y border-border/70 md:flex">
      {fatos.map(({ rotulo, valor }) => (
        <div
          key={rotulo}
          className="flex min-w-0 flex-col gap-0.5 border-l border-border/70 py-3 pl-3 first:border-l-0 first:pl-0 md:pr-8 md:pl-8 md:first:pl-0"
        >
          <dt className="text-xs leading-tight text-muted-foreground">{rotulo}</dt>
          <dd className="text-[15px] leading-tight font-semibold tabular-nums wrap-anywhere md:text-[17px]">
            {valor}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const CHEGADA_S = PREENCHER_S * 0.8

function Marcador({ estado }: { estado: "feita" | "ativa" | "pendente" }) {
  const reduzido = useReducedMotion()
  const atraso = estado === "ativa" && !reduzido ? CHEGADA_S : 0
  return (
    <span aria-hidden="true" className="relative grid size-6 shrink-0 place-items-center">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={estado}
          className={cn(
            "grid place-items-center rounded-full",
            estado === "feita" && "size-6 bg-primary text-primary-foreground",
            estado === "ativa" && "size-6 border-2 border-primary bg-background",
            estado === "pendente" && "size-3 border-2 border-border bg-background",
          )}
          initial={{ opacity: 0, scale: reduzido ? 1 : 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ type: "spring", duration: 0.45, bounce: 0.2, delay: atraso }}
        >
          {estado === "feita" && <CheckIcon className="size-3.5" strokeWidth={3} />}
          {estado === "ativa" && <span className="size-2.5 rounded-full bg-primary" />}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function LinhaDoTempo({
  etapas,
  atual,
  horarios,
}: {
  etapas: EtapaPedido[]
  atual: number
  horarios: number[]
}) {
  const reduzido = useReducedMotion()
  const ultima = etapas.length - 1
  const progresso = Math.max(0, Math.min(atual, ultima)) / ultima
  const chegada = reduzido ? 0 : CHEGADA_S

  return (
    <ol className="relative" aria-label="Andamento do pedido">
      <span aria-hidden="true" className="absolute top-6 bottom-6 left-[11px] w-0.5 bg-border">
        <span
          className="absolute inset-0 origin-top bg-primary transition-transform ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none"
          style={{ transform: `scaleY(${progresso})`, transitionDuration: `${PREENCHER_S}s` }}
        />
      </span>
      {etapas.map((etapa, indice) => {
        const estado = indice < atual ? "feita" : indice === atual ? "ativa" : "pendente"
        return (
          <li
            key={etapa.titulo}
            aria-current={estado === "ativa" ? "step" : undefined}
            className="relative flex h-12 items-center gap-3.5"
          >
            <Marcador estado={estado} />
            <p
              className={cn(
                "min-w-0 flex-1 truncate text-[15px] transition-colors duration-200",
                estado === "pendente" ? "text-muted-foreground" : "text-foreground",
                estado === "ativa" ? "font-semibold" : "font-medium",
              )}
              style={{ transitionDelay: estado === "ativa" ? `${chegada}s` : undefined }}
            >
              {etapa.titulo}
              {estado === "feita" && <span className="sr-only"> (concluído)</span>}
            </p>
            {estado === "feita" && (
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {horario(horarios[indice])}
              </span>
            )}
            <AnimatePresence initial={false} mode="popLayout">
              {estado === "ativa" && (
                <motion.span
                  key="agora"
                  className="text-[13px] font-medium text-marca-texto"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.2, delay: chegada }}
                >
                  agora
                </motion.span>
              )}
            </AnimatePresence>
          </li>
        )
      })}
    </ol>
  )
}

function Status({
  chave,
  titulo,
  texto,
  arte,
}: {
  chave: string
  titulo: string
  texto: string
  arte?: ReactNode
}) {
  const reduzido = useReducedMotion()
  return (
    <div aria-live="polite" className="relative">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={chave}
          initial={{ opacity: 0, y: reduzido ? 0 : 10, filter: reduzido ? "none" : "blur(3px)" }}
          animate={{ opacity: 1, y: 0, filter: "none" }}
          exit={{
            opacity: 0,
            y: reduzido ? 0 : -8,
            filter: reduzido ? "none" : "blur(3px)",
            transition: { duration: 0.18, ease: CURVA },
          }}
          transition={{ duration: 0.32, ease: CURVA }}
        >
          <h1 className="text-display-celular font-semibold tracking-[-0.025em] md:text-[44px] md:leading-[1.06]">
            {titulo}
          </h1>
          <div className="mt-2 flex items-center gap-2.5 text-[15px] text-muted-foreground md:text-base">
            {arte}
            <p>{texto}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function AvisoAprovado() {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-xl bg-sucesso/10 px-3.5 py-3 text-[15px] font-medium text-sucesso"
    >
      <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.4, delay: 0.15, ease: CURVA }}
        />
      </svg>
      Pagamento aprovado! A loja já começou seu pedido.
    </div>
  )
}

function Conteudo({ pedido }: { pedido: Pedido }) {
  const router = useRouter()
  const repetirPedido = useSacola((estado) => estado.repetirPedido)
  const loja = useLoja()
  const escolherFilial = useFilialDaVitrine((estado) => estado.escolher)
  const [acordarEm, setAcordarEm] = useState<number | null>(null)
  const agora = useRelogio(acordarEm)
  const reduzido = useReducedMotion()
  const { Carregador } = registroSegmentos[loja.segmento]
  const textos = textosDoSegmento(loja.segmento)
  const { chave, titulo, texto, situacao, etapas } = statusDoPedido(pedido, agora, loja.segmento)
  const { pago, atual, concluido, atualNaLista, momentos, pagamentoAcabouDeConfirmar, criadoEm } =
    situacao
  const prazo = prazoDoAcompanhamento(pedido, situacao, agora)
  const horarios = horariosDasEtapas(pedido.tipo, momentos)
  const proxima = proximaMudanca(pedido, agora)

  useEffect(() => setAcordarEm(proxima), [proxima])

  useAvisoDeEtapa({
    chave,
    titulo,
    loja: loja.nome,
    aviso: pago
      ? avisoDaEtapa(pedido.tipo, loja.segmento, atual, Boolean(pedido.agendamento))
      : null,
  })

  function pedirDeNovo() {
    const quantos = repetirPedido(pedido.numero)
    if (quantos === 0) {
      const filialId = pedido.filialId
      if (pedido.filialNome && filialId) {
        toast.error(
          `Este pedido foi feito na filial ${pedido.filialNome}. Escolha essa filial para pedir de novo.`,
          {
            action: {
              label: "Trocar de filial",
              onClick: () => escolherFilial(loja.segmento, filialId),
            },
          },
        )
      }
      return
    }
    toast.success(`${plural(quantos, "item voltou", "itens voltaram")} para a sacola`)
    router.push("/")
  }

  function gerarNovoPix() {
    const renovado = { ...pedido, criadoEm: Date.now() }
    useSacola.setState((estado) => ({
      ultimoPedido: renovado,
      pedidos: estado.pedidos.map((item) => (item.numero === pedido.numero ? renovado : item)),
    }))
    toast.success("Novo código Pix gerado")
  }

  const eta = etaDaEntrega(pedido.tipo, situacao, agora)
  const naRua = pago && atual === ETAPA_NA_RUA && pedido.tipo !== "retirada"
  const esperandoALoja = !pago || atual < ETAPA_NA_RUA
  const arte =
    concluido || naRua ? undefined : esperandoALoja ? <Carregador className="size-6" /> : undefined
  const lembreteDaReceita = naRua && pedido.receita?.retida

  const dobra = {
    initial: { opacity: 0, height: 0 },
    animate: { opacity: 1, height: "auto" },
    exit: {
      opacity: 0,
      height: 0,
      filter: reduzido ? "none" : "blur(4px)",
      transition: { duration: 0.28, ease: CURVA },
    },
    transition: { duration: 0.32, ease: CURVA },
    className: "overflow-hidden",
  }

  return (
    <>
      <TopoPedido voltar={{ href: "/", rotulo: "Cardápio", icone: "fechar" }} />

      <div className="mx-auto grid w-full max-w-[1120px] gap-x-16 px-4 pt-7 pb-14 md:px-6 md:pt-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col lg:col-start-1 lg:row-start-1">
          <Entrada duracao={0.5}>
            <Status
              chave={chave}
              titulo={titulo}
              texto={eta !== null ? textoDoEta(eta) : texto}
              arte={arte}
            />
            <p className="mt-2 text-[13px] text-muted-foreground tabular-nums">
              Pedido nº {pedido.numero} · feito às {horario(criadoEm)}
            </p>
          </Entrada>

          <AnimatePresence initial={false}>
            {lembreteDaReceita && (
              <motion.div key="receita" {...dobra}>
                <p
                  role="note"
                  className="mt-4 flex items-start gap-2.5 rounded-xl bg-atencao/10 px-3.5 py-3 text-[15px] text-foreground"
                >
                  <PillIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-atencao" />
                  <span>
                    <strong className="font-semibold">Tenha a receita original em mãos</strong>
                    <span className="block text-muted-foreground">
                      O entregador confere a via na porta.
                    </span>
                  </span>
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <Entrada atraso={0.05} duracao={0.5} className="mt-5 md:mt-6">
            <Regua fatos={[prazo, { rotulo: "Total", valor: emReais(pedido.total) }]} />
          </Entrada>

          <AnimatePresence initial={false}>
            {naRua ? (
              <motion.div key="rota" {...dobra}>
                <div className="pt-6">
                  <RotaDoEntregador progresso={progressoDaRota(situacao, agora)} />
                </div>
              </motion.div>
            ) : !pago && pedido.pagamento === "pix" ? (
              <motion.div key="pix" {...dobra}>
                <div className="pt-7">
                  <BlocoPix pedido={pedido} agora={agora} onGerarNovo={gerarNovoPix} />
                </div>
              </motion.div>
            ) : pagamentoAcabouDeConfirmar ? (
              <motion.div key="aprovado" {...dobra}>
                <div className="pt-7">
                  <AvisoAprovado />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <Entrada atraso={0.09} duracao={0.5} className="mt-8 md:mt-10">
            <section aria-labelledby="titulo-andamento">
              <h2
                id="titulo-andamento"
                className="mb-1 text-[17px] font-semibold tracking-[-0.015em] md:text-lg"
              >
                Andamento
              </h2>
              <LinhaDoTempo etapas={etapas} atual={pago ? atualNaLista : -1} horarios={horarios} />
            </section>
          </Entrada>
        </div>

        <Entrada
          atraso={0.12}
          duracao={0.5}
          className="mt-6 border-t border-border/70 pt-4 lg:sticky lg:top-8 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:self-start lg:rounded-2xl lg:border lg:p-6"
        >
          <ResumoPedido pedido={pedido} />
        </Entrada>

        <Entrada
          atraso={0.14}
          duracao={0.5}
          className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap md:mt-8 lg:col-start-1 lg:row-start-2"
        >
          {concluido ? (
            <>
              <div className="flex w-full flex-col gap-4 border-t border-border/70 pt-6">
                <p className="text-lg font-semibold tracking-[-0.015em]">{textos.fimCurto}</p>
                <Avaliacao />
              </div>
              <Button type="button" size="cta" className="sm:px-6" onClick={pedirDeNovo}>
                <RepeatIcon data-icon="inline-start" />
                Pedir de novo
              </Button>
              <Button
                asChild
                variant="ghost"
                className="h-12 rounded-full px-6 text-base font-medium underline underline-offset-4"
              >
                <Link href="/whatsapp">Falar com a loja</Link>
              </Button>
            </>
          ) : (
            <Button
              asChild
              variant="ghost"
              className="h-12 rounded-full px-6 text-base font-medium text-muted-foreground"
            >
              <Link href="/whatsapp">
                <MessageCircleIcon data-icon="inline-start" />
                Falar com a loja no WhatsApp
              </Link>
            </Button>
          )}
        </Entrada>

        <p className="mt-8 flex gap-2 text-[13px] text-muted-foreground lg:col-start-1 lg:row-start-3">
          <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Protótipo: o pagamento, o andamento e o entregador são simulados para mostrar o fluxo.
        </p>
      </div>
    </>
  )
}

function SemPedido() {
  const { Carregador } = registroSegmentos[useLoja().segmento]
  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <TopoPedido />
      <Entrada
        duracao={0.5}
        className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 px-4 pb-24 text-center"
      >
        <Carregador className="size-12" />
        <div>
          <h1 className="text-display-celular font-semibold tracking-[-0.025em]">
            Nenhum pedido por aqui
          </h1>
          <p className="mt-2 text-[15px] text-muted-foreground">
            Monte um pedido no cardápio ou procure um que você já fez, pelo celular.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2.5">
          <Button asChild size="cta">
            <Link href="/">Ver cardápio</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-12 rounded-full px-6 text-base font-semibold"
          >
            <Link href="/pedidos">Buscar pelo celular</Link>
          </Button>
        </div>
      </Entrada>
    </main>
  )
}

export function Acompanhamento() {
  const pedido = useSacola((estado) => estado.ultimoPedido)
  const hidratada = useSacola((estado) => estado.hidratada)

  if (!hidratada) return <main className="min-h-dvh bg-background" />

  if (!pedido) return <SemPedido />

  return (
    <main className="min-h-dvh bg-background">
      <Conteudo key={pedido.numero} pedido={pedido} />
    </main>
  )
}
