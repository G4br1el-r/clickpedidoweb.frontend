"use client"

import { HomeIcon, PhoneIcon, StoreIcon } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import { useLoja } from "@/lib/loja-atual"
import { ENTREGADOR_DEMO } from "@/lib/pedido"
import { Motoboy } from "./motoboy"

const LARGURA = 320
const ALTURA = 44
const MARGEM = 20
const EIXO = ALTURA / 2
const RAIO_ENTREGADOR = 8
const RAIO_PONTA = 5
const ESPESSURA = 3
const TRILHA = LARGURA - MARGEM * 2
const ANDAR_S = 0.9
const TRACEJADO = "2 6"

export function RotaDoEntregador({ progresso }: { progresso: number }) {
  const loja = useLoja()
  const reduzido = useReducedMotion()
  const transicao = reduzido ? { duration: 0 } : { duration: ANDAR_S, ease: "linear" as const }

  return (
    <section
      aria-label="Seu entregador"
      className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4"
    >
      <div className="flex items-center gap-3">
        <Motoboy className="-my-2 -ml-1 w-20 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] leading-tight font-semibold tracking-[-0.015em]">
            {ENTREGADOR_DEMO.nome}
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Seu entregador</p>
        </div>
        <Button
          asChild
          variant="outline"
          className="h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold"
        >
          <a
            href={`tel:+55${loja.telefone.replace(/\D/g, "")}`}
            aria-label="Ligar para o entregador"
          >
            <PhoneIcon data-icon="inline-start" />
            Ligar
          </a>
        </Button>
      </div>

      <div>
        <svg
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          role="img"
          aria-label="Rota do entregador até a sua casa"
          className="h-11 w-full"
        >
          <line
            x1={MARGEM}
            x2={LARGURA - MARGEM}
            y1={EIXO}
            y2={EIXO}
            className="stroke-border"
            strokeWidth={ESPESSURA}
            strokeLinecap="round"
            strokeDasharray={TRACEJADO}
          />
          <motion.line
            x1={MARGEM}
            x2={LARGURA - MARGEM}
            y1={EIXO}
            y2={EIXO}
            className="stroke-primary"
            strokeWidth={ESPESSURA}
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: progresso }}
            transition={transicao}
          />
          <circle cx={MARGEM} cy={EIXO} r={RAIO_PONTA} className="fill-foreground" />
          <circle cx={LARGURA - MARGEM} cy={EIXO} r={RAIO_PONTA} className="fill-foreground" />
          <motion.g initial={false} animate={{ x: progresso * TRILHA }} transition={transicao}>
            <circle
              cx={MARGEM}
              cy={EIXO}
              r={RAIO_ENTREGADOR}
              className="fill-primary stroke-background"
              strokeWidth={ESPESSURA}
            />
          </motion.g>
        </svg>
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <StoreIcon aria-hidden="true" className="size-3.5" />
            Loja
          </span>
          <span className="flex items-center gap-1.5">
            Sua casa
            <HomeIcon aria-hidden="true" className="size-3.5" />
          </span>
        </div>
      </div>
    </section>
  )
}
