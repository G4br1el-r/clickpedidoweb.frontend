"use client"

import NumberFlow from "@number-flow/react"
import { startOfDay } from "date-fns"
import { BellRingIcon, InboxIcon } from "lucide-react"
import { AnimatePresence } from "motion/react"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAgora } from "@/hooks/use-agora"
import { useLarguraDoElemento } from "@/hooks/use-largura-do-elemento"
import type { Acao } from "@/lib/acesso/tipos"
import {
  chaves,
  useAvancarPedido,
  useDefinirEntrega,
  useFila,
  useLoja,
  useMotoboys,
  usePedidos,
  useSimularPedido,
} from "@/lib/admin/dados/consultas"
import { useEscopoDoAdmin, useListaEmEscopo } from "@/lib/admin/dados/escopo"
import type { Pedido, SomAlerta } from "@/lib/admin/dados/tipos"
import {
  usePreferenciasCarregadas,
  usePreferenciasFila,
  useSomDoAparelho,
} from "@/lib/admin/preferencias-fila"
import { resumoDosAjustes } from "@/lib/admin/regras/ajustes-fila"
import { type ColunaFila, colunasDaFila, novosPedidos, resumoDaFila } from "@/lib/admin/regras/fila"
import { lojaAbertaAgora } from "@/lib/admin/regras/loja"
import { rotuloStatus, tomDoStatus } from "@/lib/admin/regras/status"
import { temModulo } from "@/lib/admin/segmentos-painel"
import { tocarAlerta } from "@/lib/admin/som"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { plural } from "@/lib/formato"
import { ComMotivoDeBloqueio, useBloqueio } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoCartoes } from "../esqueletos"
import { FaixaRolavel } from "../faixa-rolavel"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { useImpressaoDePedidos } from "../impressao/impressao-de-pedidos"
import { Interruptor } from "../interruptor"
import { DetalhesPedido } from "../pedidos/detalhes-pedido"
import { usePedidoAberto } from "../pedidos/estado-lista"
import { Traco } from "../traco"
import { AjustesDaFila } from "./ajustes-da-fila"
import { CartaoFila } from "./cartao-fila"
import { ChaveDaLoja } from "./chave-da-loja"

const SONS: { valor: SomAlerta; rotulo: string }[] = [
  { valor: "suave", rotulo: "Suave" },
  { valor: "alto", rotulo: "Alto" },
  { valor: "muito-alto", rotulo: "Muito alto" },
]

/** Quanto tempo o "Chegou agora" fica no cartão. */
const DESTAQUE_MS = 10_000

function useLojasEmEscopo() {
  return useListaEmEscopo({
    chave: (filialId) => [...chaves.loja(filialId), "em-escopo"],
    ler: async (servidor) => [await servidor.loja()],
  })
}

function Chave({
  id,
  rotulo,
  marcada,
  aoMudar,
  acao,
}: {
  id: string
  rotulo: string
  marcada: boolean
  aoMudar: (marcada: boolean) => void
  acao?: Acao
}) {
  const { bloqueado, motivo } = useBloqueio(acao)
  return (
    <div className="flex items-center gap-2">
      <ComMotivoDeBloqueio motivo={motivo}>
        <Interruptor
          id={id}
          marcado={marcada}
          disabled={bloqueado}
          aoMudar={(proxima) => {
            aoMudar(proxima)
            return null
          }}
        />
      </ComMotivoDeBloqueio>
      <Label htmlFor={id} className="cursor-pointer">
        {rotulo}
      </Label>
    </div>
  )
}

/** Detecta pedidos que chegaram desde a última leitura: destaque no cartão e alerta sonoro. */
function useChegadas(pedidos: Pedido[] | undefined, aoChegar: (chegaram: Pedido[]) => void) {
  const conhecidos = useRef<Set<string> | null>(null)
  const [novos, setNovos] = useState<ReadonlySet<string>>(new Set())
  const somLigado = usePreferenciasFila((estado) => estado.somLigado)
  const tipoSom = useSomDoAparelho()
  const avisar = useEffectEvent(aoChegar)
  // Relógios do destaque ainda correndo: saem junto com a tela.
  const relogios = useRef(new Set<ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const correndo = relogios.current
    return () => {
      for (const relogio of correndo) clearTimeout(relogio)
      correndo.clear()
    }
  }, [])

  useEffect(() => {
    if (!pedidos) return
    // Na primeira leitura não há "novo": é o que já estava lá.
    if (conhecidos.current) {
      const chegaram = novosPedidos(conhecidos.current, pedidos)
      if (chegaram.length > 0) {
        if (somLigado) tocarAlerta(tipoSom)
        avisar(pedidos.filter((pedido) => chegaram.includes(chaveDaLinha(pedido))))
        setNovos((atuais) => new Set([...atuais, ...chegaram]))
        const relogio = setTimeout(() => {
          relogios.current.delete(relogio)
          setNovos((atuais) => new Set([...atuais].filter((id) => !chegaram.includes(id))))
        }, DESTAQUE_MS)
        relogios.current.add(relogio)
      }
    }
    conhecidos.current = new Set(pedidos.map(chaveDaLinha))
  }, [pedidos, somLigado, tipoSom])

  return novos
}

function Coluna({
  coluna,
  agora,
  motoboys,
  novos,
  emAndamento,
  aoAvancar,
  aoAbrir,
  aoImprimir,
  comTitulo,
}: {
  coluna: ColunaFila
  agora: Date
  motoboys: ReturnType<typeof useMotoboys>["data"]
  novos: ReadonlySet<string>
  emAndamento: string | undefined
  aoAvancar: (pedido: Pedido) => void
  aoAbrir: (pedido: Pedido) => void
  aoImprimir: (pedido: Pedido) => void
  comTitulo: boolean
}) {
  return (
    <section
      aria-label={`${coluna.titulo}, ${coluna.pedidos.length}`}
      // Coluna sem bandeja: os cartões ficam direto na folha, e um fio separa as colunas.
      className="flex min-w-0 flex-col gap-2.5 lg:px-3 lg:first:pl-0 lg:last:pr-0"
    >
      {comTitulo && (
        <h2 className="flex items-center gap-2 pb-1 text-sm font-semibold">
          <Traco tom={tomDoStatus(coluna.status)} />
          {coluna.titulo}
          <span className="ml-auto text-[13px] font-medium text-muted-foreground tabular-nums">
            <NumberFlow value={coluna.pedidos.length} />
          </span>
        </h2>
      )}
      {coluna.pedidos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-3 py-8 text-center text-[13px] text-muted-foreground">
          Nenhum pedido aqui.
        </p>
      ) : (
        <AnimatePresence initial={false}>
          {coluna.pedidos.map((pedido) => (
            <CartaoFila
              key={chaveDaLinha(pedido)}
              pedido={pedido}
              agora={agora}
              motoboys={motoboys ?? []}
              novo={novos.has(chaveDaLinha(pedido))}
              ocupado={emAndamento === chaveDaLinha(pedido)}
              aoAvancar={() => aoAvancar(pedido)}
              aoAbrir={() => aoAbrir(pedido)}
              aoImprimir={() => aoImprimir(pedido)}
            />
          ))}
        </AnimatePresence>
      )}
    </section>
  )
}

/**
 * Largura mínima de uma coluna do quadro. Abaixo disso o cartão não leva o botão principal e as
 * ações de impressão lado a lado: o quadro vira abas, que dão o cartão inteiro a cada coluna.
 * Conta a largura do conteúdo (com a barra lateral aberta, um tablet de 768 px sobra pouco), não a da janela.
 */
const LARGURA_MINIMA_DA_COLUNA = 170

/** Fila ao vivo: o quadro do que está em andamento, com as chaves da loja e o alerta. */
export function PaginaFila({ intervaloSimulacao = 60_000 }: { intervaloSimulacao?: number }) {
  usePreferenciasCarregadas()
  const { segmento, escopo } = useEscopoDoAdmin()
  const consolidado = escopo.consolidado
  const agora = useAgora(30_000)
  const { ref: raiz, largura } = useLarguraDoElemento()
  const { data: fila, isError: filaComFalha, refetch: recarregarFila } = useFila()
  const { data: loja } = useLoja()
  const { data: lojas } = useLojasEmEscopo()
  const { data: motoboys } = useMotoboys()
  // Início do dia, não a hora: a chave da consulta só muda na virada do dia.
  const hoje = agora ? startOfDay(agora) : undefined
  const { data: concluidos = [] } = usePedidos(hoje ? { concluidosEm: hoje } : undefined, {
    ativo: Boolean(hoje),
  })
  const avancar = useAvancarPedido()
  const definirEntrega = useDefinirEntrega()
  const simularPedido = useSimularPedido()
  const [, abrirPedido] = usePedidoAberto()
  const preferencias = usePreferenciasFila()
  const somDoAparelho = useSomDoAparelho()
  const impressao = useImpressaoDePedidos()
  // Impressão automática: cada pedido novo entra uma vez na fila da impressora.
  const enviadosParaImprimir = useRef(new Set<string>())
  const novos = useChegadas(fila, (chegaram) => {
    for (const pedido of chegaram) {
      const daFilial = lojas?.find((item) => item.filialId === pedido.filialId)
      const chave = chaveDaLinha(pedido)
      if (!daFilial?.impressaoAutomatica) continue
      if (pedido.impressoEm || enviadosParaImprimir.current.has(chave)) continue
      enviadosParaImprimir.current.add(chave)
      impressao.imprimir(pedido)
    }
  })

  // Demonstração: um pedido novo chega de tempos em tempos.
  const simular = simularPedido.mutate
  useEffect(() => {
    if (!preferencias.simular || consolidado) return
    const relogio = setInterval(() => simular(), intervaloSimulacao)
    return () => clearInterval(relogio)
  }, [preferencias.simular, consolidado, intervaloSimulacao, simular])

  const aoAvancar = (pedido: Pedido) =>
    avancar.mutate(
      { id: pedido.id, de: pedido.status, filialId: pedido.filialId },
      {
        onSuccess: (atualizado) =>
          toast.success(
            `#${atualizado.numero}: ${rotuloStatus(atualizado.tipo, atualizado.status)}`,
          ),
        onError: (erro) => toast.error(erro.message),
      },
    )
  const aoAbrir = (pedido: Pedido) => abrirPedido(pedido)
  const alternarEntrega = (entrega: boolean) =>
    definirEntrega.mutate(entrega, {
      onSuccess: () =>
        avisarComDesfazer(
          entrega
            ? "Entrega ligada."
            : "Entrega desligada. Os pedidos de entrega em andamento continuam na fila.",
          () => definirEntrega.mutate(!entrega, { onError: (erro) => toast.error(erro.message) }),
        ),
      onError: (erro) => toast.error(erro.message),
    })

  const colunas = fila && agora ? colunasDaFila(fila, segmento, agora) : null
  const resumo = fila && agora ? resumoDaFila([...fila, ...concluidos], segmento, agora) : null
  const temEntrega = temModulo(segmento, "motoboys")
  const emAndamento =
    avancar.isPending && avancar.variables ? chaveDaLinha(avancar.variables) : undefined

  return (
    <div ref={raiz} className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Fila de pedidos"
        vivo
        resumo={
          resumo
            ? [
                `${resumo.emAndamento} em andamento`,
                `${resumo.concluidosHoje} concluídos hoje`,
                resumo.aguardandoPagamento > 0
                  ? `${plural(resumo.aguardandoPagamento, "aguardando", "aguardando")} pagamento online`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")
            : "Carregando a fila…"
        }
      />

      <AjustesDaFila
        resumo={resumoDosAjustes({
          aberta: loja ? (agora ? lojaAbertaAgora(loja, agora) : loja.aberta) : false,
          temEntrega,
          aceitaEntrega: loja?.aceitaEntrega ?? false,
          somLigado: preferencias.somLigado,
          simular: preferencias.simular,
          consolidado,
        })}
      >
        {consolidado ? (
          <p className="text-[13px] text-muted-foreground">
            Escolha uma filial para abrir ou fechar a loja
          </p>
        ) : (
          <ChaveDaLoja loja={loja} agora={agora} />
        )}
        {temEntrega && !consolidado && (
          <Chave
            id="aceita-entrega"
            rotulo="Entrega"
            acao="editar"
            marcada={loja?.aceitaEntrega ?? false}
            aoMudar={(entrega) => alternarEntrega(entrega)}
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Chave
            id="alerta-sonoro"
            rotulo="Alerta sonoro"
            marcada={preferencias.somLigado}
            aoMudar={(ligado) => {
              preferencias.ligarSom(ligado)
              // O toque na chave libera o som no navegador.
              if (ligado) tocarAlerta(somDoAparelho)
            }}
          />
          <Select
            value={preferencias.tipoSom ?? "padrao"}
            onValueChange={(tipo) =>
              preferencias.escolherSom(tipo === "padrao" ? null : (tipo as SomAlerta))
            }
          >
            <SelectTrigger size="sm" aria-label="Tipo do alerta" className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {/* Sem escolha neste aparelho, vale o som das configurações da loja. */}
                <SelectItem value="padrao">
                  Padrão da loja ({SONS.find((som) => som.valor === loja?.som)?.rotulo ?? "Alto"})
                </SelectItem>
                {SONS.map(({ valor, rotulo }) => (
                  <SelectItem key={valor} value={valor}>
                    {rotulo}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => tocarAlerta(somDoAparelho)}
          >
            <BellRingIcon data-icon="inline-start" />
            Testar
          </Button>
        </div>
        {!consolidado && (
          <div className="sm:ml-auto">
            <Chave
              id="simular-pedidos"
              rotulo="Simular pedidos chegando"
              marcada={preferencias.simular}
              aoMudar={preferencias.ligarSimulacao}
            />
          </div>
        )}
      </AjustesDaFila>

      {filaComFalha && !fila ? (
        <FalhaAoCarregar titulo="Não deu para carregar a fila" aoTentar={recarregarFila} />
      ) : !colunas || !agora ? (
        <EsqueletoCartoes quantidade={4} rotulo="Carregando a fila" />
      ) : colunas.every((coluna) => coluna.pedidos.length === 0) ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <InboxIcon />
            </EmptyMedia>
            <EmptyTitle>Nenhum pedido em andamento</EmptyTitle>
            <EmptyDescription>Os pedidos novos aparecem aqui sozinhos.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : largura !== null && largura >= colunas.length * LARGURA_MINIMA_DA_COLUNA ? (
        <div
          className="grid items-stretch divide-x divide-border/70"
          style={{ gridTemplateColumns: `repeat(${colunas.length}, minmax(0, 1fr))` }}
        >
          {colunas.map((coluna) => (
            <Coluna
              key={coluna.id}
              coluna={coluna}
              agora={agora}
              motoboys={motoboys}
              novos={novos}
              emAndamento={emAndamento}
              aoAvancar={aoAvancar}
              aoAbrir={aoAbrir}
              aoImprimir={impressao.imprimir}
              comTitulo
            />
          ))}
        </div>
      ) : (
        <Tabs defaultValue={colunas[0].id}>
          <FaixaRolavel>
            <TabsList className="w-max min-w-full justify-start">
              {colunas.map((coluna) => (
                <TabsTrigger key={coluna.id} value={coluna.id} className="gap-1.5">
                  <Traco tom={tomDoStatus(coluna.status)} className="h-3" />
                  {coluna.titulo}
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {coluna.pedidos.length}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </FaixaRolavel>
          {colunas.map((coluna) => (
            <TabsContent key={coluna.id} value={coluna.id}>
              <Coluna
                coluna={coluna}
                agora={agora}
                motoboys={motoboys}
                novos={novos}
                emAndamento={emAndamento}
                aoAvancar={aoAvancar}
                aoAbrir={aoAbrir}
                aoImprimir={impressao.imprimir}
                comTitulo={false}
              />
            </TabsContent>
          ))}
        </Tabs>
      )}

      <DetalhesPedido />
      {impressao.elemento}
    </div>
  )
}
