import { moduloDoAtalho } from "./atalhos"
import { normalizar } from "./secoes"
import { type GrupoMenu, type ModuloId, menuDo, type SegmentoPainelId } from "./segmentos-painel"

export type ModuloDaPaleta = {
  id: ModuloId
  titulo: string
  href: string
  grupo: GrupoMenu
  atalho: string | undefined
}

export function modulosDaPaleta(
  segmentos: readonly SegmentoPainelId[],
  pode: (id: ModuloId) => boolean,
): ModuloDaPaleta[] {
  return menuDo(segmentos).flatMap(({ grupo, itens }) =>
    itens
      .filter((item) => pode(item.id))
      .map(({ id, titulo, href }) => ({ id, titulo, href, grupo, atalho: moduloDoAtalho(id) })),
  )
}

const PONTO_DE_BUSCA_VAZIA = 1
const PONTO_DE_PREFIXO = 1
const PONTO_DE_TRECHO = 0.6
const PONTO_DE_PALAVRA_CHAVE = 0.3

export function pontuarComando(
  valor: string,
  busca: string,
  palavras: readonly string[] = [],
): number {
  const termo = normalizar(busca)
  if (!termo) return PONTO_DE_BUSCA_VAZIA
  const nome = normalizar(valor)
  if (nome.startsWith(termo)) return PONTO_DE_PREFIXO
  if (nome.includes(termo)) return PONTO_DE_TRECHO
  if (palavras.some((palavra) => normalizar(palavra).includes(termo))) return PONTO_DE_PALAVRA_CHAVE
  return 0
}
