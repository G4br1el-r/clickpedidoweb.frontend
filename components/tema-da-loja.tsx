"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { LOJAS, NOMES_DAS_LOJAS, useLoja, useLojaAtual } from "@/lib/loja-atual"

/** Troca o nome de outra loja pelo da escolhida no título da aba. */
function ajustarTitulo(nome: string) {
  for (const outro of NOMES_DAS_LOJAS) {
    if (outro !== nome && document.title.includes(outro)) {
      document.title = document.title.replace(outro, nome)
    }
  }
}

/**
 * Mantém a raiz com a loja escolhida (as cores vêm de `cssDasLojas`) e o título da aba com o
 * nome dela. Antes de ler a loja salva não mexe em nada: quem pinta primeiro é o SCRIPT_LOJA.
 * No painel (/admin), as cores são as do painel.
 */
export function TemaDaLoja() {
  const { id, nome } = useLoja()
  const hidratada = useLojaAtual((estado) => estado.hidratada)
  const caminho = usePathname()

  useEffect(() => {
    if (!hidratada) return
    const raiz = document.documentElement
    const noPainel = caminho.startsWith("/admin")
    if (noPainel || id === LOJAS[0].loja.id) delete raiz.dataset.loja
    else raiz.dataset.loja = id
    if (noPainel) return

    ajustarTitulo(nome)
    // O Next escreve o título da página quando ela chega (e a cada navegação): reaplica.
    const observador = new MutationObserver(() => ajustarTitulo(nome))
    observador.observe(document.head, { subtree: true, childList: true, characterData: true })
    return () => observador.disconnect()
  }, [id, nome, hidratada, caminho])

  return null
}
