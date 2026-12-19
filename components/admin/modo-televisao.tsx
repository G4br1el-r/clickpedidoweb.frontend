"use client"

import { format } from "date-fns"
import { MinimizeIcon } from "lucide-react"
import { type ReactNode, useEffect, useEffectEvent } from "react"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { useAgora } from "@/hooks/use-agora"
import { cn } from "@/lib/utils"

const ATUALIZAR_RELOGIO_MS = 15_000

/**
 * Tela de televisão: cobre o painel inteiro (menu e cabeçalho ficam por trás) e deixa só o
 * que a pessoa colocou dentro. Pede tela cheia ao navegador; Esc ou o botão saem.
 */
export function ModoTelevisao({
  titulo,
  aoSair,
  semRolagem = false,
  children,
}: {
  titulo: string
  aoSair: () => void
  semRolagem?: boolean
  children: ReactNode
}) {
  const agora = useAgora(ATUALIZAR_RELOGIO_MS)
  const sair = useEffectEvent(aoSair)

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") sair()
    }
    const aoMudarTelaCheia = () => {
      if (!document.fullscreenElement) sair()
    }
    document.addEventListener("keydown", aoTeclar)
    document.addEventListener("fullscreenchange", aoMudarTelaCheia)
    void document.documentElement.requestFullscreen?.().catch(() => undefined)
    return () => {
      document.removeEventListener("keydown", aoTeclar)
      document.removeEventListener("fullscreenchange", aoMudarTelaCheia)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    }
  }, [])

  return createPortal(
    <section
      aria-label="Modo televisão"
      className={cn(
        "fixed inset-0 z-40 flex flex-col gap-5 overscroll-contain bg-background p-6 lg:px-10",
        semRolagem ? "overflow-hidden" : "overflow-x-hidden overflow-y-auto",
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{titulo}</h1>
        <div className="flex items-center gap-4">
          {agora && (
            <span className="text-2xl font-semibold tabular-nums">{format(agora, "HH:mm")}</span>
          )}
          <Button type="button" variant="outline" size="sm" onClick={aoSair}>
            <MinimizeIcon data-icon="inline-start" />
            Sair do modo televisão
          </Button>
        </div>
      </div>
      {children}
    </section>,
    document.body,
  )
}
