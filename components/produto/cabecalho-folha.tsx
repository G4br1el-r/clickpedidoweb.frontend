import { motion, useReducedMotion } from "motion/react"
import type { ReactNode, Ref } from "react"
import { PainelDescricao, PainelTitulo } from "@/components/painel-responsivo"
import type { Produto } from "@/lib/tipos"
import { cn } from "@/lib/utils"
import { EtiquetaFolha } from "./etiqueta-folha"

const ALTURA_DA_FOTO_RECOLHIDA_PX = 72
const DURACAO_DO_RECOLHE_S = 0.24
const SAIDA = [0.23, 1, 0.32, 1] as const

export const TITULO = "text-[22px] leading-tight font-semibold tracking-[-0.02em] wrap-anywhere"

type CabecalhoFolhaProps = {
  produto: Produto
  foto: ReactNode
  recolhida?: boolean
  descricaoCurta?: boolean
  refTitulo?: Ref<HTMLDivElement>
  className?: string
}

export function CabecalhoFolha({
  produto,
  foto,
  recolhida = false,
  descricaoCurta = false,
  refTitulo,
  className,
}: CabecalhoFolhaProps) {
  const reduzido = Boolean(useReducedMotion())
  return (
    <div className={className}>
      <motion.div
        data-testid="foto-folha"
        data-recolhida={recolhida}
        initial={false}
        animate={{ height: recolhida ? ALTURA_DA_FOTO_RECOLHIDA_PX : "auto" }}
        transition={{ duration: reduzido ? 0 : DURACAO_DO_RECOLHE_S, ease: SAIDA }}
        className="flex flex-col justify-center overflow-hidden rounded-xl bg-muted"
      >
        {foto}
      </motion.div>
      <div ref={refTitulo}>
        <PainelTitulo className={cn(TITULO, "mt-4")}>{produto.nome}</PainelTitulo>
        <PainelDescricao
          className={cn(
            "mt-1 text-sm leading-snug",
            descricaoCurta && "line-clamp-2 [@media(max-height:500px)]:line-clamp-1",
          )}
        >
          {produto.descricao}
        </PainelDescricao>
      </div>
      <EtiquetaFolha produto={produto} className="mt-3" />
    </div>
  )
}
