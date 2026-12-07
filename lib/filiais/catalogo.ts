import type { CatalogoLoja } from "@/lib/admin/dados/tipos"
import type { Filial } from "./tipos"

const somenteDigitos = (texto: string) => texto.replace(/\D/g, "")

export function catalogoDaFilial(base: CatalogoLoja, filial: Filial): CatalogoLoja {
  const ocultos = new Set(filial.produtosOcultos)
  return {
    ...base,
    loja: {
      ...base.loja,
      ...(filial.modo === "proprio" ? { nome: filial.nome } : {}),
      endereco: filial.endereco,
      telefone: filial.telefone,
      whatsapp: somenteDigitos(filial.telefone),
    },
    produtos: ocultos.size
      ? base.produtos.map((produto) =>
          ocultos.has(produto.id) ? { ...produto, ativo: false } : produto,
        )
      : base.produtos,
  }
}
