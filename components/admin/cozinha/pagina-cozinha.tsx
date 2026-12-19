"use client"

import { startOfDay } from "date-fns"
import { ChefHatIcon, CloudOffIcon, TvIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useAgora } from "@/hooks/use-agora"
import { useTelaGrande } from "@/hooks/use-tela-grande"
import { useAvancarPedido, useCozinha, usePedidos } from "@/lib/admin/dados/consultas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useExibicaoDePedidos } from "@/lib/admin/exibicao-de-pedidos"
import {
  usePreferenciasCarregadas,
  usePreferenciasFila,
  useSomDoAparelho,
} from "@/lib/admin/preferencias-fila"
import {
  type ColunaCozinha,
  colunasDaCozinha,
  type FiltroCozinha,
  kpisDaCozinha,
  listaDaCozinha,
  pedidosDaCozinhaDeHoje,
  rodadasNaCozinha,
  rodadasNovas,
} from "@/lib/admin/regras/cozinha"
import { tocarAlerta } from "@/lib/admin/som"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { BarraDeExibicao } from "../exibicao/barra-de-exibicao"
import { ExibicaoDePedidos } from "../exibicao/exibicao-de-pedidos"
import { FaixaDeKpis } from "../faixa-de-kpis"
import { Interruptor } from "../interruptor"
import { ListaDoDia } from "../lista-do-dia"
import { ModoTelevisao } from "../modo-televisao"
import { DetalhesPedido } from "../pedidos/detalhes-pedido"
import { usePedidoAberto } from "../pedidos/estado-lista"
import { TicketCozinha } from "./ticket-cozinha"

const FILTROS: { valor: FiltroCozinha; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "mesas", rotulo: "Mesas" },
  { valor: "entrega", rotulo: "Entrega" },
  { valor: "retirada", rotulo: "Retirada" },
]

/** O que chega em cada coluna: a coluna vazia ensina, em vez de só dizer "nada". */
const VAZIA: Record<ColunaCozinha["id"], string> = {
  afazer: "Os pedidos novos e as rodadas das mesas chegam aqui.",
  preparando: "Toque em Iniciar preparo num ticket de A fazer.",
  prontos: "Marque um ticket como pronto e ele vem para cá.",
}

/** Toca o alerta quando chega pedido novo ou rodada nova de uma comanda. */
function useAlertaDeRodadas(pedidos: Pedido[] | undefined) {
  const conhecidas = useRef<Set<string> | null>(null)
  const somLigado = usePreferenciasFila((estado) => estado.somLigado)
  const tipoSom = useSomDoAparelho()

  useEffect(() => {
    if (!pedidos) return
    // Na primeira leitura não há "novo": é o que já estava na tela.
    if (conhecidas.current && somLigado && rodadasNovas(conhecidas.current, pedidos).length > 0) {
      tocarAlerta(tipoSom)
    }
    conhecidas.current = rodadasNaCozinha(pedidos)
  }, [pedidos, somLigado, tipoSom])
}

/**
 * Tela da cozinha (KDS): o que preparar agora, da rodada nova de cada comanda e dos
 * pedidos do site e do balcão. Pronto sai daqui: entrega e retirada seguem pela Fila
 * e a mesa fecha a conta em Mesas.
 */
export function PaginaCozinha({ intervalo = 4_000 }: { intervalo?: number }) {
  usePreferenciasCarregadas()
  const agora = useAgora(15_000)
  const telaGrande = useTelaGrande()
  const { data: pedidos, isError: falhou, refetch: recarregar } = useCozinha(intervalo)
  const hoje = agora ? startOfDay(agora) : undefined
  const { data: doDia = [] } = usePedidos(hoje ? { de: hoje, ate: hoje } : undefined, {
    ativo: Boolean(hoje),
  })
  const [, abrirPedido] = usePedidoAberto()
  const [vista, setVista] = useState<"andamento" | "hoje">("andamento")
  const [modoTv, setModoTv] = useState(false)
  const avancar = useAvancarPedido()
  const [filtro, setFiltro] = useState<FiltroCozinha>("todos")
  const somLigado = usePreferenciasFila((estado) => estado.somLigado)
  const ligarSom = usePreferenciasFila((estado) => estado.ligarSom)
  const tipoSom = useSomDoAparelho()
  useAlertaDeRodadas(pedidos)

  const segundosDosProntos = useExibicaoDePedidos((estado) => estado.segundosDosProntos)
  const modoDaTv = useExibicaoDePedidos((estado) => estado.modoDaTv)
  const colunas =
    pedidos && agora ? colunasDaCozinha(pedidos, filtro, agora, segundosDosProntos) : null
  const lista = colunas ? listaDaCozinha(colunas) : []
  const aoAbrir = (pedido: Pedido) => abrirPedido(pedido)
  const aoAvancar = (pedido: Pedido) =>
    avancar.mutate(
      { id: pedido.id, de: pedido.status, filialId: pedido.filialId },
      { onError: (erro) => toast.error(erro.message) },
    )
  const todosDeHoje = pedidos ? [...pedidos, ...doDia] : doDia
  const kpis = colunas && agora ? kpisDaCozinha(colunas, todosDeHoje, agora) : null
  const listaDeHoje = agora ? pedidosDaCozinhaDeHoje(todosDeHoje, agora) : []
  const emAndamento =
    avancar.isPending && avancar.variables ? chaveDaLinha(avancar.variables) : undefined

  const quadroDePedidos = (naTv: boolean) =>
    !colunas && falhou ? (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CloudOffIcon />
          </EmptyMedia>
          <EmptyTitle>Não deu para carregar a cozinha</EmptyTitle>
          <EmptyDescription>Confira a conexão e tente de novo.</EmptyDescription>
        </EmptyHeader>
        <Button type="button" variant="outline" onClick={() => recarregar()}>
          Tentar de novo
        </Button>
      </Empty>
    ) : !colunas || !agora ? (
      <div role="status" aria-label="Carregando a cozinha" className="grid gap-3 md:grid-cols-3">
        {[0, 1, 2].map((indice) => (
          <div key={indice} className="flex flex-col gap-2.5 max-md:not-first:hidden">
            <Skeleton className="mb-1 h-4 w-24" />
            <Skeleton className="h-48 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
          </div>
        ))}
      </div>
    ) : (
      <ExibicaoDePedidos
        colunas={colunas.filter((coluna) => coluna.status !== "pronto")}
        emFila
        prontos={colunas.find((coluna) => coluna.status === "pronto")?.pedidos}
        pedidos={lista}
        emColunas={telaGrande}
        vazioDaColuna={(id) => VAZIA[id as ColunaCozinha["id"]]}
        agora={agora}
        naTv={naTv}
        mostrarTotal={false}
        aoAbrir={aoAbrir}
        vazio={
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ChefHatIcon />
              </EmptyMedia>
              <EmptyTitle>Nada para preparar</EmptyTitle>
              <EmptyDescription>
                Os pedidos e as rodadas novas aparecem aqui sozinhos.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
        renderCard={(pedido) => (
          <TicketCozinha
            key={chaveDaLinha(pedido)}
            segundosDosProntos={segundosDosProntos}
            pedido={pedido}
            agora={agora}
            ocupado={emAndamento === chaveDaLinha(pedido)}
            aoAvancar={() => aoAvancar(pedido)}
            aoAbrir={() => aoAbrir(pedido)}
          />
        )}
      />
    )

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Cozinha"
        vivo
        resumo={
          colunas
            ? `${colunas[0].pedidos.length} a fazer · ${colunas[1].pedidos.length} preparando`
            : "Carregando a cozinha…"
        }
        acoes={
          <Button type="button" variant="outline" size="sm" onClick={() => setModoTv(true)}>
            <TvIcon data-icon="inline-start" />
            Modo televisão
          </Button>
        }
      />

      {kpis && <FaixaDeKpis itens={kpis} />}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-border/70 py-3">
        <ToggleGroup
          type="single"
          variant="segmento"
          size="sm"
          aria-label="Visão"
          value={vista}
          onValueChange={(valor) => valor && setVista(valor as "andamento" | "hoje")}
        >
          <ToggleGroupItem value="andamento">Em andamento</ToggleGroupItem>
          <ToggleGroupItem value="hoje">Todos de hoje</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          type="single"
          variant="segmento"
          size="sm"
          aria-label="Mostrar"
          value={filtro}
          onValueChange={(valor) => valor && setFiltro(valor as FiltroCozinha)}
        >
          {FILTROS.map(({ valor, rotulo }) => (
            <ToggleGroupItem key={valor} value={valor}>
              {rotulo}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-2">
          <Interruptor
            id="cozinha-alerta"
            marcado={somLigado}
            aoMudar={(ligado) => {
              ligarSom(ligado)
              if (ligado) tocarAlerta(tipoSom)
              return null
            }}
          />
          <Label htmlFor="cozinha-alerta" className="cursor-pointer">
            Alerta sonoro
          </Label>
        </div>
      </div>

      {modoTv ? (
        <ModoTelevisao
          titulo="Cozinha"
          aoSair={() => setModoTv(false)}
          semRolagem={modoDaTv !== "rolar"}
        >
          <BarraDeExibicao naTv />
          {quadroDePedidos(true)}
        </ModoTelevisao>
      ) : vista === "hoje" ? (
        <ListaDoDia pedidos={listaDeHoje} aoAbrir={aoAbrir} />
      ) : (
        <>
          <BarraDeExibicao naTv={false} />
          {quadroDePedidos(false)}
        </>
      )}

      <DetalhesPedido />
    </div>
  )
}
