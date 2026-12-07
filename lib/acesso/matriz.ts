import { buscarTela, type GrupoDeAcesso, TELAS_DE_ACESSO } from "./catalogo"
import { normalizarPermissoes, pode } from "./permissoes"
import type { Acao, Permissoes, TelaDeAcesso } from "./tipos"

export function alternarAcao(permissoes: Permissoes, tela: TelaDeAcesso, acao: Acao): Permissoes {
  const catalogada = buscarTela(tela)
  if (!catalogada?.acoes.includes(acao)) return normalizarPermissoes(permissoes)
  const atuais = permissoes[tela] ?? []
  if (acao === "ver") {
    const { [tela]: _tirada, ...resto } = permissoes
    return atuais.includes("ver")
      ? normalizarPermissoes(resto)
      : normalizarPermissoes({ ...permissoes, [tela]: ["ver"] })
  }
  const depois = atuais.includes(acao)
    ? atuais.filter((existente) => existente !== acao)
    : [...atuais, acao]
  return normalizarPermissoes({ ...permissoes, [tela]: depois })
}

export function marcarGrupo(permissoes: Permissoes, grupo: GrupoDeAcesso): Permissoes {
  const doGrupo: Permissoes = {}
  for (const tela of TELAS_DE_ACESSO) {
    if (tela.grupo === grupo) doGrupo[tela.id] = [...tela.acoes]
  }
  return normalizarPermissoes({ ...permissoes, ...doGrupo })
}

export function acaoDisponivel(permissoes: Permissoes, tela: TelaDeAcesso, acao: Acao): boolean {
  return acao === "ver" || pode(permissoes, tela, "ver")
}

const GRUPO_DAS_TELAS: GrupoDeAcesso = "Telas"

const telasDoGrupo = (grupo: GrupoDeAcesso) =>
  TELAS_DE_ACESSO.filter((tela) => tela.grupo === grupo)

export function resumoDoGrupo(permissoes: Permissoes, grupo: GrupoDeAcesso) {
  const telas = telasDoGrupo(grupo)
  return {
    liberadas: telas.filter((tela) => pode(permissoes, tela.id, "ver")).length,
    total: telas.length,
  }
}

export function grupoCompleto(permissoes: Permissoes, grupo: GrupoDeAcesso): boolean {
  return telasDoGrupo(grupo).every((tela) =>
    tela.acoes.every((acao) => pode(permissoes, tela.id, acao)),
  )
}

export function limparGrupo(permissoes: Permissoes, grupo: GrupoDeAcesso): Permissoes {
  const ids = new Set(telasDoGrupo(grupo).map((tela) => tela.id))
  return normalizarPermissoes(
    Object.fromEntries(Object.entries(permissoes).filter(([tela]) => !ids.has(tela))),
  )
}

export function alternarGrupo(permissoes: Permissoes, grupo: GrupoDeAcesso): Permissoes {
  return grupoCompleto(permissoes, grupo)
    ? limparGrupo(permissoes, grupo)
    : marcarGrupo(permissoes, grupo)
}

export function quantasTelasEnxerga(permissoes: Permissoes): number {
  return resumoDoGrupo(permissoes, GRUPO_DAS_TELAS).liberadas
}
