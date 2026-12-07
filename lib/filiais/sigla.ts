const PREPOSICOES = new Set(["da", "de", "do", "das", "dos", "e"])
const LETRAS_DA_SIGLA_UNICA = 3

export function siglaDaFilial(nome: string): string {
  const palavras = nome
    .trim()
    .split(/\s+/)
    .filter((palavra) => palavra && !PREPOSICOES.has(palavra.toLowerCase()))
  if (palavras.length === 0) return ""
  if (palavras.length === 1) return palavras[0].slice(0, LETRAS_DA_SIGLA_UNICA).toUpperCase()
  return palavras
    .map((palavra) => palavra[0])
    .join("")
    .toUpperCase()
}
