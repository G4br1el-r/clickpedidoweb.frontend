import type { Filial } from "./tipos"

export const MENSAGEM_ULTIMA_ATIVA = "A loja precisa ter ao menos uma filial ativa."

const UMA_FILIAL = 1

export function motivoDeNaoDesativar(filiais: readonly Filial[], id: Filial["id"]): string | null {
  const alvo = filiais.find((filial) => filial.id === id)
  if (!alvo?.ativa) return null
  const ativasDaLoja = filiais.filter((filial) => filial.lojaId === alvo.lojaId && filial.ativa)
  return ativasDaLoja.length <= UMA_FILIAL ? MENSAGEM_ULTIMA_ATIVA : null
}
