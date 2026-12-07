import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import type { DiaDaSerie } from "./resumo"

const LARGURA_BARRA_SEMANA = 56
const LARGURA_BARRA_QUINZENA = 40
const LARGURA_BARRA_MES = 24
const DIAS_DA_SEMANA = 7
const DIAS_DA_QUINZENA = 14

export function legendaDoDia(dia: DiaDaSerie, agora: Date): string {
  const data = format(dia.data, "EEEE, dd/MM", { locale: ptBR })
  return dia.hoje ? `${data} · até ${format(agora, "HH:mm")}` : data
}

export function larguraMaximaDaBarra(dias: number): number {
  if (dias <= DIAS_DA_SEMANA) return LARGURA_BARRA_SEMANA
  if (dias <= DIAS_DA_QUINZENA) return LARGURA_BARRA_QUINZENA
  return LARGURA_BARRA_MES
}
