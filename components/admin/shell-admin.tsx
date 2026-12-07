"use client"

import { type ReactNode, useRef } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { useEquipeCarregada } from "@/lib/acesso/equipe"
import { useConfigCarregada } from "@/lib/admin/config"
import { useFilialAtual, useFilialCarregada } from "@/lib/admin/filial-atual"
import { useSegmentoAtual, useSegmentoCarregado } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual, useUsuarioCarregado } from "@/lib/admin/usuario-atual"
import { useFiliaisCarregadas } from "@/lib/filiais/registro"
import { cn } from "@/lib/utils"
import { AtalhosDoPainel } from "./atalhos-do-painel"
import { BarraLateralAdmin } from "./barra-lateral-admin"
import { FocoNoTitulo } from "./foco-no-titulo"
import { PainelToaster } from "./painel-toaster"
import { useFadeNaTroca } from "./use-fade-na-troca"

export const ID_DO_CONTEUDO_DO_PAINEL = "conteudo-do-painel"

export function ShellAdmin({ className, children }: { className?: string; children: ReactNode }) {
  useConfigCarregada()
  useSegmentoCarregado()
  useFiliaisCarregadas()
  useFilialCarregada()
  useEquipeCarregada()
  useUsuarioCarregado()

  const principal = useRef<HTMLElement>(null)
  const segmento = useSegmentoAtual((estado) => estado.segmento)
  const filial = useFilialAtual((estado) => estado.escolha)
  const usuario = useUsuarioAtual((estado) => estado.funcionarioId)
  useFadeNaTroca(principal, `${segmento}|${filial}|${usuario}`)

  return (
    <SidebarProvider className={cn("painel-admin bg-sidebar", className)}>
      <a href={`#${ID_DO_CONTEUDO_DO_PAINEL}`} className="pular-para-conteudo">
        Ir para o conteúdo
      </a>
      <FocoNoTitulo />
      <BarraLateralAdmin />
      <SidebarInset
        ref={principal}
        id={ID_DO_CONTEUDO_DO_PAINEL}
        tabIndex={-1}
        className="min-w-0 bg-card outline-none md:peer-data-[variant=inset]:rounded-2xl md:peer-data-[variant=inset]:shadow-none md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-border/70"
      >
        {children}
      </SidebarInset>
      <AtalhosDoPainel />
      <PainelToaster />
    </SidebarProvider>
  )
}
