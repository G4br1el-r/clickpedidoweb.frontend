import { buscarTela } from "@/lib/acesso/catalogo"
import type { Acao, TelaDeAcesso } from "@/lib/acesso/tipos"

export function acaoDeCancelar(tela: TelaDeAcesso | null): Acao {
  if (tela === null) return "excluir"
  return buscarTela(tela)?.acoes.includes("excluir") ? "excluir" : "editar"
}
