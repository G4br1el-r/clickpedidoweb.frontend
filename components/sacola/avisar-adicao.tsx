import { toast } from "sonner"
import {
  contarAdicoesSeguidas,
  ID_AVISO_ADICAO,
  tituloDaAdicao,
  type UltimaAdicao,
} from "@/lib/aviso-adicao"
import { useIlhaSacola } from "./ilha-sacola"

const LARGURA_TABLET_PX = 768
const SEPARADOR_DE_OPCOES = " · "

let ultima: UltimaAdicao | null = null

export function avisarAdicao(produto: { id: string; nome: string }, opcoes: string[]) {
  ultima = contarAdicoesSeguidas(ultima, produto.id, Date.now())
  if (useIlhaSacola.getState().colunaVisivel) return
  toast(tituloDaAdicao(produto.nome, ultima.contagem), {
    id: ID_AVISO_ADICAO,
    description: opcoes.length > 0 ? opcoes.join(SEPARADOR_DE_OPCOES) : undefined,
    action: {
      label: "Ver sacola",
      onClick: () =>
        useIlhaSacola.getState().abrir(window.innerWidth >= LARGURA_TABLET_PX ? "topo" : "barra"),
    },
  })
}

export function reiniciarAvisoDeAdicao() {
  ultima = null
}
