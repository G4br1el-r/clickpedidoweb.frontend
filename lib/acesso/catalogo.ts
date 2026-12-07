import type { SecaoConfig } from "@/lib/admin/config"
import { ABAS_DO_DASHBOARD, type AbaId } from "@/lib/admin/regras/dashboard/abas"
import { SECOES } from "@/lib/admin/secoes"
import { MODULOS_PAINEL, type ModuloId } from "@/lib/admin/segmentos-painel"
import type { Acao, TelaDeAcesso } from "./tipos"

export type GrupoDeAcesso = "Telas" | "Configurações" | "Abas do dashboard"

export type TelaCatalogada = {
  id: TelaDeAcesso
  titulo: string
  grupo: GrupoDeAcesso
  acoes: readonly Acao[]
}

const SO_VER: readonly Acao[] = ["ver"]
const VER_E_EDITAR: readonly Acao[] = ["ver", "editar"]
const TODAS: readonly Acao[] = ["ver", "criar", "editar", "excluir"]

const ACOES_DOS_MODULOS: Record<ModuloId, readonly Acao[]> = {
  "visao-geral": ["ver", "editar", "excluir"],
  agendamentos: TODAS,
  fila: VER_E_EDITAR,
  pdv: ["ver", "criar"],
  cozinha: VER_E_EDITAR,
  mesas: TODAS,
  garcom: TODAS,
  receitas: VER_E_EDITAR,
  controlados: SO_VER,
  validade: VER_E_EDITAR,
  pedidos: ["ver", "editar", "excluir"],
  cardapio: TODAS,
  categorias: TODAS,
  estoque: VER_E_EDITAR,
  motoboys: TODAS,
  bairros: TODAS,
  filiais: ["ver", "criar", "editar"],
  equipe: TODAS,
  loja: VER_E_EDITAR,
}

export const idDaSecao = (id: SecaoConfig): TelaDeAcesso => `config:${id}`

export const idDaAba = (id: AbaId): TelaDeAcesso => `aba:${id}`

export const TELAS_DE_ACESSO: readonly TelaCatalogada[] = [
  ...MODULOS_PAINEL.map((modulo) => ({
    id: modulo.id,
    titulo: modulo.titulo,
    grupo: "Telas" as const,
    acoes: ACOES_DOS_MODULOS[modulo.id],
  })),
  ...SECOES.map((secao) => ({
    id: idDaSecao(secao.id),
    titulo: secao.titulo,
    grupo: "Configurações" as const,
    acoes: VER_E_EDITAR,
  })),
  ...ABAS_DO_DASHBOARD.map((aba) => ({
    id: idDaAba(aba.id),
    titulo: aba.titulo,
    grupo: "Abas do dashboard" as const,
    acoes: SO_VER,
  })),
]

export function buscarTela(id: string): TelaCatalogada | undefined {
  return TELAS_DE_ACESSO.find((tela) => tela.id === id)
}
