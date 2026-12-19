import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import type { FilialId } from "@/lib/filiais/tipos"

export type Acao = "ver" | "criar" | "editar" | "excluir"

export type TelaDeAcesso = string

export type Permissoes = Record<TelaDeAcesso, Acao[]>

export type Role = {
  id: string
  nome: string
  descricao: string
  protegido: boolean
  permissoes: Permissoes
}

export type Funcionario = {
  id: string
  lojaId: SegmentoPainelId
  nome: string
  telefone: string
  email: string
  /** Endereço da foto de perfil. Sem ela, o painel mostra as iniciais. */
  foto?: string
  rolesIds: string[]
  filiaisIds: FilialId[]
  todasAsFiliais: boolean
  ativo: boolean
}
