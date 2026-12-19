import { type Alerta, priorizarAlertas } from "./dashboard/alertas"

export type AvisoDaCentral = Alerta & { novo: boolean }

export const assinaturaDoAviso = (alerta: Alerta) => `${alerta.id}:${alerta.texto}`

const caminhoDe = (href: string) => href.split("?")[0] ?? href

export function avisosDaCentral(
  alertas: readonly Alerta[],
  telasPermitidas: readonly string[],
  vistos: readonly string[],
): { avisos: AvisoDaCentral[]; novos: number } {
  const permitidos = alertas.filter((alerta) =>
    telasPermitidas.includes(caminhoDe(alerta.acao.href)),
  )
  const { visiveis } = priorizarAlertas(permitidos, permitidos.length)
  const avisos = visiveis.map((alerta) => ({
    ...alerta,
    novo: !vistos.includes(assinaturaDoAviso(alerta)),
  }))
  return { avisos, novos: avisos.filter((aviso) => aviso.novo).length }
}
