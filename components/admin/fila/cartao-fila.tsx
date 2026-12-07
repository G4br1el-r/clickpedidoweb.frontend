"use client"

import { format } from "date-fns"
import {
  AlertTriangleIcon,
  BikeIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  PanelRightOpenIcon,
  PrinterIcon,
  ScaleIcon,
} from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import type { Motoboy, Pedido } from "@/lib/admin/dados/tipos"
import { textoCobranca, type Urgencia, urgencia } from "@/lib/admin/regras/fila"
import { textoRetirada } from "@/lib/admin/regras/numero"
import { itensParaPesar } from "@/lib/admin/regras/pesagem"
import { rotuloCanal } from "@/lib/admin/regras/rotulos"
import { rotuloAcao, tomDoStatus } from "@/lib/admin/regras/status"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { cn } from "@/lib/utils"
import { EtiquetaDeFilial } from "../filial-do-cadastro"
import { BotaoCarregando } from "../movimento/botao-carregando"
import { Traco } from "../traco"

const CANAL_CURTO = { entrega: "Entrega", retirada: "Retirada", atendimento: "Salão" } as const

/** O atraso aparece no tempo (pílula colorida) e num anel fino no cartão, nunca numa borda grossa. */
const ANEL_URGENCIA: Record<Urgencia, string> = {
  normal: "ring-border/80",
  atencao: "ring-(--tom-preparo)/45",
  atrasado: "ring-(--tom-cancelado)/45",
}

function Tempo({ pedido, agora }: { pedido: Pedido; agora: Date }) {
  const nivel = urgencia(pedido, agora)
  if (pedido.agendamento) {
    return (
      <span
        className={cn(
          "flex items-center gap-1",
          nivel === "atrasado" && "font-medium text-destructive",
        )}
      >
        <ClockIcon className="size-3.5" aria-hidden="true" />
        {format(new Date(pedido.agendamento.inicio), "HH:mm")} · {pedido.agendamento.duracaoMin} min
        {nivel === "atrasado" && " · passou da hora"}
      </span>
    )
  }
  const minutos = Math.max(0, Math.floor((agora.getTime() - Date.parse(pedido.criadoEm)) / 60_000))
  const Icone = nivel === "normal" ? ClockIcon : AlertTriangleIcon
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-md whitespace-nowrap tabular-nums",
        nivel !== "normal" && "-my-0.5 px-1.5 py-0.5 font-medium",
        nivel === "atencao" && "bg-(--tom-preparo)/12 text-(--tom-preparo-texto)",
        nivel === "atrasado" &&
          "bg-(--tom-cancelado)/10 text-destructive dark:text-(--tom-cancelado)",
      )}
    >
      <Icone className="size-3.5" aria-hidden="true" />
      {format(new Date(pedido.criadoEm), "HH:mm")} · {minutos} min
      {nivel === "atrasado" && <span className="sr-only">, atrasado</span>}
    </span>
  )
}

/** Cartão de um pedido na fila: o que preparar, para quem, como cobrar e a próxima etapa. */
export function CartaoFila({
  pedido,
  agora,
  motoboys,
  novo,
  ocupado,
  aoAvancar,
  aoAbrir,
  aoImprimir,
}: {
  pedido: Pedido
  agora: Date
  motoboys: Motoboy[]
  novo: boolean
  ocupado: boolean
  aoAvancar: () => void
  aoAbrir: () => void
  aoImprimir: () => void
}) {
  const semMovimento = useReducedMotion()
  const acao = rotuloAcao(pedido.tipo, pedido.status)
  const chave = chaveDaLinha(pedido)
  const motoboy = motoboys.find(
    (item) => item.id === pedido.motoboyId && item.filialId === pedido.filialId,
  )
  // Açougue: carne no quilo que ainda não passou pela balança.
  const aPesar = !pedido.pesagem && itensParaPesar(pedido).length > 0
  const canal = pedido.mesa
    ? `Mesa ${pedido.mesa.numero}`
    : CANAL_CURTO[pedido.tipo as keyof typeof CANAL_CURTO]

  return (
    <motion.article
      // O mesmo id em todas as colunas: ao avançar, o cartão anda até a coluna seguinte.
      layoutId={semMovimento ? undefined : `cartao-fila-${chave}`}
      initial={semMovimento ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        default: { duration: 0.25, ease: [0.23, 1, 0.32, 1] },
        layout: { duration: 0.25, ease: [0.23, 1, 0.32, 1] },
      }}
      aria-labelledby={`pedido-${chave}`}
      className="relative"
    >
      <Card
        className={cn(
          "@container/cartao gap-3 py-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 transition-[box-shadow] duration-200",
          ANEL_URGENCIA[urgencia(pedido, agora)],
          novo && "ring-2 ring-(--atencao)/55",
        )}
      >
        {/* Chegou agora: um realce na cor de atenção que esmaece sozinho. */}
        {novo && !semMovimento && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-xl bg-(--atencao)"
            initial={{ opacity: 0.1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 2.4, ease: "easeOut" }}
          />
        )}
        <CardHeader className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1 px-3">
          {/* O traço da etapa: troca de cor quando o pedido anda para a coluna seguinte. */}
          <Traco tom={tomDoStatus(pedido.status)} className="h-3" />
          <h3 id={`pedido-${chave}`} className="text-base font-semibold tabular-nums">
            #{pedido.numero}
          </h3>
          <span
            data-canal=""
            title={rotuloCanal(pedido.tipo)}
            className="text-[13px] text-muted-foreground"
          >
            {canal}
          </span>
          <EtiquetaDeFilial filialId={pedido.filialId} />
          {aPesar && (
            <Badge variant="secondary" className="gap-1">
              <ScaleIcon aria-hidden="true" />A pesar
            </Badge>
          )}
          {novo && (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
              <span aria-hidden="true" className="h-3 w-[3px] rounded-full bg-(--atencao)" />
              Chegou agora
            </span>
          )}
          <span className="ml-auto text-xs text-muted-foreground">
            <Tempo pedido={pedido} agora={agora} />
          </span>
        </CardHeader>

        <CardContent className="flex flex-col gap-2 px-3 text-sm">
          <div className="flex flex-col">
            <span className="font-medium">{pedido.cliente.nome}</span>
            {pedido.mesa?.garcom && (
              <span className="text-xs text-muted-foreground">Garçom: {pedido.mesa.garcom}</span>
            )}
            {pedido.endereco && (
              <span className="flex items-start gap-1 text-xs text-muted-foreground">
                <MapPinIcon className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                {pedido.endereco.logradouro}, {pedido.endereco.numero} · {pedido.endereco.bairro}
              </span>
            )}
          </div>
          <ul className="flex flex-col gap-1">
            {pedido.itens.map((item) => (
              <li key={item.id}>
                <span className="font-medium tabular-nums">{item.quantidade}×</span> {item.nome}
                {item.opcoes.length > 0 && (
                  <span className="block text-xs text-muted-foreground">
                    {item.opcoes.join(" · ")}
                  </span>
                )}
                {item.observacao && (
                  <span className="block text-xs italic">“{item.observacao}”</span>
                )}
              </li>
            ))}
          </ul>
          {pedido.observacao && (
            <p className="rounded-md bg-foreground/[0.05] px-2 py-1.5 text-xs">
              Obs.: {pedido.observacao}
            </p>
          )}
          {pedido.dataRetirada && (
            <p className="flex items-center gap-1 text-xs font-medium">
              <CalendarIcon className="size-3.5" aria-hidden="true" />
              {textoRetirada(pedido.dataRetirada)}
            </p>
          )}
          <p className="text-xs text-muted-foreground">{textoCobranca(pedido)}</p>
          {pedido.impressoEm && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <PrinterIcon className="size-3.5" aria-hidden="true" />
              Impresso às {format(new Date(pedido.impressoEm), "HH:mm")}
            </p>
          )}
          {motoboy && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <BikeIcon className="size-3.5" aria-hidden="true" />
              {motoboy.nome}
            </p>
          )}
        </CardContent>

        <CardFooter className="flex-wrap gap-2 border-border/70 bg-transparent px-3 pt-3">
          {acao ? (
            <BotaoCarregando
              type="button"
              size="sm"
              acao="editar"
              // Cartão estreito: o botão principal tem a linha só para ele, sem cortar o que diz.
              className="min-w-0 basis-full @min-[15rem]/cartao:basis-0 @min-[15rem]/cartao:flex-1"
              carregando={ocupado}
              rotuloCarregando="Avançando o pedido"
              onClick={aoAvancar}
            >
              {acao}
            </BotaoCarregando>
          ) : (
            <span className="min-w-0 flex-1 text-xs text-muted-foreground">Fecha em Mesas</span>
          )}
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            className="ml-auto @min-[15rem]/cartao:ml-0"
            aria-label={`${pedido.impressoEm ? "Reimprimir" : "Imprimir"} cupom de #${pedido.numero}`}
            onClick={aoImprimir}
          >
            <PrinterIcon />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={`Detalhes de #${pedido.numero}`}
            onClick={aoAbrir}
          >
            <PanelRightOpenIcon />
          </Button>
        </CardFooter>
      </Card>
    </motion.article>
  )
}
