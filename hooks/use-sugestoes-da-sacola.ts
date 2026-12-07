import { useMemo } from "react"
import { useCardapio } from "@/hooks/use-cardapio"
import { useLoja } from "@/lib/loja-atual"
import { calcularSubtotal, faltaParaMinimo, useSacola } from "@/lib/sacola"
import { QUANTIDADE_SUGESTOES, sugerirAdicionais } from "@/lib/sugestoes-sacola"

export function useSugestoesDaSacola() {
  const itens = useSacola((estado) => estado.itens)
  const { pedidoMinimo } = useLoja()
  const { data: categorias } = useCardapio()
  const falta = faltaParaMinimo(calcularSubtotal(itens), pedidoMinimo)
  return useMemo(
    () => sugerirAdicionais(categorias ?? [], itens, QUANTIDADE_SUGESTOES, falta),
    [categorias, itens, falta],
  )
}
