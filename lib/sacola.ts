import type { StaticImageData } from "next/image"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { rotuloDoPeso } from "./acougue"
import type { DadosCheckout, FormaPagamento } from "./checkout"
import type { ModoVenda } from "./farmacia"
import { emReais } from "./formato"
import { filialDaVitrine } from "./loja-atual"

export type ItemSacola = {
  chave: string
  produtoId: string
  nome: string
  imagem: StaticImageData
  precoUnitario: number
  quantidade: number
  resumo: string[]
  observacao?: string
  duracaoMin?: number
  pesoGramas?: number
  venda?: ModoVenda
}

export type Pedido = {
  numero: number
  itens: ItemSacola[]
  subtotal: number
  taxaEntrega: number
  total: number
  criadoEm?: number
  cliente?: { nome: string; whatsapp: string }
  tipo?: "entrega" | "retirada"
  endereco?: string
  pagamento?: FormaPagamento
  troco?: number | null
  observacao?: string
  receita?: { arquivo: string; retida: boolean }
  agendamento?: { inicio: string; duracaoMin: number }
  filialId?: string
  filialNome?: string
}

export type DadosFinalizacao = Required<
  Pick<
    Pedido,
    "taxaEntrega" | "cliente" | "tipo" | "endereco" | "pagamento" | "troco" | "observacao"
  >
>

export type DadosLembrados = Omit<
  DadosCheckout,
  "cpf" | "troco" | "observacao" | "total" | "agendamento"
>

type NovoItem = Omit<ItemSacola, "chave">

const LIMITE_HISTORICO = 10
export const LIMITE_POR_ITEM = 20

export function atingiuLimiteDoItem(quantidade: number): boolean {
  return quantidade >= LIMITE_POR_ITEM
}

function numeroLivre(sugerido: number, usados: Set<number>): number {
  let numero = sugerido
  while (usados.has(numero)) numero = numero === 9999 ? 1000 : numero + 1
  return numero
}

type EstadoSacola = {
  itens: ItemSacola[]
  ultimoPedido: Pedido | null
  pedidos: Pedido[]
  dadosLembrados: DadosLembrados | null
  hidratada: boolean
  adicionar: (item: NovoItem) => void
  alterarQuantidade: (chave: string, quantidade: number) => void
  remover: (chave: string) => void
  restaurar: (item: ItemSacola, posicao: number) => void
  restaurarItens: (anteriores: ItemSacola[]) => void
  esvaziar: () => void
  finalizar: (
    dados: DadosFinalizacao & Pick<Pedido, "receita" | "agendamento">,
    lembrar: DadosLembrados,
  ) => Pedido
  repetirPedido: (numero: number) => number
  verPedido: (numero: number) => void
}

function criarChave(item: NovoItem): string {
  return [item.produtoId, ...item.resumo, item.observacao ?? ""].join("|")
}

export function totalDoItem(item: ItemSacola): number {
  return item.precoUnitario * item.quantidade
}

export function calcularSubtotal(itens: ItemSacola[]): number {
  return itens.reduce((soma, item) => soma + totalDoItem(item), 0)
}

export function faltaParaMinimo(subtotal: number, pedidoMinimo: number): number {
  return Math.max(0, pedidoMinimo - subtotal)
}

export function descricaoDaQuantidade(item: ItemSacola): string | null {
  if (item.pesoGramas) return rotuloDoPeso(item.pesoGramas * item.quantidade)
  if (item.quantidade > 1) return `${item.quantidade} × ${emReais(item.precoUnitario)}`
  return null
}

export function rotuloDoBotaoDaSacola(falta: number): string {
  return falta > 0 ? `Adicionar mais ${emReais(falta)}` : "Continuar"
}

export function contarItens(itens: ItemSacola[]): number {
  return itens.reduce((soma, item) => soma + item.quantidade, 0)
}

export function chavesRealcadas(
  anteriores: Pick<ItemSacola, "chave" | "quantidade">[],
  atuais: Pick<ItemSacola, "chave" | "quantidade">[],
): string[] {
  const antes = new Map(anteriores.map(({ chave, quantidade }) => [chave, quantidade]))
  return atuais
    .filter(({ chave, quantidade }) => quantidade > (antes.get(chave) ?? 0))
    .map(({ chave }) => chave)
}

export type ItemRemovido = { id: string; item: ItemSacola; posicao: number }

export type LinhaDaLista =
  | { tipo: "item"; item: ItemSacola }
  | { tipo: "removido"; removido: ItemRemovido }

export function intercalarRemovidos(
  itens: ItemSacola[],
  removidos: ItemRemovido[],
): LinhaDaLista[] {
  const linhas: LinhaDaLista[] = itens.map((item) => ({ tipo: "item", item }))
  for (const removido of [...removidos].sort((a, b) => a.posicao - b.posicao)) {
    linhas.splice(Math.min(removido.posicao, linhas.length), 0, { tipo: "removido", removido })
  }
  return linhas
}

export const useSacola = create<EstadoSacola>()(
  persist(
    (set, get) => ({
      itens: [],
      ultimoPedido: null,
      pedidos: [],
      dadosLembrados: null,
      hidratada: false,
      adicionar: (novo) => {
        const chave = criarChave(novo)
        set(({ itens }) => {
          const existente = itens.find((item) => item.chave === chave)
          if (existente) {
            return {
              itens: itens.map((item) =>
                item.chave === chave
                  ? {
                      ...item,
                      quantidade: Math.min(LIMITE_POR_ITEM, item.quantidade + novo.quantidade),
                    }
                  : item,
              ),
            }
          }
          return {
            itens: [
              ...itens,
              { ...novo, chave, quantidade: Math.min(LIMITE_POR_ITEM, novo.quantidade) },
            ],
          }
        })
      },
      alterarQuantidade: (chave, quantidade) => {
        if (quantidade < 1) return
        set(({ itens }) => ({
          itens: itens.map((item) =>
            item.chave === chave
              ? { ...item, quantidade: Math.min(LIMITE_POR_ITEM, quantidade) }
              : item,
          ),
        }))
      },
      remover: (chave) => {
        set(({ itens }) => ({ itens: itens.filter((item) => item.chave !== chave) }))
      },
      restaurar: (item, posicao) => {
        set(({ itens }) => {
          const copia = [...itens]
          copia.splice(posicao, 0, item)
          return { itens: copia }
        })
      },
      restaurarItens: (anteriores) => {
        set(({ itens }) => {
          const atuais = new Map(itens.map((item) => [item.chave, item]))
          const devolvidos = anteriores.map((item) => {
            const atual = atuais.get(item.chave)
            atuais.delete(item.chave)
            return atual ? { ...item, quantidade: item.quantidade + atual.quantidade } : item
          })
          return { itens: [...devolvidos, ...atuais.values()] }
        })
      },
      esvaziar: () => set({ itens: [] }),
      finalizar: (dados, lembrar) => {
        const { itens, pedidos, ultimoPedido } = get()
        const subtotal = calcularSubtotal(itens)
        const usados = new Set(
          [...pedidos, ...(ultimoPedido ? [ultimoPedido] : [])].map(({ numero }) => numero),
        )
        const filial = filialDaVitrine()
        const pedido: Pedido = {
          ...dados,
          ...(filial ? { filialId: filial.id, filialNome: filial.nome } : {}),
          numero: numeroLivre(1000 + (Date.now() % 9000), usados),
          itens,
          subtotal,
          total: subtotal + dados.taxaEntrega,
          criadoEm: Date.now(),
        }
        set(({ pedidos }) => ({
          itens: [],
          ultimoPedido: pedido,
          pedidos: [pedido, ...pedidos].slice(0, LIMITE_HISTORICO),
          dadosLembrados: lembrar,
        }))
        return pedido
      },
      repetirPedido: (numero) => {
        const { pedidos, ultimoPedido, adicionar } = get()
        const pedido = [...pedidos, ...(ultimoPedido ? [ultimoPedido] : [])].find(
          (candidato) => candidato.numero === numero,
        )
        if (!pedido) return 0
        if (pedido.filialId && pedido.filialId !== filialDaVitrine()?.id) return 0
        for (const { chave: _chave, ...resto } of pedido.itens) adicionar(resto)
        return pedido.itens.length
      },
      verPedido: (numero) => {
        const pedido = get().pedidos.find((item) => item.numero === numero)
        if (pedido) set({ ultimoPedido: pedido })
      },
    }),
    {
      name: "clickpedido-sacola",
      skipHydration: true,
      partialize: ({ itens, ultimoPedido, pedidos, dadosLembrados }) => ({
        itens,
        ultimoPedido,
        pedidos,
        dadosLembrados,
      }),
      onRehydrateStorage: () => () => {
        useSacola.setState({ hidratada: true })
      },
    },
  ),
)

const soDigitos = (texto: string) => texto.replace(/\D/g, "")

export function pedidosDoCelular(celular: string): Pedido[] {
  const alvo = soDigitos(celular)
  const { pedidos, ultimoPedido } = useSacola.getState()
  const todos =
    ultimoPedido && !pedidos.some((pedido) => pedido.numero === ultimoPedido.numero)
      ? [ultimoPedido, ...pedidos]
      : pedidos
  return todos.filter((pedido) => soDigitos(pedido.cliente?.whatsapp ?? "") === alvo)
}
