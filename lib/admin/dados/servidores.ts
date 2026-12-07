import { chaveDaBase, ehMatriz, posicaoDaFilial } from "@/lib/filiais/chave"
import { filiaisDaLojaAtual } from "@/lib/filiais/registro"
import type { Filial } from "@/lib/filiais/tipos"
import { variacaoDaPosicao } from "@/lib/filiais/variacao"
import type { SegmentoPainelId } from "../segmentos-painel"
import { carregarCatalogo, carregarCatalogoDaFilial } from "./catalogos"
import { criarServidor, type Servidor } from "./servidor"

const ESPERA = process.env.NODE_ENV === "test" ? 0 : 250
const servidores = new Map<string, Servidor>()

export function servidorDa(filial: Filial): Servidor {
  const existente = servidores.get(filial.id)
  if (existente) return existente

  const daLoja = filiaisDaLojaAtual(filial.lojaId)
  const servidor = criarServidor({
    segmento: filial.segmento,
    chave: chaveDaBase(filial, daLoja),
    variacao: variacaoDaPosicao(posicaoDaFilial(filial, daLoja)),
    carregarCatalogo: () =>
      ehMatriz(filial, daLoja) && filial.modo === "variacao"
        ? carregarCatalogo(filial.segmento)
        : carregarCatalogoDaFilial(filial),
    espera: ESPERA,
  })
  servidores.set(filial.id, servidor)
  return servidor
}

export function servidorDo(segmento: SegmentoPainelId): Servidor {
  const [matriz] = filiaisDaLojaAtual(segmento)
  if (matriz) return servidorDa(matriz)

  const existente = servidores.get(segmento)
  if (existente) return existente
  const servidor = criarServidor({
    segmento,
    carregarCatalogo: () => carregarCatalogo(segmento),
    espera: ESPERA,
  })
  servidores.set(segmento, servidor)
  return servidor
}

export function reiniciarServidores() {
  servidores.clear()
}
