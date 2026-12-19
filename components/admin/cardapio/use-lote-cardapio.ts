"use client"

import { useCallback, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  useAlternarProduto,
  useDefinirPreco,
  useExcluirProduto,
  useSalvarProduto,
} from "@/lib/admin/dados/consultas-cardapio"
import type { Produto } from "@/lib/admin/dados/tipos"
import {
  type AcaoDoLote,
  type AjusteDePreco,
  alternarMarca,
  campoDaAcao,
  estadoDaMarcaGeral,
  marcarVarios,
  precoAjustado,
  produtoEmOferta,
  produtoNaCategoria,
  produtoSemOferta,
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
export function useLoteCardapio(visiveis: Produto[], todos: readonly Produto[] = visiveis) {
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set())
  const [aplicando, setAplicando] = useState<AcaoDoLote | null>(null)
  const selecionados = useMemo(() => selecionadosDoLote(visiveis, marcados), [visiveis, marcados])
  const marcaveis = useMemo(() => linhasDoLote(visiveis, marcados), [visiveis, marcados])
  const chavesMarcaveis = useMemo(() => marcaveis.map(chaveDaLinha), [marcaveis])
  const alternar = useAlternarProduto(selecionados[0]?.filialId)
  const excluir = useExcluirProduto(selecionados[0]?.filialId)
  const salvar = useSalvarProduto(selecionados[0]?.filialId)
  const definirPreco = useDefinirPreco(selecionados[0]?.filialId)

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

  const executar = useCallback(
    async (acao: AcaoDoLote, lote: Produto[], fazer: (produto: Produto) => Promise<unknown>) => {
      setAplicando(acao)
      const falhou = new Set<string>()
      for (const produto of lote) {
        try {
          await fazer(produto)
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
    [],
  )

  const aplicar = useCallback(
    (acao: AcaoDoLote, lote: Produto[]) => {
      const campo = campoDaAcao(acao)
      if (campo) {
        return executar(acao, lote, (produto) => alternar.mutateAsync({ id: produto.id, campo }))
      }
      if (typeof acao === "object") {
        const movidos: Produto[] = [...todos]
        return executar(acao, lote, async (produto) => {
          const movido = produtoNaCategoria(produto, acao.mover, movidos)
          await salvar.mutateAsync(movido)
          movidos.push(movido)
        })
      }
      if (acao === "tirar-oferta") {
        return executar(acao, lote, (produto) => salvar.mutateAsync(produtoSemOferta(produto)))
      }
      if (acao === "excluir") {
        return executar(acao, lote, (produto) => excluir.mutateAsync(produto.id))
      }
    },
    [executar, alternar, salvar, excluir, todos],
  )

  const ajustarPreco = useCallback(
    (lote: Produto[], ajuste: AjusteDePreco) =>
      executar("preco", lote, async (produto) => {
        const preco = precoAjustado(produto.preco, ajuste)
        if (preco === null) throw new Error("Preço inválido")
        await definirPreco.mutateAsync({ id: produto.id, preco })
      }),
    [executar, definirPreco],
  )

  const ofertar = useCallback(
    (lote: Produto[], percentual: number) =>
      executar("oferta", lote, (produto) =>
        salvar.mutateAsync(produtoEmOferta(produto, percentual)),
      ),
    [executar, salvar],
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
    ajustarPreco,
    ofertar,
  }
}
