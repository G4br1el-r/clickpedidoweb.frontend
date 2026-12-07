"use client"

import { InfoIcon } from "lucide-react"
import Link from "next/link"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useLoja } from "@/lib/admin/dados/consultas"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { Filial } from "@/lib/filiais/tipos"

function LinkDasConfiguracoes() {
  return (
    <Link href="/admin/loja" className="underline underline-offset-4">
      Configurações da loja
    </Link>
  )
}

function AvisoDaFilial({ filial }: { filial: Filial }) {
  const { data: loja } = useLoja(filial.id)
  if (!loja || loja.aceitaEntrega) return null
  return (
    <Alert>
      <InfoIcon />
      <AlertTitle>{filial.nome} não está aceitando entregas agora.</AlertTitle>
      <AlertDescription>
        <span>
          Dá para cadastrar e editar à vontade. Para voltar a entregar, ligue a entrega na Fila ou
          em <LinkDasConfiguracoes />.
        </span>
      </AlertDescription>
    </Alert>
  )
}

/** Motoboys e bairros continuam editáveis com a entrega desligada; o aviso diz o porquê. */
export function AvisoSemEntrega() {
  const { escopo } = useEscopoDoAdmin()
  const { data: loja } = useLoja()
  if (escopo.consolidado) {
    return escopo.emEscopo.map((filial) => <AvisoDaFilial key={filial.id} filial={filial} />)
  }
  if (!loja || loja.aceitaEntrega) return null
  return (
    <Alert>
      <InfoIcon />
      <AlertTitle>A loja não está aceitando entregas agora.</AlertTitle>
      <AlertDescription>
        <span>
          Dá para cadastrar e editar à vontade. Para voltar a entregar, ligue a entrega na Fila ou
          em <LinkDasConfiguracoes />.
        </span>
      </AlertDescription>
    </Alert>
  )
}
