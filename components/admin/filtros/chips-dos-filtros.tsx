"use client"

import { XIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Button } from "@/components/ui/button"
import {
  type CampoComRotulos,
  chipsDosFiltros,
  semFiltros,
  semValor,
  type ValoresDosFiltros,
} from "@/lib/admin/filtros/estado"
import { CURVA_SAIDA, DURACAO } from "@/lib/admin/movimento"

const ESCALA_DO_CHIP_SAINDO = 0.92

export function ChipsDosFiltros({
  campos,
  valores,
  aoMudar,
}: {
  campos: readonly CampoComRotulos[]
  valores: ValoresDosFiltros
  aoMudar: (valores: ValoresDosFiltros) => void
}) {
  const reduzido = useReducedMotion() ?? false
  const chips = chipsDosFiltros(campos, valores)
  if (chips.length === 0) return null

  return (
    <ul aria-label="Filtros ativos" className="flex flex-wrap items-center gap-1.5">
      <AnimatePresence initial={false} mode="popLayout">
        {chips.map((chip) => (
          <motion.li
            key={`${chip.campo}:${chip.valor}`}
            layout={!reduzido}
            initial={reduzido ? { opacity: 0 } : { opacity: 0, scale: ESCALA_DO_CHIP_SAINDO }}
            animate={{
              opacity: 1,
              scale: 1,
              transition: { duration: DURACAO.entrada, ease: CURVA_SAIDA },
            }}
            exit={
              reduzido
                ? { opacity: 0, transition: { duration: DURACAO.rapida } }
                : {
                    opacity: 0,
                    scale: ESCALA_DO_CHIP_SAINDO,
                    transition: { duration: DURACAO.saida, ease: CURVA_SAIDA },
                  }
            }
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 gap-1 rounded-full pr-2 pl-3 font-normal"
              aria-label={`Tirar o filtro ${chip.texto}`}
              onClick={() => aoMudar(semValor(valores, chip.campo, chip.valor))}
            >
              {chip.texto}
              <XIcon data-icon="inline-end" className="size-3.5 opacity-60" />
            </Button>
          </motion.li>
        ))}
        <motion.li key="limpar" layout={!reduzido}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-muted-foreground"
            onClick={() => aoMudar(semFiltros(campos))}
          >
            Limpar filtros
          </Button>
        </motion.li>
      </AnimatePresence>
    </ul>
  )
}
