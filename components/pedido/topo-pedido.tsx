"use client"

import { ArrowLeftIcon, XIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"
import { AlternarTema } from "@/components/alternar-tema"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import { useLoja } from "@/lib/loja-atual"

type Voltar = { href: string; rotulo: string; icone: "seta" | "fechar" }

const VOLTAR_AO_CARDAPIO: Voltar = { href: "/", rotulo: "Voltar ao cardápio", icone: "seta" }

export function TopoPedido({
  children,
  voltar = VOLTAR_AO_CARDAPIO,
}: {
  children?: ReactNode
  voltar?: Voltar
}) {
  const loja = useLoja()
  const Icone = voltar.icone === "fechar" ? XIcon : ArrowLeftIcon

  return (
    <header className="border-b border-border/70">
      <div className="mx-auto flex min-h-14 w-full max-w-[1120px] items-center gap-1 px-2 py-1 md:min-h-16 md:px-6">
        <Dica texto={voltar.rotulo}>
          <Button asChild variant="ghost" size="toque" className="rounded-full">
            <Link href={voltar.href} aria-label={voltar.rotulo}>
              <Icone />
            </Link>
          </Button>
        </Dica>
        <span className="relative ml-1 size-8 shrink-0 overflow-hidden rounded-[10px] bg-white ring-1 ring-border/70">
          <Image src={loja.logo} alt="" fill sizes="32px" />
        </span>
        <p className="ml-2 line-clamp-2 min-w-0 flex-1 text-[15px] leading-tight font-semibold tracking-[-0.01em]">
          {loja.nome}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {children}
          <AlternarTema />
        </div>
      </div>
    </header>
  )
}
