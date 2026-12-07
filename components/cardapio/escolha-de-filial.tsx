"use client"

import { MapPinIcon } from "lucide-react"
import { MOVIMENTO_DO_MODAL, RAIO_DO_MODAL, VEU_DO_MODAL } from "@/components/modal"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFiliaisAtivasDaLoja, useFilialDaVitrine } from "@/lib/filial-da-vitrine"
import { useFilial, useLoja, useLojaAtual, useSegmentoDaLoja } from "@/lib/loja-atual"
import { segmentos } from "@/lib/segmentos"
import { cn } from "@/lib/utils"
import { ICONES } from "./seletor-loja"

const UMA_FILIAL = 1

export function EscolhaDeFilial() {
  const lojaId = useSegmentoDaLoja()
  const loja = useLoja()
  const atual = useFilial()
  const filiais = useFiliaisAtivasDaLoja(lojaId)
  const escolher = useFilialDaVitrine((estado) => estado.escolher)
  const lida = [
    useLojaAtual((estado) => estado.hidratada),
    useFilialDaVitrine((estado) => estado.hidratada),
    useRegistroDeFiliais((estado) => estado.hidratado),
  ].every(Boolean)

  const aberta = lida && filiais.length > UMA_FILIAL && atual === null

  return (
    <Dialog open={aberta}>
      <DialogContent
        showCloseButton={false}
        overlayClassName={VEU_DO_MODAL}
        className={cn(RAIO_DO_MODAL, MOVIMENTO_DO_MODAL, "gap-5 p-6 ring-0 sm:max-w-[420px]")}
      >
        <DialogHeader className="gap-2 text-left">
          <span
            aria-hidden="true"
            className="mb-1 flex size-11 items-center justify-center rounded-full bg-accent text-marca-texto [&_svg]:size-5"
          >
            <MapPinIcon />
          </span>
          <DialogTitle className="text-lg leading-snug font-semibold tracking-[-0.015em]">
            Escolha a filial
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            A {loja.nome} tem mais de uma unidade. Escolha de qual você quer pedir.
          </DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {filiais.map((filial) => {
            const Icone = ICONES[filial.segmento]
            return (
              <li key={filial.id}>
                <button
                  type="button"
                  onClick={() => escolher(lojaId, filial.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icone aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                  <span className="grid min-w-0 gap-0.5 leading-tight">
                    <span className="text-[15px] font-semibold">{filial.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      {segmentos[filial.segmento].nome}
                    </span>
                    <span className="text-[13px] text-muted-foreground">{filial.endereco}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
