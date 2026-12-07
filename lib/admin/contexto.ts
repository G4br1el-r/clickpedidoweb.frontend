import { ABAS_DO_DASHBOARD, abasDo } from "./regras/dashboard/abas"
import type { SegmentoPainelId } from "./segmentos-painel"

const SEPARADOR = " · "
const UMA_ABA = 1

export function mensagemAgoraVendo(nome: string, detalhe: string): string {
  return `Agora vendo ${nome}${SEPARADOR}${detalhe}`
}

export function mensagemAgoraVendoComo(nome: string, perfil: string): string {
  return `Agora vendo como ${nome}${SEPARADOR}${perfil}`
}

export function subtituloDaLoja({
  consolidado,
  totalDeFiliais,
  filial,
  segmento,
}: {
  consolidado: boolean
  totalDeFiliais: number
  filial: string | null
  segmento: string
}): string {
  if (consolidado) return `Todas as filiais (${totalDeFiliais})`
  return filial ? `${filial}${SEPARADOR}${segmento}` : segmento
}

export function avisoDeAbasSoComFilial(titulos: readonly string[]): string | null {
  if (titulos.length === 0) return null
  const ultimo = titulos[titulos.length - 1]
  const lista =
    titulos.length === UMA_ABA ? ultimo : `${titulos.slice(0, -1).join(", ")} e ${ultimo}`
  const verbo = titulos.length === UMA_ABA ? "aparece" : "aparecem"
  return `${lista} só ${verbo} ao escolher uma filial`
}

export function titulosDasAbasSoComFilial(segmentos: readonly SegmentoPainelId[]): string[] {
  if (segmentos.length === 0) return []
  const noConsolidado = new Set(
    abasDo(segmentos[0], { consolidado: true, segmentos }).map((aba) => aba.id),
  )
  const porFilial = new Set(segmentos.flatMap((segmento) => abasDo(segmento).map((aba) => aba.id)))
  return ABAS_DO_DASHBOARD.filter((aba) => porFilial.has(aba.id) && !noConsolidado.has(aba.id)).map(
    (aba) => aba.titulo,
  )
}
