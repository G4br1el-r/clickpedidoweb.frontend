"use client"

import { toast } from "sonner"
import { useAgora } from "@/hooks/use-agora"
import {
  useAtribuirMotoboy,
  useAvancarPedido,
  useCancelarPedido,
  useLoja,
  useMotoboys,
  usePedidos,
} from "@/lib/admin/dados/consultas"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { MotivoCancelamento, Pedido } from "@/lib/admin/dados/tipos"
import { chegaAteHoje, parametrosDoPeriodo } from "@/lib/admin/regras/periodo"
import { temModulo } from "@/lib/admin/segmentos-painel"
import { plural } from "@/lib/formato"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoLista } from "../esqueletos"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { useImpressaoDePedidos } from "../impressao/impressao-de-pedidos"
import { AoVivoRadar, useAvisosAoVivo } from "../visao-geral/ao-vivo"
import { ProvedorDaAba } from "../visao-geral/exportar"
import { FiltroPeriodo, usePeriodo } from "../visao-geral/filtro-periodo"
import { DetalhesPedido } from "./detalhes-pedido"
import { ListaPedidos } from "./lista-pedidos"

const ATUALIZAR_PEDIDOS_A_CADA_MS = 30_000

/** Pedidos do período, com busca, filtros, avanço em lote e os detalhes abrindo por cima da lista. */
export function PaginaPedidos() {
  const { periodo } = usePeriodo()
  const agora = useAgora()
  const aoVivo = Boolean(periodo && agora && chegaAteHoje(periodo, agora))
  const {
    data: pedidos,
    isError: comFalha,
    isFetching: sincronizando,
    dataUpdatedAt,
    refetch: recarregar,
  } = usePedidos(periodo ? { de: periodo.de, ate: periodo.ate } : undefined, {
    ativo: Boolean(periodo),
    ...(aoVivo ? { atualizarACada: ATUALIZAR_PEDIDOS_A_CADA_MS } : {}),
  })
  useAvisosAoVivo({
    pedidos,
    erro: comFalha,
    tentarDeNovo: recarregar,
    ativo: aoVivo,
    chave: periodo ? parametrosDoPeriodo(periodo) : "",
  })
  const { data: motoboys } = useMotoboys()
  const { data: loja } = useLoja()
  const avancar = useAvancarPedido()
  const cancelar = useCancelarPedido()
  const atribuir = useAtribuirMotoboy()
  const impressao = useImpressaoDePedidos()
  const { segmento } = useEscopoDoAdmin()

  /** Um de cada vez, na ordem da lista: se um falhar, os outros seguem e o aviso conta quantos. */
  const emLote = async (
    lote: Pedido[],
    fazer: (pedido: Pedido) => Promise<unknown>,
    [certo, errado]: [[string, string], [string, string]],
  ) => {
    let feitos = 0
    let falhas = 0
    for (const pedido of lote) {
      try {
        await fazer(pedido)
        feitos += 1
      } catch {
        falhas += 1
      }
    }
    if (feitos > 0) toast.success(`${plural(feitos, ...certo)}.`)
    if (falhas > 0) toast.error(`${plural(falhas, ...errado)}. Confira e tente de novo.`)
  }

  const avancarLote = (lote: Pedido[]) =>
    emLote(
      lote,
      (pedido) =>
        avancar.mutateAsync({ id: pedido.id, de: pedido.status, filialId: pedido.filialId }),
      [
        ["pedido avançou", "pedidos avançaram"],
        ["pedido não avançou", "pedidos não avançaram"],
      ],
    )

  const atribuirMotoboy = (lote: Pedido[], motoboyId: string) =>
    emLote(
      lote,
      (pedido) => atribuir.mutateAsync({ id: pedido.id, motoboyId, filialId: pedido.filialId }),
      [
        ["entrega com motoboy", "entregas com motoboy"],
        ["entrega ficou sem motoboy", "entregas ficaram sem motoboy"],
      ],
    )

  const cancelarLote = (lote: Pedido[], motivo: MotivoCancelamento | undefined) =>
    emLote(
      lote,
      (pedido) =>
        cancelar.mutateAsync({
          id: pedido.id,
          de: pedido.status,
          filialId: pedido.filialId,
          ...(motivo ? { motivo } : {}),
        }),
      [
        ["pedido cancelado", "pedidos cancelados"],
        ["pedido não foi cancelado", "pedidos não foram cancelados"],
      ],
    )

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Pedidos"
        resumo="Toque num pedido para ver os detalhes, avançar ou chamar o motoboy. Marque vários para avançar de uma vez."
      />
      <FiltroPeriodo />
      {aoVivo && pedidos && (
        <p className="text-sm">
          <AoVivoRadar sincronizando={sincronizando} atualizadoEm={dataUpdatedAt || null}>
            Ao vivo
          </AoVivoRadar>
        </p>
      )}
      {comFalha && !pedidos ? (
        <FalhaAoCarregar titulo="Não deu para carregar os pedidos" aoTentar={recarregar} />
      ) : pedidos && periodo ? (
        <ProvedorDaAba loja={loja?.nome ?? ""} aba="Pedidos" periodo={periodo}>
          <ListaPedidos
            pedidos={pedidos}
            motoboys={motoboys}
            aoAvancarLote={avancarLote}
            avancandoLote={avancar.isPending}
            aoCancelarLote={cancelarLote}
            aoImprimirLote={(lote) => {
              for (const pedido of lote) impressao.imprimir(pedido)
            }}
            {...(temModulo(segmento, "motoboys") ? { aoAtribuirMotoboy: atribuirMotoboy } : {})}
          />
        </ProvedorDaAba>
      ) : (
        <EsqueletoLista rotulo="Carregando pedidos" linhas={8} />
      )}
      {impressao.elemento}
      <DetalhesPedido />
    </div>
  )
}
