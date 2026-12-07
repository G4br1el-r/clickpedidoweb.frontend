"use client"

import { LockIcon } from "lucide-react"
import type { ComponentProps, ReactElement } from "react"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import type { Acao, TelaDeAcesso } from "@/lib/acesso/tipos"
import { useAcao } from "@/lib/admin/acesso"

export function useBloqueio(acao?: Acao, tela?: TelaDeAcesso) {
  const { permitido, motivo } = useAcao(acao ?? "ver", tela)
  const bloqueado = acao !== undefined && !permitido
  return { bloqueado, motivo: bloqueado ? motivo : null }
}

export function Cadeado() {
  return <LockIcon data-cadeado="" data-icon="inline-start" aria-hidden="true" />
}

export function ComMotivoDeBloqueio({
  motivo,
  children,
}: {
  motivo: string | null
  children: ReactElement
}) {
  if (!motivo) return children
  return (
    <Dica texto={motivo} lado="top">
      <span className="inline-flex cursor-not-allowed">{children}</span>
    </Dica>
  )
}

type BotaoAcaoProps = ComponentProps<typeof Button> & { acao: Acao; tela?: TelaDeAcesso }

export function BotaoAcao({ acao, tela, disabled, children, ...props }: BotaoAcaoProps) {
  const { bloqueado, motivo } = useBloqueio(acao, tela)
  return (
    <ComMotivoDeBloqueio motivo={motivo}>
      <Button disabled={disabled || bloqueado} {...props}>
        {bloqueado && <Cadeado />}
        {children}
      </Button>
    </ComMotivoDeBloqueio>
  )
}
