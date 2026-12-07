import { useQuery } from "@tanstack/react-query"
import { buscarCardapio, useFilial, useLojaAtual } from "@/lib/loja-atual"

/** Cardápio da loja e da filial escolhidas. Só busca depois de ler a loja salva neste navegador. */
export function useCardapio() {
  const id = useLojaAtual((estado) => estado.id)
  const hidratada = useLojaAtual((estado) => estado.hidratada)
  const filial = useFilial()
  return useQuery({
    queryKey: ["cardapio", id, filial?.id ?? null, filial?.produtosOcultos.join(",") ?? null],
    queryFn: () => buscarCardapio(id, filial),
    enabled: hidratada,
  })
}
