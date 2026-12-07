import { useRegistroDeFiliais } from "./filiais/registro"
import { useFilialDaVitrine } from "./filial-da-vitrine"
import { useLojaAtual } from "./loja-atual"

export function useVitrineLida(): boolean {
  const loja = useLojaAtual((estado) => estado.hidratada)
  const filial = useFilialDaVitrine((estado) => estado.hidratada)
  const registro = useRegistroDeFiliais((estado) => estado.hidratado)
  return loja && filial && registro
}
