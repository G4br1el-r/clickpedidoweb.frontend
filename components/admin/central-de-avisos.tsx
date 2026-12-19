"use client"

import { BellIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useAgora } from "@/hooks/use-agora"
import { useAvisosVistos } from "@/lib/admin/avisos-vistos"
import { useLoja, usePedidos } from "@/lib/admin/dados/consultas"
import { useProdutos } from "@/lib/admin/dados/consultas-cardapio"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useFarmacia } from "@/lib/admin/farmacia-estado"
import { useModulosPermitidos } from "@/lib/admin/modulos-permitidos"
import { assinaturaDoAviso, avisosDaCentral } from "@/lib/admin/regras/avisos"
import { alertasDoPainel } from "@/lib/admin/regras/dashboard/alertas"
import { plural } from "@/lib/formato"
import { lotesDemo, receitasDemo } from "@/lib/mock/admin/farmacia"
import { cn } from "@/lib/utils"

const INTERVALO_DOS_AVISOS_EM_MS = 30_000
const MAXIMO_NO_SELO = 9

function useCentralDeAvisos() {
  const { segmento } = useEscopoDoAdmin()
  const agora = useAgora()
  const { data: pedidos } = usePedidos(undefined, { atualizarACada: INTERVALO_DOS_AVISOS_EM_MS })
  const { data: produtos } = useProdutos()
  const { data: loja } = useLoja()
  const decisoes = useFarmacia((estado) => estado.decisoes)
  const modulos = useModulosPermitidos()
  const vistos = useAvisosVistos((estado) => estado.vistos)
  const marcar = useAvisosVistos((estado) => estado.marcar)

  useEffect(() => {
    void useAvisosVistos.persist.rehydrate()
  }, [])

  const { avisos, novos } = useMemo(() => {
    if (!agora || !pedidos || !produtos || !loja) return { avisos: [], novos: 0 }
    const farmacia =
      segmento === "farmacia"
        ? { lotes: lotesDemo(agora), receitas: receitasDemo(agora) }
        : { lotes: [], receitas: [] }
    const alertas = alertasDoPainel({
      segmento,
      agora,
      pedidos,
      produtos,
      loja,
      ...farmacia,
      decisoes,
      meta: null,
    })
    return avisosDaCentral(
      alertas,
      modulos.map((modulo) => modulo.href),
      vistos,
    )
  }, [agora, pedidos, produtos, loja, segmento, decisoes, modulos, vistos])

  return { avisos, novos, marcarVistos: () => marcar(avisos.map(assinaturaDoAviso)) }
}

export function CentralDeAvisos() {
  const { avisos, novos, marcarVistos } = useCentralDeAvisos()
  const [aberta, setAberta] = useState(false)
  const mudar = (abrir: boolean) => {
    if (!abrir) marcarVistos()
    setAberta(abrir)
  }

  return (
    <Popover open={aberta} onOpenChange={mudar}>
      <Dica texto="Avisos">
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="toque"
            aria-label={novos > 0 ? `Avisos: ${plural(novos, "novo", "novos")}` : "Avisos"}
            className="relative"
          >
            <BellIcon className="size-5" />
            {novos > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white tabular-nums"
              >
                {novos > MAXIMO_NO_SELO ? `${MAXIMO_NO_SELO}+` : novos}
              </span>
            )}
          </Button>
        </PopoverTrigger>
      </Dica>
      <PopoverContent align="end" className="w-80 p-0">
        <p className="border-b px-4 py-3 text-sm font-semibold">Avisos</p>
        {avisos.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            Tudo em dia por aqui.
          </p>
        ) : (
          <ul aria-label="Avisos" className="flex max-h-96 flex-col divide-y overflow-y-auto">
            {avisos.map((aviso) => (
              <li key={aviso.id} className="flex items-start gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    aviso.novo ? "bg-primary" : "bg-transparent",
                  )}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="text-sm">
                    {aviso.novo && <span className="sr-only">Novo: </span>}
                    {aviso.texto}
                  </p>
                  <Link
                    href={aviso.acao.href}
                    className="alvo-toque relative w-fit text-sm font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => mudar(false)}
                  >
                    {aviso.acao.rotulo}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
