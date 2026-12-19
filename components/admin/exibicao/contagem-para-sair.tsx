"use client"

import { useAgora } from "@/hooks/use-agora"
import { SEGUNDOS_PRONTO_NUNCA_SAI, segundosParaSair } from "@/lib/admin/regras/exibicao"

const UM_SEGUNDO_EM_MS = 1000

/** Quanto falta para o pronto sair da tela: contagem discreta, de segundo em segundo. */
export function ContagemParaSair({ prontoEm, segundos }: { prontoEm: string; segundos: number }) {
  const agora = useAgora(UM_SEGUNDO_EM_MS)
  if (segundos === SEGUNDOS_PRONTO_NUNCA_SAI || !agora) return null
  return (
    <span className="text-xs text-muted-foreground tabular-nums">
      {`Sai em ${segundosParaSair(prontoEm, agora, segundos)} s`}
    </span>
  )
}
