"use client"

import { ReceiptTextIcon, Share2Icon, StoreIcon } from "lucide-react"
import Link from "next/link"
import { AlternarTema } from "@/components/alternar-tema"
import { MenuMais } from "@/components/cardapio/barra-navegacao"
import { Dica } from "@/components/dica"
import { IconeSacola } from "@/components/sacola/ilha-sacola"
import { Button } from "@/components/ui/button"
import { useConsultaDeTela } from "@/hooks/use-consulta-de-tela"
import { useTelaGrande } from "@/hooks/use-tela-grande"
import { compartilharLoja } from "@/lib/compartilhar"
import { SeletorFilial } from "./seletor-filial"
import { SeletorLoja } from "./seletor-loja"

const SOBRE_FOTO = "rounded-full text-white hover:bg-white/15 hover:text-white"
const LARGURA_MINIMA_COMPLETA_PX = 420
const CONSULTA_COMPLETA = `(min-width: ${LARGURA_MINIMA_COMPLETA_PX}px)`
const LARGURA_MINIMA_FILIAL_NA_BARRA_PX = 1024
const CONSULTA_FILIAL_NA_BARRA = `(min-width: ${LARGURA_MINIMA_FILIAL_NA_BARRA_PX}px)`

export function BarraTopo({ aoVerDetalhes }: { aoVerDetalhes: () => void }) {
  const completa = useConsultaDeTela(CONSULTA_COMPLETA)
  const telaGrande = useTelaGrande()
  const filialNaBarra = useConsultaDeTela(CONSULTA_FILIAL_NA_BARRA)

  return (
    <header className="relative z-10" data-testid="barra-topo">
      <nav
        aria-label="Ações da loja"
        className="mx-auto flex h-14 w-full max-w-(--coluna-vitrine) items-center justify-end gap-0.5 px-2 md:gap-1 md:px-6"
      >
        <div className="mr-auto flex min-w-0 items-center gap-1">
          <SeletorLoja className={`${SOBRE_FOTO} min-w-0 bg-white/10 ring-1 ring-white/25`} />
          {filialNaBarra && (
            <SeletorFilial className={`${SOBRE_FOTO} bg-white/10 ring-1 ring-white/25`} />
          )}
        </div>
        {completa ? (
          <>
            <Dica texto="Sobre a loja">
              <Button
                type="button"
                variant="ghost"
                size="toque"
                className={`${SOBRE_FOTO} md:w-auto md:gap-2 md:px-3.5`}
                aria-label="A loja"
                onClick={aoVerDetalhes}
              >
                <StoreIcon />
                <span className="hidden md:inline">A loja</span>
              </Button>
            </Dica>
            <Dica texto="Compartilhar a loja">
              <Button
                type="button"
                variant="ghost"
                size="toque"
                className={`${SOBRE_FOTO} md:w-auto md:gap-2 md:px-3.5`}
                aria-label="Compartilhar"
                onClick={() => void compartilharLoja()}
              >
                <Share2Icon />
                <span className="hidden md:inline">Compartilhar</span>
              </Button>
            </Dica>
          </>
        ) : (
          <span className="text-white">
            <MenuMais aoVerDetalhes={aoVerDetalhes} somenteLoja />
          </span>
        )}
        <AlternarTema className={SOBRE_FOTO} />
        <Button
          asChild
          variant="outline"
          className="ml-1 h-11 gap-2 rounded-full border-white/35 bg-transparent px-4 text-sm font-medium text-white hover:bg-white/15 hover:text-white dark:border-white/35 dark:bg-transparent dark:hover:bg-white/15"
        >
          <Link href="/pedidos">
            <ReceiptTextIcon data-icon="inline-start" />
            Pedidos
          </Link>
        </Button>
        {telaGrande && (
          <span className="ml-1.5">
            <IconeSacola origemIcone="topo" />
          </span>
        )}
      </nav>
      {!filialNaBarra && (
        <div className="mx-auto -mt-1 flex w-full max-w-(--coluna-vitrine) px-2 pb-1">
          <SeletorFilial className={`${SOBRE_FOTO} h-9 bg-white/10 ring-1 ring-white/25`} />
        </div>
      )}
    </header>
  )
}
