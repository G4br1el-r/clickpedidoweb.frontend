"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { toast } from "sonner"
import { useLoja } from "@/lib/admin/dados/consultas"
import { useMarcarImpresso } from "@/lib/admin/dados/consultas-entrega"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { Cupom, useImpressora } from "./cupom"

/**
 * Fila de impressão dos cupons: um de cada vez, e cada um marcado como impresso.
 * `elemento` precisa estar na tela (fica escondido; é dele que sai o cupom).
 */
export function useImpressaoDePedidos() {
  const [fila, setFila] = useState<Pedido[]>([])
  const atual = fila[0]
  const { data: loja } = useLoja(atual?.filialId)
  const marcar = useMarcarImpresso(atual?.filialId)
  const { area, imprimir } = useImpressora("Cupom do pedido")

  // Com o cupom do primeiro da fila na tela, manda imprimir e passa para o próximo.
  // Só o pedido da vez dispara: cada cupom sai uma vez.
  const mandar = useEffectEvent((pedido: Pedido) => {
    imprimir()
    toast(`Cupom do pedido #${pedido.numero} enviado para impressão`)
    const proximo = () => setFila((resto) => resto.slice(1))
    marcar.mutateAsync(pedido.id).then(proximo, proximo)
  })
  useEffect(() => {
    if (atual && loja) mandar(atual)
  }, [atual, loja])

  return {
    imprimir: (pedido: Pedido) => setFila((atuais) => [...atuais, pedido]),
    elemento: atual && loja ? <Cupom pedido={atual} loja={loja.nome} area={area} /> : null,
  }
}
