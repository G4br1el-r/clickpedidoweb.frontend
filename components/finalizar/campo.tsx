"use client"

import { AnimatePresence, motion } from "motion/react"
import type { ReactNode } from "react"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { cn } from "@/lib/utils"
import { CURVA_SAIDA } from "./movimento"

export const ESTILO_CAMPO =
  "h-12 rounded-xl bg-background px-3.5 text-base transition-[border-color,box-shadow] duration-150 focus-visible:ring-ring md:text-base"

type CampoProps = {
  id: string
  rotulo: string
  opcional?: boolean
  erro?: string
  dica?: ReactNode
  className?: string
  children: ReactNode
}

export function Campo({ id, rotulo, opcional, erro, dica, className, children }: CampoProps) {
  return (
    <Field data-invalid={Boolean(erro) || undefined} className={cn("gap-2", className)}>
      <FieldLabel htmlFor={id} className="text-sm font-medium">
        {rotulo}
        {opcional && <span className="font-normal text-muted-foreground">(opcional)</span>}
      </FieldLabel>
      {children}
      <MensagemDoCampo id={id} erro={erro} dica={dica} />
    </Field>
  )
}

export function MensagemDoCampo({
  id,
  erro,
  dica,
}: {
  id: string
  erro?: string
  dica?: ReactNode
}) {
  return (
    <AnimatePresence initial={false}>
      {erro ? (
        <motion.div
          key="erro"
          style={{ display: "grid" }}
          initial={{ gridTemplateRows: "0fr", opacity: 0, y: -4 }}
          animate={{ gridTemplateRows: "1fr", opacity: 1, y: 0 }}
          exit={{ gridTemplateRows: "0fr", opacity: 0, transition: { duration: 0.14 } }}
          transition={{ duration: 0.2, ease: CURVA_SAIDA }}
        >
          <div className="min-h-0 overflow-hidden">
            <FieldError id={`${id}-erro`}>{erro}</FieldError>
          </div>
        </motion.div>
      ) : dica ? (
        <motion.div
          key="dica"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <FieldDescription>{dica}</FieldDescription>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
