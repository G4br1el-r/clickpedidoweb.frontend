"use client"

import { ArrowRightIcon, ChevronRightIcon, MessageCircleIcon, PhoneIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { PatternFormat } from "react-number-format"
import { Entrada } from "@/components/entrada"
import { registroSegmentos } from "@/components/segmentos/registro"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { plural } from "@/lib/formato"
import { vibrar } from "@/lib/haptico"
import { useLoja } from "@/lib/loja-atual"
import { horario, pedidosDoAparelho, statusDoPedido } from "@/lib/pedido"
import { type Pedido, pedidosDoCelular, useSacola } from "@/lib/sacola"
import { cn } from "@/lib/utils"
import { Preco } from "./preco"
import { TopoPedido } from "./topo-pedido"
import { useRelogio } from "./use-relogio"

const BUSCA_MS = 300
const VIBRACAO_ERRO_MS = 20
const DIGITOS_DO_CELULAR = 11
const CURVA = [0.23, 1, 0.32, 1] as const
const ATRASOS = [0, 0.05, 0.09, 0.12, 0.14]

type Fase = "parado" | "buscando" | "achou" | "nada"

const quando = (momento?: number) =>
  momento
    ? `${new Date(momento).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${horario(momento)}`
    : "Pedido anterior"

const apenasDigitos = (texto: string) => texto.replace(/\D/g, "")

function IlustracaoVazio() {
  return (
    <svg
      data-testid="ilustracao-vazio"
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="size-12 text-muted-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 18l4-8h24l4 8" />
      <path d="M8 18h32v20a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V18z" />
      <path d="M19 28h10" strokeDasharray="1 5" />
    </svg>
  )
}

function SeloDeStatus({
  titulo,
  fim,
  pagamento,
}: {
  titulo: string
  fim: boolean
  pagamento: boolean
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium",
        fim && "bg-sucesso/10 text-sucesso",
        pagamento && "bg-atencao/10 text-atencao",
        !fim && !pagamento && "bg-primary/10 text-marca-texto",
      )}
    >
      {titulo}
    </span>
  )
}

function LinhaPedido({
  pedido,
  indice,
  agora,
  aoAbrir,
}: {
  pedido: Pedido
  indice: number
  agora: number
  aoAbrir: () => void
}) {
  const reduzido = useReducedMotion()
  const loja = useLoja()
  const itens = pedido.itens.reduce((soma, item) => soma + item.quantidade, 0)
  const { titulo, situacao } = statusDoPedido(pedido, agora, loja.segmento)
  return (
    <motion.li
      initial={{ opacity: 0, y: reduzido ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.3,
        ease: CURVA,
        delay: ATRASOS[Math.min(indice, ATRASOS.length - 1)],
      }}
    >
      <button
        type="button"
        onClick={aoAbrir}
        className="group/linha flex w-full items-center gap-4 rounded-xl py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="block text-[15px] font-semibold tracking-[-0.01em]">
            Pedido nº <span className="tabular-nums">{pedido.numero}</span>
          </span>
          <span className="block text-[13px] text-muted-foreground tabular-nums">
            {quando(pedido.criadoEm)} · {plural(itens, "item", "itens")}
            {pedido.filialNome ? ` · Filial ${pedido.filialNome}` : ""}
          </span>
          <SeloDeStatus titulo={titulo} fim={situacao.concluido} pagamento={!situacao.pago} />
        </span>
        <Preco valor={pedido.total} className="text-[15px]" />
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-saida group-hover/linha:translate-x-0.5"
        />
      </button>
    </motion.li>
  )
}

export function BuscarPedidos() {
  const loja = useLoja()
  const { Carregador } = registroSegmentos[loja.segmento]
  const router = useRouter()
  const reduzido = useReducedMotion()
  const agora = useRelogio()
  const hidratada = useSacola((estado) => estado.hidratada)
  const lembrado = useSacola((estado) => estado.dadosLembrados?.whatsapp)
  const verPedido = useSacola((estado) => estado.verPedido)
  const pedidos = useSacola((estado) => estado.pedidos)
  const ultimoPedido = useSacola((estado) => estado.ultimoPedido)
  const [celular, setCelular] = useState("")
  const [trocando, setTrocando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [fase, setFase] = useState<Fase>("parado")
  const [achados, setAchados] = useState<Pedido[]>([])
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
  const campo = useRef<HTMLInputElement | null>(null)
  const buscando = fase === "buscando"
  const locais = useMemo(() => pedidosDoAparelho(pedidos, ultimoPedido), [pedidos, ultimoPedido])
  const usandoLembrado = hidratada && Boolean(lembrado) && !trocando && celular === ""
  const celularEmUso = usandoLembrado ? (lembrado ?? "") : celular
  const telefoneDaLoja = apenasDigitos(loja.telefone)
  const linkDaLoja = `https://wa.me/55${telefoneDaLoja}`

  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current)
    },
    [],
  )

  useEffect(() => {
    if (fase !== "nada" && !trocando) return
    campo.current?.focus()
    if (fase === "nada") campo.current?.select()
  }, [fase, trocando])

  function abrir(pedido: Pedido) {
    if (espera.current) clearTimeout(espera.current)
    vibrar()
    verPedido(pedido.numero)
    router.push("/pedido")
  }

  function buscar(evento: FormEvent) {
    evento.preventDefault()
    if (apenasDigitos(celularEmUso).length < DIGITOS_DO_CELULAR) {
      setErro("Digite o celular com DDD, como no pedido.")
      vibrar(VIBRACAO_ERRO_MS)
      campo.current?.focus()
      return
    }
    setErro(null)
    setFase("buscando")
    setAchados([])
    espera.current = setTimeout(() => {
      const encontrados = pedidosDoCelular(celularEmUso)
      setAchados(encontrados)
      setFase(encontrados.length ? "achou" : "nada")
      if (!encontrados.length && usandoLembrado) {
        setCelular(celularEmUso)
        setTrocando(true)
      }
    }, BUSCA_MS)
  }

  const troca = {
    initial: { opacity: 0, y: reduzido ? 0 : 6 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, transition: { duration: 0.14 } },
    transition: { duration: 0.24, ease: CURVA },
  }

  const botao = (
    <Button type="submit" size="cta" className="sm:min-w-44" disabled={buscando}>
      {buscando ? (
        "Procurando…"
      ) : (
        <>
          Ver meu pedido
          <ArrowRightIcon data-icon="inline-end" />
        </>
      )}
    </Button>
  )

  return (
    <main className="min-h-dvh bg-background">
      <TopoPedido />

      <div className="mx-auto w-full max-w-[560px] px-4 pt-8 pb-16 md:pt-16">
        <Entrada duracao={0.5}>
          <h1 className="text-headline font-semibold tracking-[-0.025em] md:text-[44px] md:leading-[1.06]">
            Acompanhe seu pedido
          </h1>
          <p className="mt-2 text-[15px] text-muted-foreground md:text-base">
            {hidratada && locais.length > 0
              ? "Toque em um pedido para ver em que etapa ele está."
              : "Informe o celular usado no pedido para ver em que etapa ele está."}
          </p>
        </Entrada>

        {hidratada && locais.length > 0 && fase !== "achou" && (
          <Entrada atraso={0.04} duracao={0.5} className="mt-7 md:mt-9">
            <section aria-labelledby="titulo-aparelho">
              <h2
                id="titulo-aparelho"
                className="text-[17px] font-semibold tracking-[-0.015em] md:text-lg"
              >
                Seus pedidos neste aparelho
              </h2>
              <ul
                data-testid="pedidos-do-aparelho"
                className="mt-2 divide-y divide-border/70 border-y border-border/70"
              >
                {locais.map((pedido, indice) => (
                  <LinhaPedido
                    key={pedido.numero}
                    pedido={pedido}
                    indice={indice}
                    agora={agora}
                    aoAbrir={() => abrir(pedido)}
                  />
                ))}
              </ul>
            </section>
          </Entrada>
        )}

        <Entrada atraso={0.06} duracao={0.5} className="mt-8 md:mt-10">
          {hidratada && locais.length > 0 && (
            <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em] md:text-lg">
              Procurar por outro número
            </h2>
          )}
          <form onSubmit={buscar} noValidate>
            {usandoLembrado ? (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <p className="flex min-h-12 flex-1 items-center gap-2 rounded-xl bg-secondary px-3.5 text-[15px] tabular-nums">
                  <PhoneIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  <span>Usando {lembrado}</span>
                  <span aria-hidden="true" className="text-muted-foreground">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setTrocando(true)}
                    className="min-h-11 rounded-md px-1 font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    trocar
                  </button>
                </p>
                {botao}
              </div>
            ) : (
              <Field data-invalid={erro ? true : undefined}>
                <FieldLabel htmlFor="celular-pedido">Celular (WhatsApp)</FieldLabel>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <InputGroup className="h-12 rounded-xl sm:flex-1">
                    <InputGroupAddon className="pl-3.5">
                      <PhoneIcon />
                    </InputGroupAddon>
                    <PatternFormat
                      id="celular-pedido"
                      getInputRef={(elemento: HTMLInputElement | null) => {
                        campo.current = elemento
                      }}
                      value={celular}
                      onValueChange={({ formattedValue }) => {
                        setCelular(formattedValue)
                        if (erro) setErro(null)
                      }}
                      format="(##) #####-####"
                      mask="_"
                      customInput={InputGroupInput}
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="(12) 99999-9999"
                      aria-invalid={erro ? true : undefined}
                      className="text-base tabular-nums"
                      data-testid="celular-pedido"
                    />
                  </InputGroup>
                  {botao}
                </div>
                {erro ? (
                  <FieldError>{erro}</FieldError>
                ) : (
                  <FieldDescription>
                    O mesmo número que você informou ao finalizar.
                  </FieldDescription>
                )}
              </Field>
            )}
          </form>
          <p className="mt-3 text-[13px] text-muted-foreground">
            <a
              href={linkDaLoja}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4"
            >
              <MessageCircleIcon aria-hidden="true" className="size-3.5" />
              Não lembra? Peça o número do pedido à loja
            </a>
          </p>
        </Entrada>

        <div aria-live="polite" className="relative mt-6">
          <AnimatePresence initial={false} mode="popLayout">
            {fase === "buscando" && (
              <motion.div
                key="buscando"
                role="status"
                aria-label="Procurando seus pedidos"
                className="flex items-center gap-3 border-t border-border/70 pt-6 text-[15px] text-muted-foreground"
                {...troca}
              >
                <Carregador className="size-7" />
                Procurando seus pedidos…
              </motion.div>
            )}

            {fase === "nada" && (
              <motion.div
                key="nada"
                data-testid="sem-pedidos"
                className="flex flex-col items-start border-t border-border/70 pt-6"
                {...troca}
              >
                <IlustracaoVazio />
                <p className="mt-4 text-[17px] font-semibold tracking-[-0.015em]">
                  Nenhum pedido com este celular
                </p>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  Confira o número ou fale com a loja pelo WhatsApp.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <Button
                    asChild
                    size="cta"
                    className="h-auto min-h-12 max-w-full gap-2.5 py-2 text-left"
                  >
                    <a href={linkDaLoja} target="_blank" rel="noreferrer">
                      <MessageCircleIcon data-icon="inline-start" />
                      <span className="flex flex-col leading-tight">
                        Chamar no WhatsApp
                        <span className="text-xs font-normal tabular-nums opacity-80">
                          {loja.telefone}
                        </span>
                      </span>
                    </a>
                  </Button>
                  <Button asChild variant="ghost" className="h-12 rounded-full px-5 text-base">
                    <Link href="/">Fazer um pedido</Link>
                  </Button>
                </div>
              </motion.div>
            )}

            {fase === "achou" && (
              <motion.div key="lista" {...troca} transition={{ duration: 0.2 }}>
                <p className="text-[13px] text-muted-foreground">
                  {plural(achados.length, "pedido encontrado", "pedidos encontrados")}
                </p>
                <ul
                  data-testid="lista-pedidos"
                  className="mt-2 divide-y divide-border/70 border-y border-border/70"
                >
                  {achados.map((pedido, indice) => (
                    <LinhaPedido
                      key={pedido.numero}
                      pedido={pedido}
                      indice={indice}
                      agora={agora}
                      aoAbrir={() => abrir(pedido)}
                    />
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  )
}
