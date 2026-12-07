"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"
import { useAlternarProduto, useExcluirProduto } from "@/lib/admin/dados/consultas-cardapio"
import type { Produto } from "@/lib/admin/dados/tipos"
import {
  type AcaoDoLote,
  alternarMarca,
  campoDaAcao,
  estadoDaMarcaGeral,
  marcarVarios,
  textoDoResultado,
} from "@/lib/admin/regras/lote-cardapio"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import {
  linhaBloqueadaPeloLote,
  linhasDoLote,
  selecionadosDoLote,
} from "@/lib/filiais/selecao-de-uma-filial"

/**
 * Seleção e ações em lote do cardápio. As regras (quem muda, textos) ficam em `lote-cardapio`;
 * aqui só se liga a seleção às mutações que já existem: uma por produto, em sequência.
 * Se alguma falhar, as outras seguem, o aviso conta quantas e as que falharam continuam
 * marcadas para tentar de novo.
 */
export function useLoteCardapio(visiveis: Produto[]) {
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set())
  const [aplicando, setAplicando] = useState<AcaoDoLote | null>(null)
  const selecionados = useMemo(() => selecionadosDoLote(visiveis, marcados), [visiveis, marcados])
  const marcaveis = useMemo(() => linhasDoLote(visiveis, marcados), [visiveis, marcados])
  const chavesMarcaveis = useMemo(() => marcaveis.map(chaveDaLinha), [marcaveis])
  const alternar = useAlternarProduto(selecionados[0]?.filialId)
  const excluir = useExcluirProduto(selecionados[0]?.filialId)

  const marcar = useCallback(
    (produto: Produto) => setMarcados((atual) => alternarMarca(atual, chaveDaLinha(produto))),
    [],
  )
  const marcarTodos = useCallback(
    (marcarOuNao: boolean) =>
      setMarcados((atual) => marcarVarios(atual, chavesMarcaveis, marcarOuNao)),
    [chavesMarcaveis],
  )
  const limpar = useCallback(() => setMarcados(new Set()), [])
  const bloqueado = useCallback(
    (produto: Produto) => linhaBloqueadaPeloLote(visiveis, marcados, produto),
    [visiveis, marcados],
  )

  const aplicar = useCallback(
    async (acao: AcaoDoLote, lote: Produto[]) => {
      const campo = campoDaAcao(acao)
      setAplicando(acao)
      const falhou = new Set<string>()
      for (const produto of lote) {
        try {
          if (campo) await alternar.mutateAsync({ id: produto.id, campo })
          else await excluir.mutateAsync(produto.id)
        } catch {
          falhou.add(chaveDaLinha(produto))
        }
      }
      const { sucesso, erro } = textoDoResultado(acao, lote.length - falhou.size, falhou.size)
      if (sucesso) toast.success(sucesso)
      if (erro) toast.error(erro)
      setMarcados(falhou)
      setAplicando(null)
    },
    [alternar, excluir],
  )

  return {
    marcados,
    selecionados,
    estadoGeral: estadoDaMarcaGeral(marcados, chavesMarcaveis),
    marcar,
    marcarTodos,
    limpar,
    bloqueado,
    aplicando,
    aplicar,
  }
}
