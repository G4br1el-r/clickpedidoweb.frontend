import type { ModuloId } from "./segmentos-painel"

export const JANELA_DO_ATALHO_EM_MS = 1200

const TECLA_DE_IR = "g"
const TECLA_DE_AJUDA = "?"
const TECLA_DE_BUSCA = "/"
const TAGS_DE_CAMPO: readonly string[] = ["INPUT", "TEXTAREA", "SELECT"]

export const ATALHOS_DE_IR: Readonly<Record<string, ModuloId>> = {
  v: "visao-geral",
  f: "fila",
  p: "pedidos",
  d: "pdv",
  k: "cozinha",
  m: "mesas",
  w: "garcom",
  a: "agendamentos",
  c: "cardapio",
  t: "categorias",
  e: "estoque",
  r: "receitas",
  l: "controlados",
  i: "validade",
  o: "motoboys",
  b: "bairros",
  h: "filiais",
  u: "equipe",
  j: "loja",
}

export function moduloDoAtalho(modulo: ModuloId): string | undefined {
  return Object.entries(ATALHOS_DE_IR).find(([, alvo]) => alvo === modulo)?.[0]
}

export function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false
  return TAGS_DE_CAMPO.includes(alvo.tagName) || alvo.isContentEditable === true
}

const SOBREPOSTOS = "[role=dialog], [role=menu], [role=listbox], [role=alertdialog]"

export function ehSobreposto(alvo: EventTarget | null): boolean {
  return alvo instanceof Element && alvo.closest(SOBREPOSTOS) !== null
}

export type EntradaDeTecla = {
  tecla: string
  agora: number
  aguardandoDesde: number | null
  emCampo: boolean
  comModificador: boolean
}

export type ResultadoDeTecla =
  | { tipo: "nenhuma" }
  | { tipo: "aguardar"; aguardandoDesde: number }
  | { tipo: "ir"; modulo: ModuloId }
  | { tipo: "ajuda" }
  | { tipo: "busca" }

const NENHUMA: ResultadoDeTecla = { tipo: "nenhuma" }

export function interpretarTecla({
  tecla,
  agora,
  aguardandoDesde,
  emCampo,
  comModificador,
}: EntradaDeTecla): ResultadoDeTecla {
  if (emCampo || comModificador) return NENHUMA
  const minuscula = tecla.toLowerCase()
  const aguardando = aguardandoDesde !== null && agora - aguardandoDesde <= JANELA_DO_ATALHO_EM_MS
  if (aguardando) {
    const modulo = ATALHOS_DE_IR[minuscula]
    return modulo ? { tipo: "ir", modulo } : NENHUMA
  }
  if (minuscula === TECLA_DE_IR) return { tipo: "aguardar", aguardandoDesde: agora }
  if (tecla === TECLA_DE_AJUDA) return { tipo: "ajuda" }
  if (tecla === TECLA_DE_BUSCA) return { tipo: "busca" }
  return NENHUMA
}

const SISTEMA_DA_APPLE = /mac|iphone|ipad|ipod/i

export function teclasDaPaleta(plataforma: string): string {
  return SISTEMA_DA_APPLE.test(plataforma) ? "⌘ K" : "Ctrl K"
}
