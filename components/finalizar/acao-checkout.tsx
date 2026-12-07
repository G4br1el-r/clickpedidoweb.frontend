"use client"

import NumberFlow from "@number-flow/react"
import { ArrowRightIcon, SendIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { registroSegmentos } from "@/components/segmentos/registro"
import { Button } from "@/components/ui/button"
import { emReais, formatoMoeda } from "@/lib/formato"
import { useLoja } from "@/lib/loja-atual"
import { cn } from "@/lib/utils"
import { CURVA_SAIDA } from "./movimento"

type AcaoCheckoutProps = {
  ultimo: boolean
  enviando: boolean
  total: number
  mostrarTotal?: boolean
  fechada?: boolean
  entregaPendente?: boolean
  estimado?: boolean
  voltarARevisao?: boolean
  testId: string
  form?: string
  className?: string
}

export function AcaoCheckout({
  ultimo,
  enviando,
  total,
  mostrarTotal = false,
  fechada = false,
  entregaPendente = false,
  estimado = false,
  voltarARevisao = false,
  testId,
  form,
  className,
}: AcaoCheckoutProps) {
  const { Carregador } = registroSegmentos[useLoja().segmento]
  const reduzido = useReducedMotion()
  const bloqueada = fechada && ultimo
  const rotulo = enviando
    ? "Enviando…"
    : bloqueada
      ? "Loja fechada"
      : ultimo
        ? "Enviar pedido"
        : voltarARevisao
          ? "Voltar à revisão"
          : "Continuar"
  const comTotal = ultimo || mostrarTotal
  const icone = enviando ? "enviando" : ultimo ? "enviar" : "seguir"

  return (
    <Button
      type="submit"
      form={form}
      size="cta"
      className={cn("justify-between gap-4 pr-4", className)}
      data-testid={testId}
      disabled={bloqueada}
      aria-busy={enviando || undefined}
    >
      <span className="relative grid overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={rotulo}
            className="block whitespace-nowrap"
            initial={reduzido ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              reduzido
                ? { opacity: 0, transition: { duration: 0.1 } }
                : { opacity: 0, y: -10, transition: { duration: 0.12 } }
            }
            transition={{ duration: 0.2, ease: CURVA_SAIDA }}
          >
            {rotulo}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="flex items-center gap-2.5 tabular-nums">
        {comTotal && (
          <>
            <NumberFlow
              value={total}
              locales="pt-BR"
              format={formatoMoeda}
              aria-hidden="true"
              className="font-semibold"
            />
            <span className="sr-only">{emReais(total)}</span>
            {entregaPendente && <span className="text-sm font-medium opacity-80">+ entrega</span>}
            {estimado && !entregaPendente && (
              <span className="text-sm font-medium opacity-80">estimado</span>
            )}
          </>
        )}
        <span className="relative grid size-7 place-items-center" aria-hidden="true">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={icone}
              className="grid place-items-center"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
              transition={{ duration: 0.18, ease: CURVA_SAIDA }}
            >
              {icone === "enviando" ? (
                <span className="grid size-7 place-items-center rounded-full bg-background">
                  <Carregador className="size-5" />
                </span>
              ) : icone === "enviar" ? (
                <SendIcon className="size-[18px]" />
              ) : (
                <ArrowRightIcon className="size-5" />
              )}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
    </Button>
  )
}
