import { somenteDigitos } from "@/lib/checkout"
import type { Receita, TipoReceita } from "../dados/tipos"
import type { CampoDeFiltro, VisaoDeFiltros } from "../filtros/estado"
import { INFO_RECEITA } from "./farmacia"
import { normalizar } from "./filtro-pedidos"

export type CanalReceita = Receita["canal"]
export type PendenciaReceita = "com-pendencia" | "sem-pendencia"
export type FiltrosReceitas = {
  busca?: string
  tipos?: readonly TipoReceita[]
  canais?: readonly CanalReceita[]
  pendencia?: readonly PendenciaReceita[]
}

export const TIPOS_DE_RECEITA = Object.keys(INFO_RECEITA) as TipoReceita[]
export const CANAIS_DA_RECEITA: readonly CanalReceita[] = ["site", "whatsapp", "balcao"]
export const PENDENCIAS_DA_RECEITA: readonly PendenciaReceita[] = ["com-pendencia", "sem-pendencia"]

const ROTULO_DO_CANAL: Record<CanalReceita, string> = {
  site: "Site",
  whatsapp: "WhatsApp",
  balcao: "Balcão",
}
const ROTULO_DA_PENDENCIA: Record<PendenciaReceita, string> = {
  "com-pendencia": "Com pendência",
  "sem-pendencia": "Sem pendência",
}

export function filtrarReceitas(
  receitas: readonly Receita[],
  temPendencia: (receita: Receita) => boolean,
  { busca = "", tipos, canais, pendencia }: FiltrosReceitas,
): Receita[] {
  const termo = normalizar(busca).trim()
  const digitos = somenteDigitos(busca)
  const pendenciaDe = (receita: Receita): PendenciaReceita =>
    temPendencia(receita) ? "com-pendencia" : "sem-pendencia"
  return receitas.filter(
    (receita) =>
      (!tipos?.length || tipos.includes(receita.tipo)) &&
      (!canais?.length || canais.includes(receita.canal)) &&
      (!pendencia?.length || pendencia.includes(pendenciaDe(receita))) &&
      (!termo ||
        normalizar(`${receita.paciente.nome} ${receita.prescritor.nome}`).includes(termo) ||
        (digitos !== "" &&
          (receita.paciente.telefone.includes(digitos) ||
            String(receita.pedidoNumero ?? "").includes(digitos)))),
  )
}

export function camposDosFiltrosDeReceitas(
  receitas: readonly Receita[],
  temPendencia: (receita: Receita) => boolean,
  filtros: FiltrosReceitas,
): [CampoDeFiltro, CampoDeFiltro, CampoDeFiltro] {
  const semTipo = filtrarReceitas(receitas, temPendencia, { ...filtros, tipos: undefined })
  const semCanal = filtrarReceitas(receitas, temPendencia, { ...filtros, canais: undefined })
  const semPendencia = filtrarReceitas(receitas, temPendencia, { ...filtros, pendencia: undefined })
  return [
    {
      id: "tipo",
      titulo: "Tipo de receita",
      opcoes: TIPOS_DE_RECEITA.map((tipo) => ({
        valor: tipo,
        rotulo: INFO_RECEITA[tipo].nome,
        quantidade: semTipo.filter((receita) => receita.tipo === tipo).length,
      })),
    },
    {
      id: "canal",
      titulo: "Canal",
      opcoes: CANAIS_DA_RECEITA.map((canal) => ({
        valor: canal,
        rotulo: ROTULO_DO_CANAL[canal],
        quantidade: semCanal.filter((receita) => receita.canal === canal).length,
      })),
    },
    {
      id: "pendencia",
      titulo: "Conferência",
      opcoes: PENDENCIAS_DA_RECEITA.map((valor) => ({
        valor,
        rotulo: ROTULO_DA_PENDENCIA[valor],
        quantidade: semPendencia.filter(
          (receita) => temPendencia(receita) === (valor === "com-pendencia"),
        ).length,
      })),
    },
  ]
}

export const VISOES_PRONTAS_DE_RECEITAS: readonly VisaoDeFiltros[] = [
  { id: "com-pendencia", nome: "Com pendência", valores: { pendencia: ["com-pendencia"] } },
  {
    id: "controlados",
    nome: "Controlados",
    valores: { tipo: ["controle-especial", "notificacao-b", "notificacao-a"] },
  },
  { id: "antimicrobianos", nome: "Antimicrobianos", valores: { tipo: ["antimicrobiano"] } },
]
