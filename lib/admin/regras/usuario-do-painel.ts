const LETRAS_DE_UMA_PALAVRA = 2
const SEM_NOME = "?"

/** As letras do avatar quando o usuário não tem foto. */
export function iniciaisDoNome(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean)
  const primeira = palavras.at(0)
  const ultima = palavras.at(-1)
  if (!primeira || !ultima) return SEM_NOME
  const letras =
    palavras.length === 1
      ? primeira.slice(0, LETRAS_DE_UMA_PALAVRA)
      : `${primeira.charAt(0)}${ultima.charAt(0)}`
  return letras.toLocaleUpperCase("pt-BR")
}
