"use client"

import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import type { ReactNode } from "react"
import { CURVA_TELA } from "./movimento"

const DURACAO_ABRIR_S = 0.26
const DURACAO_FECHAR_S = 0.16

type RevelarProps = {
  aberto: boolean
  children: ReactNode
  className?: string
  id?: string
}

export function Revelar({ aberto, children, className, id }: RevelarProps) {
  const reduzido = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {aberto && (
        <motion.div
          id={id}
          className={className}
          style={{ display: "grid" }}
          initial={{ gridTemplateRows: "0fr", opacity: 0 }}
          animate={{ gridTemplateRows: "1fr", opacity: 1 }}
          exit={{
            gridTemplateRows: "0fr",
            opacity: 0,
            transition: { duration: reduzido ? 0 : DURACAO_FECHAR_S, ease: CURVA_TELA },
          }}
          transition={{ duration: reduzido ? 0 : DURACAO_ABRIR_S, ease: CURVA_TELA }}
        >
          <motion.div
            className="min-h-0 min-w-0"
            initial={{ overflow: "hidden" }}
            animate={{ overflow: "hidden", transitionEnd: { overflow: "visible" } }}
            exit={{ overflow: "hidden" }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
