"use client"

import { CommandIcon } from "lucide-react"
import Link from "next/link"
import { Fragment, type ReactNode } from "react"
import { AlternarTema } from "@/components/alternar-tema"
import { Dica } from "@/components/dica"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { usePaleta } from "@/lib/admin/paleta"
import { type ModuloId, tituloDoModulo } from "@/lib/admin/segmentos-painel"
import { useTeclasDaPaleta } from "@/lib/admin/use-teclas-da-paleta"
import { CentralDeAvisos } from "./central-de-avisos"
import { ContextoNoCelular } from "./contexto-no-celular"
import { MenuDemonstracao } from "./menu-demonstracao"
import { SeletorFilial } from "./seletor-filial"
import { useTemaSuave } from "./use-tema-suave"

export type Trilha = { titulo: string; href?: string; modulo?: ModuloId }[]

export function CabecalhoAdmin({ trilha, acoes }: { trilha: Trilha; acoes?: ReactNode }) {
  const { segmento } = useEscopoDoAdmin()
  const { trocar } = useTemaSuave()
  const definirPaleta = usePaleta((estado) => estado.definirPaleta)
  const teclas = useTeclasDaPaleta()
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border/70 bg-card/90 px-3 backdrop-blur md:rounded-t-2xl md:px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator
        orientation="vertical"
        className="mr-1 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center max-sm:hidden"
      />
      <Breadcrumb className="min-w-0 max-sm:hidden">
        <BreadcrumbList className="flex-nowrap">
          {trilha.map(({ modulo, ...resto }, indice) => {
            const item = modulo ? { ...resto, titulo: tituloDoModulo(modulo, segmento) } : resto
            const ultimo = indice === trilha.length - 1
            return (
              <Fragment key={item.titulo}>
                {indice > 0 && <BreadcrumbSeparator className="hidden sm:block" />}
                <BreadcrumbItem className={ultimo ? "min-w-0" : "hidden sm:inline-flex"}>
                  {ultimo || !item.href ? (
                    <BreadcrumbPage className="truncate">{item.titulo}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <Link href={item.href} className="alvo-toque relative">
                        {item.titulo}
                      </Link>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {acoes}
        <div className="hidden items-center gap-1.5 lg:flex">
          <SeletorFilial />
          <MenuDemonstracao />
        </div>
        <div className="flex min-w-0 lg:hidden">
          <ContextoNoCelular />
        </div>
        <Dica texto={`Paleta de comandos (${teclas})`}>
          <Button
            type="button"
            variant="ghost"
            size="toque"
            aria-label="Abrir a paleta de comandos"
            aria-keyshortcuts={teclas.startsWith("⌘") ? "Meta+K" : "Control+K"}
            onClick={() => definirPaleta(true)}
          >
            <CommandIcon className="size-5" />
          </Button>
        </Dica>
        <CentralDeAvisos />
        <AlternarTema aoTrocar={trocar} className="max-sm:hidden" />
      </div>
    </header>
  )
}
