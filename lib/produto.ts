import { precoDoPeso, rotuloDoPeso } from "./acougue"
import { comoVender } from "./farmacia"
import type { ItemSacola } from "./sacola"
import type { GrupoOpcao, ItemOpcao, Produto } from "./tipos"

export type Escolhido = { grupo: GrupoOpcao; item: ItemOpcao }

export type Selecoes = Record<string, string | string[]>

const idsDo = (selecoes: Selecoes, grupo: GrupoOpcao) => {
  const escolha = selecoes[grupo.id]
  return Array.isArray(escolha) ? escolha : escolha ? [escolha] : []
}

export function escolhidosDe(grupos: GrupoOpcao[], selecoes: Selecoes): Escolhido[] {
  return grupos.flatMap((grupo) =>
    idsDo(selecoes, grupo).flatMap((id) => {
      const item = grupo.itens.find((opcao) => opcao.id === id)
      return item ? [{ grupo, item }] : []
    }),
  )
}

export function gruposFaltantes(grupos: GrupoOpcao[], selecoes: Selecoes) {
  return grupos.filter((grupo) => grupo.obrigatorio && idsDo(selecoes, grupo).length === 0)
}

export function avisoDeFaltantes(faltantes: GrupoOpcao[]) {
  return faltantes.length === 1
    ? `${faltantes[0].titulo} para continuar`
    : `Faltam ${faltantes.length} escolhas: ${faltantes.map((grupo) => grupo.nome).join(", ")}`
}

export function precoComExtras(produto: Produto, escolhidos: Escolhido[]) {
  const vistos = new Map<string, number>()
  return escolhidos.reduce((soma, { grupo, item }) => {
    const posicao = vistos.get(grupo.id) ?? 0
    vistos.set(grupo.id, posicao + 1)
    return posicao < (grupo.gratisAte ?? 0) ? soma : soma + item.extra
  }, produto.preco)
}

export function montarItemSacola(
  produto: Produto,
  escolhidos: Escolhido[],
  quantidade: number,
  observacao: string,
  pesoGramas?: number,
): Omit<ItemSacola, "chave"> {
  const porPeso = produto.unidade === "kg" && pesoGramas !== undefined
  return {
    produtoId: produto.id,
    nome: produto.nome,
    imagem: produto.imagem,
    precoUnitario: porPeso
      ? precoDoPeso(precoComExtras(produto, escolhidos), pesoGramas)
      : precoComExtras(produto, escolhidos),
    quantidade,
    resumo: [
      ...(porPeso ? [rotuloDoPeso(pesoGramas)] : []),
      ...escolhidos.map(({ grupo, item }) =>
        grupo.tipo === "borda" ? `Borda ${item.nome.toLowerCase()}` : item.nome,
      ),
    ],
    ...(porPeso ? { pesoGramas } : {}),
    ...(produto.duracaoMin ? { duracaoMin: produto.duracaoMin } : {}),
    observacao: observacao.trim() || undefined,
    ...(produto.medicamento ? { venda: comoVender(produto.medicamento) } : {}),
  }
}

export function textoDeBusca(produto: Produto): string {
  const partes = [produto.nome, produto.descricao]
  if (produto.medicamento)
    partes.push(produto.medicamento.principioAtivo, produto.medicamento.laboratorio)
  return partes
    .join(" ")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

export type AcaoDoPasso =
  | { tipo: "avancar"; rotulo: "Avançar"; para: number }
  | { tipo: "adicionar"; rotulo: "Adicionar" }
  | { tipo: "falta"; rotulo: "Avançar" | "Adicionar"; grupo: GrupoOpcao }

export function acaoDoPasso(grupos: GrupoOpcao[], selecoes: Selecoes, passo: number): AcaoDoPasso {
  const ultimo = passo >= grupos.length - 1
  if (!ultimo) {
    const atual = grupos[passo]
    if (atual.obrigatorio && idsDo(selecoes, atual).length === 0)
      return { tipo: "falta", rotulo: "Avançar", grupo: atual }
    return { tipo: "avancar", rotulo: "Avançar", para: passo + 1 }
  }
  const [faltante] = gruposFaltantes(grupos, selecoes)
  if (faltante) return { tipo: "falta", rotulo: "Adicionar", grupo: faltante }
  return { tipo: "adicionar", rotulo: "Adicionar" }
}

type EntradaDaFoto = {
  grupos: GrupoOpcao[]
  selecoes: Selecoes
  passo: number
  telaBaixa: boolean
  foco: boolean
}

export function fotoRecolhida({
  grupos,
  selecoes,
  passo,
  telaBaixa,
  foco,
}: EntradaDaFoto): boolean {
  if (grupos.length === 0) return false
  return telaBaixa || foco || passo > 0 || escolhidosDe(grupos, selecoes).length > 0
}
