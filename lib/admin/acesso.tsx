"use client"

import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react"
import { idDaSecao, TELAS_DE_ACESSO } from "@/lib/acesso/catalogo"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas, permissoesDoFuncionario, pode } from "@/lib/acesso/permissoes"
import type { Acao, Funcionario, Permissoes, TelaDeAcesso } from "@/lib/acesso/tipos"
import { usuarioDaLoja } from "@/lib/acesso/usuario"
import { type InfoSecao, SECOES } from "./secoes"
import { useSegmentoAtual } from "./segmento-atual"
import { useUsuarioAtual } from "./usuario-atual"

const VERBOS: Record<Acao, string> = {
  ver: "ver",
  criar: "criar",
  editar: "editar",
  excluir: "excluir",
}

const ContextoDeTela = createContext<TelaDeAcesso | null>(null)

export function ProvedorDeTela({ tela, children }: { tela: TelaDeAcesso; children: ReactNode }) {
  return <ContextoDeTela.Provider value={tela}>{children}</ContextoDeTela.Provider>
}

export function useTelaAtual(): TelaDeAcesso | null {
  return useContext(ContextoDeTela)
}

export function useUsuarioDoAdmin(): Funcionario | null {
  const lojaId = useSegmentoAtual((estado) => estado.segmento)
  const funcionarios = useEquipe((estado) => estado.funcionarios)
  const escolhidoId = useUsuarioAtual((estado) => estado.funcionarioId)
  return useMemo(
    () => usuarioDaLoja(funcionarios, lojaId, escolhidoId),
    [funcionarios, lojaId, escolhidoId],
  )
}

export function useAcesso() {
  const funcionario = useUsuarioDoAdmin()
  const roles = useEquipe((estado) => estado.roles)
  const permissoes: Permissoes = useMemo(
    () => (funcionario ? permissoesDoFuncionario(funcionario, roles) : permissoesCompletas()),
    [funcionario, roles],
  )
  const confere = useCallback(
    (tela: TelaDeAcesso, acao: Acao) => funcionario === null || pode(permissoes, tela, acao),
    [funcionario, permissoes],
  )
  return { funcionario, permissoes, pode: confere }
}

export function useAcao(acao: Acao, tela?: TelaDeAcesso) {
  const daTela = useContext(ContextoDeTela)
  const { pode: confere } = useAcesso()
  const alvo = tela ?? daTela
  const permitido = alvo === null ? true : confere(alvo, acao)
  return { permitido, motivo: permitido ? null : `Sem permissão para ${VERBOS[acao]}` }
}

export function useSecoesPermitidas(): InfoSecao[] {
  const { pode } = useAcesso()
  return useMemo(() => SECOES.filter((secao) => pode(idDaSecao(secao.id), "ver")), [pode])
}

export function useEditaAlgumaConfig(): boolean {
  const { pode } = useAcesso()
  return useMemo(
    () => TELAS_DE_ACESSO.some((tela) => tela.grupo === "Configurações" && pode(tela.id, "editar")),
    [pode],
  )
}
