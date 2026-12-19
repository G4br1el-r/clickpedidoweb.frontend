"use client"

import { format, startOfDay, subDays } from "date-fns"
import { ptBR } from "date-fns/locale"
import { CalendarRangeIcon, ChevronDownIcon, XIcon } from "lucide-react"
import { parseAsString, useQueryStates } from "nuqs"
import { useMemo, useState } from "react"
import { ptBR as calendarioPtBR } from "react-day-picker/locale"
import { Dica } from "@/components/dica"
import { Painel, PainelDescricao, PainelTitulo } from "@/components/painel-responsivo"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useAgora } from "@/hooks/use-agora"
import { useTelaGrande } from "@/hooks/use-tela-grande"
import {
  ATALHOS,
  type Atalho,
  cliqueNoCalendario,
  diasNoPeriodo,
  MAXIMO_DE_DIAS,
  normalizarPeriodo,
  type Periodo,
  periodoDoAtalho,
  rotuloDoPeriodo,
} from "@/lib/admin/regras/periodo"
import { FaixaRolavel } from "../faixa-rolavel"

const PERIODO_PADRAO = "7d"

export const PARAMETROS_PERIODO = { de: parseAsString, ate: parseAsString, data: parseAsString }

const naUrl = (data: Date) => format(data, "yyyy-MM-dd")
const curta = (data: Date) => format(data, "dd/MM", { locale: ptBR })

export function usePeriodo() {
  const agora = useAgora()
  const [datas, setDatas] = useQueryStates(PARAMETROS_PERIODO)
  const periodo = useMemo(
    () =>
      agora
        ? normalizarPeriodo({ de: datas.data ?? datas.de, ate: datas.data ?? datas.ate }, agora)
        : null,
    [datas.de, datas.ate, datas.data, agora],
  )
  const escolher = ({ de, ate }: Periodo) =>
    setDatas({ de: naUrl(de), ate: naUrl(ate), data: null })
  const limpar = () => setDatas({ de: null, ate: null, data: null })
  return { agora, periodo, escolher, limpar, personalizado: periodo?.atalho !== PERIODO_PADRAO }
}

export function textoDoPeriodo(periodo: Periodo) {
  const dias = diasNoPeriodo(periodo)
  const intervalo = dias === 1 ? curta(periodo.de) : `${curta(periodo.de)} a ${curta(periodo.ate)}`
  return `${intervalo} · ${dias === 1 ? "1 dia" : `${dias} dias`}`
}

function BotaoLimpar({ aoLimpar, className }: { aoLimpar: () => void; className?: string }) {
  return (
    <Dica texto="Voltar para os últimos 7 dias">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className={className}
        aria-label="Voltar para os últimos 7 dias"
        onClick={aoLimpar}
      >
        <XIcon />
      </Button>
    </Dica>
  )
}

function Atalhos({ aoEscolher, className }: { aoEscolher?: () => void; className?: string }) {
  const { agora, periodo, escolher } = usePeriodo()
  return (
    <ToggleGroup
      type="single"
      variant="segmento"
      size="sm"
      aria-label="Período"
      value={periodo?.atalho ?? ""}
      onValueChange={(valor) => {
        if (agora && valor) {
          escolher(periodoDoAtalho(valor as Atalho, agora))
          aoEscolher?.()
        }
      }}
      className={className}
    >
      {ATALHOS.map(({ id, rotulo }) => (
        <ToggleGroupItem key={id} value={id} className="cursor-pointer max-md:min-h-11">
          {rotulo}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function CalendarioDoPeriodo({ meses, aoEscolher }: { meses: number; aoEscolher: () => void }) {
  const { agora, periodo, escolher } = usePeriodo()
  const [inicio, setInicio] = useState<Date | null>(null)
  if (!agora) return null
  const rascunho = inicio
    ? { from: inicio, to: inicio }
    : periodo
      ? { from: periodo.de, to: periodo.ate }
      : undefined
  return (
    <Calendar
      mode="range"
      locale={calendarioPtBR}
      numberOfMonths={meses}
      defaultMonth={rascunho?.from}
      selected={rascunho}
      disabled={{
        before: subDays(startOfDay(agora), MAXIMO_DE_DIAS - 1),
        after: agora,
      }}
      onSelect={(_, dia) => {
        const resultado = cliqueNoCalendario(inicio, dia)
        if ("inicio" in resultado) {
          setInicio(resultado.inicio)
          return
        }
        setInicio(null)
        escolher(resultado)
        aoEscolher()
      }}
    />
  )
}

function FiltroEmFolha() {
  const { periodo, limpar, personalizado } = usePeriodo()
  const [aberto, setAberto] = useState(false)
  const fechar = () => setAberto(false)
  return (
    <>
      <div className="flex w-full items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-w-0 flex-1 justify-between tabular-nums max-md:min-h-11"
          onClick={() => setAberto(true)}
        >
          <span className="inline-flex items-center gap-2">
            <CalendarRangeIcon data-icon="inline-start" />
            {periodo ? rotuloDoPeriodo(periodo) : "Escolher datas"}
          </span>
          <ChevronDownIcon data-icon="inline-end" />
        </Button>
        {personalizado && <BotaoLimpar aoLimpar={limpar} className="size-11" />}
      </div>
      <Painel aberto={aberto} aoMudar={setAberto}>
        <div className="flex flex-col gap-4 overflow-y-auto p-4 pb-6">
          <PainelTitulo className="text-base font-semibold">Período</PainelTitulo>
          <PainelDescricao className="sr-only">
            Escolha um atalho ou as datas no calendário.
          </PainelDescricao>
          <FaixaRolavel className="max-w-full">
            <Atalhos aoEscolher={fechar} className="w-max flex-nowrap" />
          </FaixaRolavel>
          <div className="flex justify-center">
            <CalendarioDoPeriodo meses={1} aoEscolher={fechar} />
          </div>
        </div>
      </Painel>
    </>
  )
}

export function FiltroPeriodo({ emFolha = false }: { emFolha?: boolean }) {
  const { periodo, agora, limpar, personalizado } = usePeriodo()
  const telaGrande = useTelaGrande()
  const [aberto, setAberto] = useState(false)
  if (emFolha && !telaGrande) return <FiltroEmFolha />

  return (
    <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <FaixaRolavel className="max-w-full">
        <Atalhos className="w-max flex-nowrap" />
      </FaixaRolavel>

      <Popover open={aberto} onOpenChange={setAberto}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-start tabular-nums max-md:min-h-11"
          >
            <CalendarRangeIcon data-icon="inline-start" />
            {periodo ? textoDoPeriodo(periodo) : "Escolher datas"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          {agora && aberto && (
            <CalendarioDoPeriodo meses={telaGrande ? 2 : 1} aoEscolher={() => setAberto(false)} />
          )}
        </PopoverContent>
      </Popover>
      {personalizado && <BotaoLimpar aoLimpar={limpar} className="max-md:size-11" />}
    </div>
  )
}
