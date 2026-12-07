import { formatarTelefone } from "@/lib/admin/regras/mensagens"
import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { VITRINES_DE_FILIAL } from "@/lib/mock/vitrines"
import type { Categoria, Loja } from "@/lib/tipos"
import { semPrefixo } from "@/lib/vitrine"
import { ESCOLHA_TODAS, escopoDe } from "./escopo"
import { filiaisDaLoja } from "./segmentos"
import type { Filial, FilialId } from "./tipos"

export type Vitrine = { loja: Loja; categorias: Categoria[] }

export function lojaDaFilial(loja: Loja, filial: Filial): Loja {
  return {
    ...loja,
    endereco: filial.endereco,
    telefone: formatarTelefone(filial.telefone),
  }
}

export function categoriasDaFilial(categorias: Categoria[], filial: Filial): Categoria[] {
  if (filial.produtosOcultos.length === 0) return categorias
  const ocultos = new Set(filial.produtosOcultos.map(semPrefixo))
  return categorias
    .map((categoria) => ({
      ...categoria,
      produtos: categoria.produtos.filter((produto) => !ocultos.has(produto.id)),
    }))
    .filter((categoria) => categoria.produtos.length > 0)
}

export function modeloConhecido(
  modelo: string | undefined,
): modelo is keyof typeof VITRINES_DE_FILIAL {
  return modelo !== undefined && Object.hasOwn(VITRINES_DE_FILIAL, modelo)
}

export function vitrineDaFilial(filial: Filial, base: Vitrine): Vitrine {
  if (filial.modo === "proprio" && modeloConhecido(filial.modelo)) {
    return VITRINES_DE_FILIAL[filial.modelo] as Vitrine
  }
  return {
    loja: lojaDaFilial(base.loja, filial),
    categorias: categoriasDaFilial(base.categorias, filial),
  }
}

export function filialEscolhida(
  filiais: Filial[],
  lojaId: SegmentoPainelId,
  escolha: FilialId | undefined,
): Filial | null {
  const escopo = escopoDe(escolha ?? ESCOLHA_TODAS, filiaisDaLoja(filiais, lojaId))
  return escopo.mostraSeletor ? escopo.ativa : null
}
