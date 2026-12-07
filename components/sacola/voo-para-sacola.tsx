"use client"

import { motion } from "motion/react"
import { useVoos } from "@/lib/voo"

const SAIDA = [0.23, 1, 0.32, 1] as const
const DURACAO_S = 0.3

export function VooParaSacola() {
  const voos = useVoos((estado) => estado.voos)
  const concluir = useVoos((estado) => estado.concluir)

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {voos.map(({ id, rotulo, de, para }) => (
        <motion.div
          key={id}
          data-testid="voo"
          className="absolute top-0 left-0"
          initial={{ x: de.x, y: de.y, scale: 1, opacity: 1 }}
          animate={{ x: para.x, y: para.y, scale: 0.6, opacity: [1, 1, 0] }}
          transition={{
            duration: DURACAO_S,
            ease: SAIDA,
            opacity: { duration: DURACAO_S, times: [0, 0.8, 1] },
          }}
          onAnimationComplete={() => concluir(id)}
        >
          <span className="sombra-flutuante flex h-8 -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-lg bg-card px-2.5 text-[15px] font-semibold tracking-[-0.01em] whitespace-nowrap text-card-foreground tabular-nums ring-1 ring-border">
            <span aria-hidden="true" className="h-3.5 w-[3px] rounded-full bg-primary" />
            {rotulo}
          </span>
        </motion.div>
      ))}
    </div>
  )
}
