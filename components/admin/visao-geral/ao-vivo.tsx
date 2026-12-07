"use client"

import { type ReactNode, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import type { Pedido } from "@/lib/admin/dados/tipos"
import {
  chaveDoPedido,
  pedidosNovos,
  textoAtualizadoHa,
} from "@/lib/admin/regras/dashboard/ao-vivo"
import { plural } from "@/lib/formato"
import { Carregador } from "../movimento/carregador"

const RELOGIO_DO_TEXTO_MS = 5000
const DURACAO_DO_AVISO_MS = 4000
const ID_DO_AVISO_DE_FALHA = "falha-ao-atualizar-pedidos"
const ID_DO_AVISO_DE_PEDIDO = "pedido-novo"

function TextoAtualizadoHa({ atualizadoEm }: { atualizadoEm: number }) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    setAgora(Date.now())
    const relogio = setInterval(() => setAgora(Date.now()), RELOGIO_DO_TEXTO_MS)
    return () => clearInterval(relogio)
  }, [])
  return (
    <span className="text-muted-foreground tabular-nums">
      {textoAtualizadoHa(agora, atualizadoEm)}
    </span>
  )
}

export function AoVivoRadar({
  sincronizando,
  atualizadoEm = null,
  children,
}: {
  sincronizando: boolean
  atualizadoEm?: number | null
  children: ReactNode
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <span className="inline-flex items-center gap-2">
        {sincronizando ? (
          <Carregador
            variante="radar"
            rotulo="Atualizando ao vivo"
            className="size-4 text-(--tom-pronto)"
          />
        ) : (
          <span aria-hidden="true" className="grid size-4 place-items-center">
            <span className="size-2 rounded-full bg-(--tom-pronto)" />
          </span>
        )}
        {children}
      </span>
      {atualizadoEm !== null && (
        <>
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <TextoAtualizadoHa atualizadoEm={atualizadoEm} />
        </>
      )}
    </span>
  )
}

export function useAvisosAoVivo({
  pedidos,
  erro,
  tentarDeNovo,
  ativo,
  chave = "",
}: {
  pedidos: Pedido[] | undefined
  erro: boolean
  tentarDeNovo: () => void
  ativo: boolean
  chave?: string
}) {
  const vistos = useRef<Set<string> | null>(null)
  const chaveAnterior = useRef(chave)
  const erroAnterior = useRef(false)

  useEffect(() => {
    if (chaveAnterior.current !== chave) {
      chaveAnterior.current = chave
      vistos.current = null
    }
    if (!ativo || !pedidos) {
      vistos.current = null
      return
    }
    const novos = pedidosNovos(vistos.current, pedidos)
    vistos.current = new Set(pedidos.map(chaveDoPedido))
    if (novos.length === 0) return
    toast.info(
      novos.length === 1
        ? `Pedido novo: #${novos[0].numero}`
        : `${plural(novos.length, "pedido novo", "pedidos novos")}`,
      { id: ID_DO_AVISO_DE_PEDIDO, duration: DURACAO_DO_AVISO_MS },
    )
  }, [pedidos, ativo, chave])

  useEffect(() => {
    const falhouAgora = ativo && erro && !erroAnterior.current
    erroAnterior.current = erro
    if (!falhouAgora) return
    toast.error("Não deu para atualizar os pedidos", {
      id: ID_DO_AVISO_DE_FALHA,
      action: { label: "Tentar de novo", onClick: tentarDeNovo },
    })
  }, [erro, ativo, tentarDeNovo])
}
