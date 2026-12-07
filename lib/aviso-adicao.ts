export const ID_AVISO_DESFAZER = "sacola-desfazer"
export const ID_AVISO_ADICAO = "adicionado-na-sacola"
export const JANELA_DE_ADICOES_MS = 4000
const PRIMEIRA_ADICAO = 1

export type UltimaAdicao = { produtoId: string; contagem: number; em: number }

export function contarAdicoesSeguidas(
  anterior: UltimaAdicao | null,
  produtoId: string,
  agora: number,
): UltimaAdicao {
  const seguida =
    anterior !== null &&
    anterior.produtoId === produtoId &&
    agora - anterior.em <= JANELA_DE_ADICOES_MS
  return {
    produtoId,
    contagem: seguida ? anterior.contagem + 1 : PRIMEIRA_ADICAO,
    em: agora,
  }
}

export function tituloDaAdicao(nome: string, contagem: number): string {
  return contagem > PRIMEIRA_ADICAO ? `${nome} adicionado · ${contagem}×` : `${nome} adicionado`
}
