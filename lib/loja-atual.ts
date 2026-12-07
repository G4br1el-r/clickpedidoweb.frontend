import { useMemo } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Filial } from "./filiais/tipos"
import { type Vitrine, vitrineDaFilial } from "./filiais/vitrine"
import { filialDaLoja, useFilialDaLoja } from "./filial-da-vitrine"
import { cardapioCasaDaPizza, casaDaPizza } from "./mock/casa-da-pizza"
import { cardapioDrogariaBemEstar, drogariaBemEstar } from "./mock/drogaria-bem-estar"
import { FILIAIS_DEMO } from "./mock/filiais"
import {
  VITRINES_DE_FILIAL,
  vitrineAcougue,
  vitrineAdega,
  vitrineQuiosque,
  vitrineSalao,
} from "./mock/vitrines"
import type { SegmentoId } from "./segmentos"
import { variaveisClaras, variaveisEscuras } from "./tema"
import type { Categoria, Loja } from "./tipos"

/** Lojas da demonstração: a vitrine é a mesma, o que muda é a loja escolhida no topo. */
export const LOJAS = [
  { loja: casaDaPizza as Loja, categorias: cardapioCasaDaPizza as Categoria[] },
  { loja: drogariaBemEstar as Loja, categorias: cardapioDrogariaBemEstar as Categoria[] },
  vitrineAdega as Vitrine,
  vitrineAcougue as Vitrine,
  vitrineSalao as Vitrine,
  vitrineQuiosque as Vitrine,
] as const

export type LojaId =
  | "casa-da-pizza"
  | "drogaria-bem-estar"
  | "adega-da-vila"
  | "acougue-sabor-da-carne"
  | "emporio-das-deusas"
  | "quiosque-do-mineiro"

const PADRAO: LojaId = "casa-da-pizza"
const CHAVE = "clickpedido-loja"

export function ehLojaId(id: unknown): id is LojaId {
  return LOJAS.some(({ loja }) => loja.id === id)
}

const daLoja = (id: LojaId) => LOJAS.find(({ loja }) => loja.id === id) ?? LOJAS[0]

type EstadoLoja = {
  id: LojaId
  hidratada: boolean
  escolher: (id: LojaId) => void
}

/** Loja que a vitrine mostra. Fica salva neste navegador. */
export const useLojaAtual = create<EstadoLoja>()(
  persist(
    (set) => ({
      id: PADRAO,
      hidratada: false,
      escolher: (id) => set({ id }),
    }),
    {
      name: CHAVE,
      version: 1,
      // Hidrata depois da primeira pintura, para o HTML do servidor bater com o do cliente.
      skipHydration: true,
      partialize: ({ id }) => ({ id }),
      merge: (salvo, atual) => {
        const id = (salvo as { id?: unknown } | undefined)?.id
        return { ...atual, id: ehLojaId(id) ? id : PADRAO }
      },
      onRehydrateStorage: () => () => useLojaAtual.setState({ hidratada: true }),
    },
  ),
)

export function filialDaVitrine(): Filial | null {
  return filialDaLoja(daLoja(useLojaAtual.getState().id).loja.segmento)
}

export function useSegmentoDaLoja(): SegmentoId {
  return daLoja(useLojaAtual((estado) => estado.id)).loja.segmento
}

export function useLojaBase(): Loja {
  return daLoja(useLojaAtual((estado) => estado.id)).loja
}

export function useFilial(): Filial | null {
  const id = useLojaAtual((estado) => estado.id)
  return useFilialDaLoja(daLoja(id).loja.segmento)
}

const daFilial = (base: Vitrine, filial: Filial | null): Vitrine =>
  filial ? vitrineDaFilial(filial, base) : base

/** A loja escolhida, para código fora do React (checkout, pedido). */
export function lojaAtual(): Loja {
  return daFilial(daLoja(useLojaAtual.getState().id), filialDaVitrine()).loja
}

/** A loja escolhida, num componente: troca junto com o seletor. */
export function useLoja(): Loja {
  const id = useLojaAtual((estado) => estado.id)
  const filial = useFilial()
  return useMemo(() => daFilial(daLoja(id), filial).loja, [id, filial])
}

/** Simula uma API para exercitar os estados de carregamento das telas. */
export async function buscarCardapio(
  id: LojaId,
  filial: Filial | null = null,
): Promise<Categoria[]> {
  await new Promise((resolver) => setTimeout(resolver, 450))
  return daFilial(daLoja(id), filial).categorias
}

const emBloco = (variaveis: Record<string, string>) =>
  Object.entries(variaveis)
    .map(([nome, valor]) => `${nome}:${valor};`)
    .join("")

const LOJAS_DE_FILIAL: Loja[] = Object.values(VITRINES_DE_FILIAL).map(({ loja }) => loja)

export const NOMES_DAS_LOJAS: string[] = [
  ...LOJAS.map(({ loja }) => loja.nome),
  ...LOJAS_DE_FILIAL.map((loja) => loja.nome),
]

/**
 * Cores das outras lojas, presas a `data-loja` na raiz. A padrão (pizzaria) já vem do layout;
 * as outras vencem por serem mais específicas.
 */
export function cssDasLojas(): string {
  return [...LOJAS.map(({ loja }) => loja), ...LOJAS_DE_FILIAL]
    .filter((loja) => loja.id !== PADRAO)
    .map(
      (loja) =>
        `:root[data-loja="${loja.id}"]{${emBloco(variaveisClaras(loja.tema))}}` +
        `:root.dark[data-loja="${loja.id}"]{${emBloco(variaveisEscuras(loja.tema))}}`,
    )
    .join("")
}

const SEGMENTO_DE_CADA_LOJA = Object.fromEntries(LOJAS.map(({ loja }) => [loja.id, loja.segmento]))

const MODELO_DAS_FILIAIS_PROPRIAS = Object.fromEntries(
  FILIAIS_DEMO.filter((filial) => filial.modo === "proprio" && filial.modelo).map((filial) => [
    filial.id,
    filial.modelo,
  ]),
)

const VITRINE_DE_CADA_MODELO = Object.fromEntries(
  Object.entries(VITRINES_DE_FILIAL).map(([modelo, { loja }]) => [modelo, loja.id]),
)

const CHAVE_FILIAL = "clickpedido-filial"
const CHAVE_REGISTRO = "clickpedido-admin-filiais"

/**
 * Roda antes da primeira pintura: marca a loja salva na raiz, para a página já nascer nas
 * cores dela. O painel (/admin) tem as cores próprias e fica de fora.
 */
export const SCRIPT_LOJA = `try{if(!location.pathname.startsWith("/admin")){var ler=function(k){return JSON.parse(localStorage.getItem(k)||"{}")};var s=ler("${CHAVE}");var id=(s&&s.state&&s.state.id)||"${PADRAO}";var seg=${JSON.stringify(SEGMENTO_DE_CADA_LOJA)}[id];if(seg){var f=ler("${CHAVE_FILIAL}");var fid=f&&f.state&&f.state.escolhas&&f.state.escolhas[seg];var modelo=${JSON.stringify(MODELO_DAS_FILIAIS_PROPRIAS)}[fid];var r=ler("${CHAVE_REGISTRO}");var lista=r&&r.state&&r.state.filiais;if(lista&&lista.length){modelo=undefined;for(var i=0;i<lista.length;i++){if(lista[i].id===fid&&lista[i].modo==="proprio")modelo=lista[i].modelo}}var vitrine=modelo&&${JSON.stringify(VITRINE_DE_CADA_MODELO)}[modelo];if(vitrine)id=vitrine;if(id!=="${PADRAO}")document.documentElement.dataset.loja=id}}}catch(e){}`
