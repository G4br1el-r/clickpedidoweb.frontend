import type { Filial } from "@/lib/filiais/tipos"
import type { Funcionario } from "./tipos"

export function filiaisPermitidas(funcionario: Funcionario, filiaisDaLoja: Filial[]): Filial[] {
  if (!funcionario.ativo) return []
  const ordenadas = [...filiaisDaLoja].sort((a, b) => a.ordem - b.ordem)
  if (funcionario.todasAsFiliais) return ordenadas
  return ordenadas.filter((filial) => funcionario.filiaisIds.includes(filial.id))
}
