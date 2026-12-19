"use client"

import {
  BanIcon,
  BikeIcon,
  ChevronsRightIcon,
  DownloadIcon,
  EllipsisIcon,
  PrinterIcon,
  XIcon,
} from "lucide-react"
import { AnimatePresence } from "motion/react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAcao, useTelaAtual } from "@/lib/admin/acesso"
import type { MotivoCancelamento, Motoboy, Pedido } from "@/lib/admin/dados/tipos"
import {
  cancelaveisDoLote,
  divisaoDoLote,
  entregasDoLote,
  motoboysDoLote,
  textoDoLote,
} from "@/lib/admin/regras/lote-pedidos"
import { useReservarRodape } from "@/lib/admin/rodape-reservado"
import { plural } from "@/lib/formato"
import { BotaoCarregando } from "../movimento/botao-carregando"
import { BlocoEntrando } from "../movimento/entrada-admin"
import { acaoDeCancelar } from "./acao-de-cancelar"
import { JanelaDeCancelamento } from "./janela-de-cancelamento"

/**
 * Barra que aparece quando há pedidos marcados na lista: diz quantos são, avança todos de uma
 * vez e limpa a seleção. Quem não tem próxima etapa (concluído, cancelado) é contado à parte e
 * nunca é mexido. Fica colada na parte de baixo da tela para o dedo achar no celular.
 */
export function BarraDeLote({
  selecionados,
  aoAvancar,
  aoLimpar,
  avancando = false,
  todos,
  aoExportar,
  aoCancelar,
  aoImprimir,
  motoboy,
}: {
  selecionados: Pedido[]
  aoAvancar: (pedidos: Pedido[]) => void
  aoLimpar: () => void
  avancando?: boolean
  todos?: { quantos: number; aoSelecionar: () => void }
  aoExportar?: (pedidos: Pedido[]) => void
  aoCancelar?: (pedidos: Pedido[], motivo: MotivoCancelamento | undefined) => void
  aoImprimir?: (pedidos: Pedido[]) => void
  motoboy?: { opcoes: Motoboy[]; aoAtribuir: (pedidos: Pedido[], motoboyId: string) => void }
}) {
  const { avancaveis, parados } = divisaoDoLote(selecionados)
  const cancelaveis = cancelaveisDoLote(selecionados)
  const entregas = entregasDoLote(selecionados)
  const filiaisDiferentes = new Set(entregas.map((pedido) => pedido.filialId)).size > 1
  const comMenu = Boolean(aoExportar || aoCancelar || aoImprimir || motoboy)
  const [cancelando, setCancelando] = useState(false)
  const { permitido: podeCancelar } = useAcao(acaoDeCancelar(useTelaAtual()))
  useReservarRodape(selecionados.length > 0)
  return (
    <AnimatePresence>
      {selecionados.length > 0 && (
        <BlocoEntrando
          key="barra-de-lote"
          role="region"
          aria-label="Ações em lote"
          className="sticky bottom-4 z-30 mx-auto flex w-full max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 shadow-lg"
        >
          <p className="text-sm font-medium tabular-nums">{textoDoLote(selecionados.length)}</p>
          {todos && (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={todos.aoSelecionar}
            >
              Selecionar os {plural(todos.quantos, "pedido", "pedidos")}
            </Button>
          )}
          {parados.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {parados.length} sem próxima etapa
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            {comMenu && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Mais ações do lote"
                  >
                    <EllipsisIcon />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" side="top" className="w-auto min-w-56">
                  {aoExportar && (
                    <DropdownMenuItem
                      className="min-h-11 md:min-h-0"
                      onSelect={() => aoExportar(selecionados)}
                    >
                      <DownloadIcon />
                      Baixar CSV da seleção
                    </DropdownMenuItem>
                  )}
                  {aoImprimir && (
                    <DropdownMenuItem
                      className="min-h-11 md:min-h-0"
                      onSelect={() => aoImprimir(selecionados)}
                    >
                      <PrinterIcon />
                      Imprimir {plural(selecionados.length, "cupom", "cupons")}
                    </DropdownMenuItem>
                  )}
                  {motoboy && filiaisDiferentes && (
                    <DropdownMenuItem disabled className="min-h-11 md:min-h-0">
                      <BikeIcon />
                      Motoboy: entregas de filiais diferentes
                    </DropdownMenuItem>
                  )}
                  {motoboy && !filiaisDiferentes && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger
                        className="min-h-11 md:min-h-0"
                        disabled={entregas.length === 0}
                      >
                        <BikeIcon />
                        {entregas.length === 1
                          ? "Motoboy da entrega"
                          : `Motoboy das ${entregas.length} entregas`}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="min-w-40">
                        {motoboysDoLote(entregas, motoboy.opcoes).map((opcao) => (
                          <DropdownMenuItem
                            key={opcao.id}
                            className="min-h-11 md:min-h-0"
                            onSelect={() => motoboy.aoAtribuir(entregas, opcao.id)}
                          >
                            {opcao.nome}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  )}
                  {aoCancelar && <DropdownMenuSeparator />}
                  {aoCancelar && (
                    <DropdownMenuItem
                      variant="destructive"
                      className="min-h-11 md:min-h-0"
                      disabled={cancelaveis.length === 0 || !podeCancelar}
                      onSelect={() => setCancelando(true)}
                    >
                      <BanIcon />
                      Cancelar {plural(cancelaveis.length, "pedido", "pedidos")}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={aoLimpar}>
              <XIcon data-icon="inline-start" />
              Limpar seleção
            </Button>
            <BotaoCarregando
              type="button"
              size="sm"
              acao="editar"
              carregando={avancando}
              rotuloCarregando="Avançando os pedidos"
              disabled={avancaveis.length === 0}
              onClick={() => aoAvancar(avancaveis)}
            >
              <ChevronsRightIcon data-icon="inline-start" />
              Avançar {plural(avancaveis.length, "pedido", "pedidos")}
            </BotaoCarregando>
          </div>
        </BlocoEntrando>
      )}
      {aoCancelar && (
        <JanelaDeCancelamento
          key="cancelar-lote"
          aberta={cancelando}
          aoMudar={setCancelando}
          titulo={`Cancelar ${plural(cancelaveis.length, "pedido", "pedidos")}?`}
          descricao="Os pedidos saem da fila e da cozinha. Quem já estava pago continua com o pagamento registrado."
          aoConfirmar={(motivo) => aoCancelar(cancelaveis, motivo)}
        />
      )}
    </AnimatePresence>
  )
}
