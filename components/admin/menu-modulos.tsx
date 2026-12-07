"use client"

import { motion } from "motion/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useAcesso } from "@/lib/admin/acesso"
import { moduloDoAtalho } from "@/lib/admin/atalhos"
import { avisoDeAbasSoComFilial, titulosDasAbasSoComFilial } from "@/lib/admin/contexto"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { type InfoModulo, menuDo } from "@/lib/admin/segmentos-painel"
import { segmentosEmEscopo } from "@/lib/filiais/segmentos"
import { AvisoEstoque } from "./estoque/aviso-estoque"

export const MODULO_DAS_CONFIGURACOES = "loja"

export function estaEm(caminho: string, href: string) {
  return href === "/admin" ? caminho === href : caminho === href || caminho.startsWith(`${href}/`)
}

export function ItemDoMenu({ modulo, ativo }: { modulo: InfoModulo; ativo: boolean }) {
  const { id, titulo, href, icone: Icone } = modulo
  const ligacao = useRef<HTMLAnchorElement>(null)
  const atalho = moduloDoAtalho(id)

  useEffect(() => {
    if (ativo) ligacao.current?.scrollIntoView({ block: "nearest" })
  }, [ativo])

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={ativo}
        tooltip={atalho ? `${titulo} (g ${atalho})` : titulo}
      >
        <Link ref={ligacao} href={href} aria-current={ativo ? "page" : undefined}>
          {ativo && (
            <motion.span
              layoutId="traco-menu"
              data-traco-menu=""
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-foreground group-data-[collapsible=icon]:hidden"
              transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            />
          )}
          <Icone />
          <span>{titulo}</span>
          {atalho && (
            <span
              data-atalho=""
              aria-hidden="true"
              className="ml-auto hidden rounded-sm border border-border/70 px-1 font-sans text-xs text-muted-foreground opacity-0 transition-opacity duration-150 group-hover/menu-item:opacity-100 group-focus-within/menu-item:opacity-100 group-has-data-[sidebar=menu-badge]/menu-item:hidden group-data-[collapsible=icon]:hidden [@media(pointer:fine)]:inline-block"
            >
              g {atalho}
            </span>
          )}
        </Link>
      </SidebarMenuButton>
      {id === "estoque" && <AvisoEstoque />}
    </SidebarMenuItem>
  )
}

export function MenuModulos() {
  const caminho = usePathname()
  const { escopo } = useEscopoDoAdmin()
  const { pode } = useAcesso()

  const grupos = menuDo(segmentosEmEscopo(escopo))
    .map(({ grupo, itens }) => ({
      grupo,
      itens: itens.filter((item) => item.id !== MODULO_DAS_CONFIGURACOES && pode(item.id, "ver")),
    }))
    .filter(({ itens }) => itens.length > 0)

  const aviso = escopo.consolidado
    ? avisoDeAbasSoComFilial(titulosDasAbasSoComFilial(segmentosEmEscopo(escopo)))
    : null

  return (
    <>
      {grupos.map(({ grupo, itens }) => (
        <SidebarGroup key={grupo}>
          <SidebarGroupLabel>{grupo}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {itens.map((modulo) => (
                <ItemDoMenu key={modulo.id} modulo={modulo} ativo={estaEm(caminho, modulo.href)} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
      {aviso && (
        <p className="px-4 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          {aviso}
        </p>
      )}
    </>
  )
}
