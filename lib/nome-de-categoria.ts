const PALAVRAS_MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "com", "em"])
const TAMANHO_MINIMO_PARA_CONVERTER = 3

function ehTodoMaiusculo(nome: string): boolean {
  return nome === nome.toLocaleUpperCase("pt-BR") && nome !== nome.toLocaleLowerCase("pt-BR")
}

export function nomeDeCategoria(nome: string): string {
  if (nome.length < TAMANHO_MINIMO_PARA_CONVERTER || !ehTodoMaiusculo(nome)) return nome
  return nome
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((palavra, posicao) =>
      posicao > 0 && PALAVRAS_MINUSCULAS.has(palavra)
        ? palavra
        : palavra.charAt(0).toLocaleUpperCase("pt-BR") + palavra.slice(1),
    )
    .join(" ")
}
