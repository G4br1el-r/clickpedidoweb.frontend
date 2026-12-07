import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { idUnico, paraId } from "@/lib/filiais/nova-filial"
import { normalizarPermissoes } from "./permissoes"
import type { Funcionario, Permissoes, Role } from "./tipos"

export type DadosDoFuncionario = Omit<Funcionario, "id" | "lojaId">

export type DadosDoRole = { nome: string; descricao: string; permissoes: Permissoes }

export function montarFuncionario(
  lojaId: SegmentoPainelId,
  dados: DadosDoFuncionario,
  existentes: Funcionario[],
  atual?: Funcionario,
): Funcionario {
  const nome = dados.nome.trim()
  return {
    ...dados,
    nome,
    id: atual?.id ?? idUnico(`${lojaId}-${paraId(nome)}`, existentes),
    lojaId: atual?.lojaId ?? lojaId,
    filiaisIds: dados.todasAsFiliais ? [] : dados.filiaisIds,
  }
}

export function montarRole(dados: DadosDoRole, existentes: Role[], atual?: Role): Role {
  const nome = dados.nome.trim()
  return {
    id: atual?.id ?? idUnico(paraId(nome), existentes),
    nome,
    descricao: dados.descricao.trim(),
    protegido: atual?.protegido ?? false,
    permissoes: normalizarPermissoes(dados.permissoes),
  }
}
