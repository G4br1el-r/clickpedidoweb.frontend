import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import type { Filial, ModoDeFilial } from "./tipos"

export type DadosDaNovaFilial = {
  lojaId: SegmentoPainelId
  nome: string
  modo: ModoDeFilial
  segmento: SegmentoPainelId
  endereco: string
  telefone: string
}

const PRIMEIRA_ORDEM = 1
const PRIMEIRA_REPETICAO = 2
const MARCAS_DE_ACENTO = /[̀-ͯ]/g
const FORA_DO_ID = /[^a-z0-9]+/g
const TRACOS_NAS_PONTAS = /^-+|-+$/g

export function paraId(nome: string) {
  return nome
    .normalize("NFD")
    .replace(MARCAS_DE_ACENTO, "")
    .toLowerCase()
    .replace(FORA_DO_ID, "-")
    .replace(TRACOS_NAS_PONTAS, "")
}

export function idUnico(base: string, existentes: { id: string }[]) {
  const usados = new Set(existentes.map((filial) => filial.id))
  if (!usados.has(base)) return base
  let repeticao = PRIMEIRA_REPETICAO
  while (usados.has(`${base}-${repeticao}`)) repeticao += 1
  return `${base}-${repeticao}`
}

export function novaFilial(dados: DadosDaNovaFilial, existentes: Filial[]): Filial {
  const nome = dados.nome.trim()
  const daLoja = existentes.filter((filial) => filial.lojaId === dados.lojaId)
  const ultimaOrdem = Math.max(0, ...daLoja.map((filial) => filial.ordem))
  return {
    id: idUnico(`${dados.lojaId}-${paraId(nome)}`, existentes),
    lojaId: dados.lojaId,
    nome,
    modo: dados.modo,
    segmento: dados.modo === "variacao" ? dados.lojaId : dados.segmento,
    ativa: true,
    ordem: Math.max(PRIMEIRA_ORDEM, ultimaOrdem + 1),
    endereco: dados.endereco,
    telefone: dados.telefone,
    produtosOcultos: [],
  }
}
