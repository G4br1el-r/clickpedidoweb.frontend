import type { Filial, FilialId } from "./tipos"

export const ESCOLHA_TODAS = "todas"

export type EscolhaDeFilial = FilialId | typeof ESCOLHA_TODAS

export type Escopo = {
  ativa: Filial | null
  emEscopo: Filial[]
  consolidado: boolean
  mostraSeletor: boolean
}

const UMA_FILIAL = 1

export function escopoDe(escolha: EscolhaDeFilial, filiais: Filial[]): Escopo {
  const ativas = filiais.filter((filial) => filial.ativa).sort((a, b) => a.ordem - b.ordem)
  const unica = ativas.length === UMA_FILIAL ? ativas[0] : null
  const escolhida = ativas.find((filial) => filial.id === escolha) ?? null
  const ativa = unica ?? escolhida

  return {
    ativa,
    emEscopo: ativa ? [ativa] : ativas,
    consolidado: !ativa && ativas.length > UMA_FILIAL,
    mostraSeletor: ativas.length > UMA_FILIAL,
  }
}

export const MENSAGEM_SEM_FILIAL = "Escolha uma filial para continuar."

export function filialDeEscrita(escopo: Escopo, pedida?: FilialId): Filial {
  const filial = pedida
    ? escopo.emEscopo.find((candidata) => candidata.id === pedida)
    : escopo.ativa
  if (!filial) throw new Error(MENSAGEM_SEM_FILIAL)
  return filial
}

export function filialDeLeitura(escopo: Escopo, pedida?: FilialId): Filial | null {
  const indicada = pedida ? escopo.emEscopo.find((candidata) => candidata.id === pedida) : undefined
  return indicada ?? escopo.ativa ?? escopo.emEscopo[0] ?? null
}
