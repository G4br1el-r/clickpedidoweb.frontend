import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import type { Funcionario } from "./tipos"
import { ID_DO_ROLE_DONO } from "./trava"

export function usuarioDaLoja(
  funcionarios: Funcionario[],
  lojaId: SegmentoPainelId,
  escolhidoId: string | null,
): Funcionario | null {
  const ativos = funcionarios.filter(
    (funcionario) => funcionario.lojaId === lojaId && funcionario.ativo,
  )
  return (
    ativos.find((funcionario) => funcionario.id === escolhidoId) ??
    ativos.find((funcionario) => funcionario.rolesIds.includes(ID_DO_ROLE_DONO)) ??
    ativos[0] ??
    null
  )
}
