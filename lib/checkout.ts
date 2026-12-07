import { cpf } from "cpf-cnpj-validator"
import { z } from "zod"
import { emReais } from "./formato"
import { lojaAtual } from "./loja-atual"
import type { DadosFinalizacao, DadosLembrados } from "./sacola"

export const somenteDigitos = (texto: string) => texto.replace(/\D/g, "")

export const FORMAS_PAGAMENTO = {
  pix: { titulo: "Pix", detalhe: "Aprovação na hora, pelo app do banco", agora: true },
  "cartao-online": {
    titulo: "Cartão online",
    detalhe: "Crédito ou débito, pago agora",
    agora: true,
  },
  dinheiro: { titulo: "Dinheiro", detalhe: "Com troco, se precisar", agora: false },
  maquininha: { titulo: "Cartão na maquininha", detalhe: "Crédito ou débito", agora: false },
  "apos-pesagem": {
    titulo: "Pagar após a pesagem",
    detalhe: "Mandamos o link com o valor exato depois de pesar",
    agora: false,
  },
} as const

export type FormaPagamento = keyof typeof FORMAS_PAGAMENTO

export function formasDePagamento(itens: { pesoGramas?: number }[]): {
  agora: FormaPagamento[]
  depois: FormaPagamento[]
} {
  const pesaDepois =
    itens.some((item) => item.pesoGramas) && lojaAtual().pagamentos.includes("Pagar após a pesagem")
  return {
    agora: ["pix", "cartao-online"],
    depois: ["dinheiro", "maquininha", ...(pesaDepois ? (["apos-pesagem"] as const) : [])],
  }
}

export const LIMITE_OBSERVACAO_PEDIDO = 300

const PREFIXO_RASCUNHO = "checkout-rascunho:"
const PRIMEIRO_PASSO_NA_URL = 1

export function totalEhEstimado(itens: { pesoGramas?: number }[]): boolean {
  return itens.some((item) => Boolean(item.pesoGramas))
}

export function textoDoTotal(estimado: boolean): { rotulo: string; nota: string | null } {
  return estimado
    ? { rotulo: "Total estimado", nota: "O valor final sai na pesagem." }
    : { rotulo: "Total", nota: null }
}

export function avisoDaReceita(tipo: "entrega" | "retirada"): string {
  return tipo === "entrega"
    ? "Tenha a via original em mãos: o entregador recolhe na entrega."
    : "Leve a via original da receita ao balcão."
}

export function rotuloDaRetirada(nomeDaLoja: string): string {
  return `Retirar em ${nomeDaLoja}`
}

export function entregaPendente(tipo: "entrega" | "retirada", taxa: number | null): boolean {
  return tipo === "entrega" && taxa === null
}

export function contarCamposComErro(erros: object): number {
  return Object.keys(erros).length
}

const CAMPOS_DO_RASCUNHO = [
  "nome",
  "whatsapp",
  "tipo",
  "cep",
  "rua",
  "numero",
  "complemento",
  "bairro",
  "cidade",
  "uf",
  "referencia",
  "pagamento",
  "observacao",
] as const

export type Rascunho = Partial<Record<(typeof CAMPOS_DO_RASCUNHO)[number], string>>

function soOsCamposDoRascunho(bruto: Record<string, unknown>): Rascunho {
  const rascunho: Rascunho = {}
  for (const campo of CAMPOS_DO_RASCUNHO) {
    const valor = bruto[campo]
    if (typeof valor === "string") rascunho[campo] = valor
  }
  return rascunho
}

export function salvarRascunho(lojaId: string, dados: Record<string, unknown>) {
  try {
    sessionStorage.setItem(
      `${PREFIXO_RASCUNHO}${lojaId}`,
      JSON.stringify(soOsCamposDoRascunho(dados)),
    )
  } catch {
    return
  }
}

export function lerRascunho(lojaId: string): Rascunho | null {
  try {
    const bruto = sessionStorage.getItem(`${PREFIXO_RASCUNHO}${lojaId}`)
    if (!bruto) return null
    const lido: unknown = JSON.parse(bruto)
    if (!lido || typeof lido !== "object") return null
    return soOsCamposDoRascunho(lido as Record<string, unknown>)
  } catch {
    return null
  }
}

export function gravarObservacaoNoRascunho(lojaId: string, observacao: string) {
  salvarRascunho(lojaId, { ...lerRascunho(lojaId), observacao })
}

export function aplicarRascunho(base: DadosCheckout, rascunho: Rascunho | null): DadosCheckout {
  if (!rascunho) return base
  const { tipo, pagamento, ...textos } = rascunho
  return {
    ...base,
    ...textos,
    ...(tipo === "entrega" || tipo === "retirada" ? { tipo } : {}),
    ...(pagamento && pagamento in FORMAS_PAGAMENTO
      ? { pagamento: pagamento as FormaPagamento }
      : {}),
  }
}

export function limparRascunho(lojaId: string) {
  try {
    sessionStorage.removeItem(`${PREFIXO_RASCUNHO}${lojaId}`)
  } catch {
    return
  }
}

export function passoDoParametro(valor: string | null, alcancado: number): number {
  const numero = Number(valor)
  if (!Number.isInteger(numero) || numero < PRIMEIRO_PASSO_NA_URL) return 0
  return Math.min(numero - PRIMEIRO_PASSO_NA_URL, alcancado)
}

export function parametroDoPasso(indice: number): string {
  return String(indice + PRIMEIRO_PASSO_NA_URL)
}

export const esquemaCheckout = z
  .object({
    nome: z.string(),
    whatsapp: z.string(),
    tipo: z.enum(["entrega", "retirada"]),
    cep: z.string(),
    rua: z.string(),
    numero: z.string(),
    complemento: z.string(),
    bairro: z.string(),
    cidade: z.string(),
    uf: z.string(),
    referencia: z.string(),
    pagamento: z.enum(["pix", "cartao-online", "dinheiro", "maquininha", "apos-pesagem"]),
    cpf: z.string(),
    troco: z.number().nullable(),
    observacao: z.string(),
    agendamento: z.string(),
    total: z.number(),
  })
  .superRefine((dados, contexto) => {
    const erro = (campo: string, message: string) =>
      contexto.addIssue({ code: "custom", path: [campo], message })

    if (dados.nome.trim().length < 2) erro("nome", "Diga como podemos te chamar")
    if (somenteDigitos(dados.whatsapp).length !== 11) erro("whatsapp", "Confira o número com DDD")

    if (lojaAtual().segmento === "salao" && !dados.agendamento) {
      erro("agendamento", "Escolha o dia e o horário")
    }

    if (dados.tipo === "entrega") {
      if (somenteDigitos(dados.cep).length !== 8) erro("cep", "Digite os 8 números do CEP")
      if (!dados.rua.trim()) erro("rua", "Informe a rua")
      if (!dados.numero.trim()) erro("numero", "Informe o número")
      if (!lojaAtual().entrega.bairros.some(({ nome }) => nome === dados.bairro))
        erro("bairro", "Escolha um bairro da lista")
    }

    if (dados.pagamento === "pix" && !cpf.isValid(dados.cpf)) erro("cpf", "Confira o CPF")
    if (dados.pagamento === "dinheiro" && dados.troco !== null && dados.troco < dados.total)
      erro("troco", `O troco precisa ser para ${emReais(dados.total)} ou mais`)
    if (dados.observacao.length > LIMITE_OBSERVACAO_PEDIDO)
      erro("observacao", "A observação ficou longa demais")
  })

export type DadosCheckout = z.infer<typeof esquemaCheckout>

export const CAMPOS_DO_PASSO: Record<string, (keyof DadosCheckout)[]> = {
  dados: ["nome", "whatsapp"],
  entrega: ["cep", "rua", "numero", "bairro", "agendamento"],
  pagamento: ["cpf", "troco"],
  revisao: ["observacao"],
}

export function primeiroPassoComErro(dados: DadosCheckout): string | null {
  const resultado = esquemaCheckout.safeParse(dados)
  if (resultado.success) return null
  const campos = new Set(resultado.error.issues.map((erro) => String(erro.path[0])))
  const passo = Object.entries(CAMPOS_DO_PASSO).find(([, doPasso]) =>
    doPasso.some((campo) => campos.has(campo)),
  )
  return passo ? passo[0] : null
}

export function contarErrosDoPasso(dados: DadosCheckout, passo: string): number {
  const resultado = esquemaCheckout.safeParse(dados)
  if (resultado.success) return 0
  const doPasso = new Set<string>(CAMPOS_DO_PASSO[passo] ?? [])
  const campos = new Set(
    resultado.error.issues
      .map((erro) => String(erro.path[0]))
      .filter((campo) => doPasso.has(campo)),
  )
  return campos.size
}

export type EnderecoCep = {
  rua: string
  bairro: string
  cidade: string
  uf: string
}

export async function buscarCep(cep: string, sinal?: AbortSignal): Promise<EnderecoCep | null> {
  const resposta = await fetch(`https://viacep.com.br/ws/${somenteDigitos(cep)}/json/`, {
    signal: sinal,
  })
  if (!resposta.ok) return null
  const dados = (await resposta.json()) as {
    erro?: boolean
    logradouro?: string
    bairro?: string
    localidade?: string
    uf?: string
  }
  if (dados.erro) return null
  return {
    rua: dados.logradouro ?? "",
    bairro: dados.bairro ?? "",
    cidade: dados.localidade ?? "",
    uf: dados.uf ?? "",
  }
}

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()

export function acharBairro(nome: string) {
  const alvo = normalizar(nome)
  return lojaAtual().entrega.bairros.find((bairro) => normalizar(bairro.nome) === alvo)
}

export function taxaDoBairro(nome: string): number | null {
  return lojaAtual().entrega.bairros.find((bairro) => bairro.nome === nome)?.taxa ?? null
}

export function sugestoesDeTroco(total: number): number[] {
  const notas = [20, 50, 100, 150, 200]
  return notas.filter((nota) => nota > total).slice(0, 3)
}

export function valoresIniciais(lembrados: DadosLembrados | null): DadosCheckout {
  return {
    nome: "",
    whatsapp: "",
    tipo: "entrega",
    cep: "",
    rua: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
    referencia: "",
    pagamento: "pix",
    ...lembrados,
    ...(lojaAtual().aceitaEntrega === false ? { tipo: "retirada" as const } : {}),
    agendamento: "",
    cpf: "",
    troco: null,
    observacao: "",
    total: 0,
  }
}

export function montarEndereco(dados: DadosCheckout) {
  const complemento = dados.complemento.trim() ? `, ${dados.complemento.trim()}` : ""
  const cidade = dados.cidade.trim() ? ` · ${dados.cidade.trim()}/${dados.uf.toUpperCase()}` : ""
  const referencia = dados.referencia.trim() ? ` (${dados.referencia.trim()})` : ""
  return `${dados.rua.trim()}, ${dados.numero.trim()}${complemento} · ${dados.bairro}${cidade}${referencia}`
}

export function taxaDaEntrega(tipo: DadosCheckout["tipo"], bairro: string): number | null {
  return tipo === "retirada" ? 0 : taxaDoBairro(bairro)
}

export function dadosDoPedido(dados: DadosCheckout, taxa: number | null): DadosFinalizacao {
  return {
    taxaEntrega: taxa ?? 0,
    cliente: { nome: dados.nome.trim(), whatsapp: dados.whatsapp },
    tipo: dados.tipo,
    endereco: dados.tipo === "entrega" ? montarEndereco(dados) : lojaAtual().endereco,
    pagamento: dados.pagamento,
    troco: dados.pagamento === "dinheiro" ? dados.troco : null,
    observacao: dados.observacao.trim(),
  }
}

export function dadosParaLembrar(dados: DadosCheckout): DadosLembrados {
  return {
    nome: dados.nome.trim(),
    whatsapp: dados.whatsapp,
    tipo: dados.tipo,
    cep: dados.cep,
    rua: dados.rua,
    numero: dados.numero,
    complemento: dados.complemento,
    bairro: dados.bairro,
    cidade: dados.cidade,
    uf: dados.uf,
    referencia: dados.referencia,
    pagamento: dados.pagamento,
  }
}
