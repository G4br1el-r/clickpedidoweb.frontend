export type ValoresDosFiltros = Readonly<Record<string, readonly string[]>>

export type OpcaoDeFiltro = { valor: string; rotulo: string }

export type OpcaoComQuantidade = OpcaoDeFiltro & { quantidade?: number; detalhe?: string }

export type CampoDeFiltro = {
  id: string
  titulo: string
  opcoes: readonly OpcaoComQuantidade[]
}

export type CampoComRotulos = {
  id: string
  titulo: string
  opcoes: readonly OpcaoDeFiltro[]
}

export type VisaoDeFiltros = { id: string; nome: string; valores: ValoresDosFiltros }

export type ChipDeFiltro = { campo: string; valor: string; texto: string }

export function quantosFiltrosAtivos(valores: ValoresDosFiltros): number {
  return Object.values(valores).reduce((soma, lista) => soma + lista.length, 0)
}

export function chipsDosFiltros(
  campos: readonly CampoComRotulos[],
  valores: ValoresDosFiltros,
): ChipDeFiltro[] {
  return campos.flatMap((campo) =>
    (valores[campo.id] ?? []).map((valor) => ({
      campo: campo.id,
      valor,
      texto: `${campo.titulo}: ${campo.opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? valor}`,
    })),
  )
}

export function semValor(
  valores: ValoresDosFiltros,
  campo: string,
  valor: string,
): ValoresDosFiltros {
  return { ...valores, [campo]: (valores[campo] ?? []).filter((outro) => outro !== valor) }
}

export function alternarValor(
  valores: ValoresDosFiltros,
  campo: string,
  valor: string,
): ValoresDosFiltros {
  const atuais = valores[campo] ?? []
  return atuais.includes(valor)
    ? semValor(valores, campo, valor)
    : { ...valores, [campo]: [...atuais, valor] }
}

export function semFiltros(campos: readonly { id: string }[]): ValoresDosFiltros {
  return Object.fromEntries(campos.map((campo) => [campo.id, []]))
}

function preenchidos(valores: ValoresDosFiltros) {
  return new Map(
    Object.entries(valores)
      .filter(([, lista]) => lista.length > 0)
      .map(([campo, lista]) => [campo, new Set(lista)]),
  )
}

function mesmosValores(a: ValoresDosFiltros, b: ValoresDosFiltros) {
  const deA = preenchidos(a)
  const deB = preenchidos(b)
  if (deA.size !== deB.size) return false
  return [...deA].every(([campo, lista]) => {
    const outra = deB.get(campo)
    return outra !== undefined && outra.size === lista.size && [...lista].every((v) => outra.has(v))
  })
}

export function visaoQueCombina(
  visoes: readonly VisaoDeFiltros[],
  valores: ValoresDosFiltros,
): string | null {
  if (quantosFiltrosAtivos(valores) === 0) return null
  return visoes.find((visao) => mesmosValores(visao.valores, valores))?.id ?? null
}
