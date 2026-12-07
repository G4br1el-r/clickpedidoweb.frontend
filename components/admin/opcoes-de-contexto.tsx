"use client"

import { BuildingIcon, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { useEquipe } from "@/lib/acesso/equipe"
import { useUsuarioDoAdmin } from "@/lib/admin/acesso"
import { mensagemAgoraVendo, mensagemAgoraVendoComo } from "@/lib/admin/contexto"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { buscarSegmento, ehSegmentoPainel, SEGMENTOS_PAINEL } from "@/lib/admin/segmentos-painel"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { ESCOLHA_TODAS } from "@/lib/filiais/escopo"

const ROTULO_DE_TODAS = "Todas as filiais"
const TOPO_DA_PAGINA = { top: 0 }

export type OpcaoDeContexto = {
  valor: string
  rotulo: string
  detalhe: string
  icone: LucideIcon | null
}

export type GrupoDeContexto = {
  titulo: string
  valor: string
  opcoes: OpcaoDeContexto[]
  escolher: (valor: string) => void
}

function voltarAoTopo() {
  window.scrollTo(TOPO_DA_PAGINA)
  document.querySelector("main")?.scrollTo(TOPO_DA_PAGINA)
}

function avisarTroca(mensagem: string, desfazer: () => void) {
  toast(mensagem, { action: { label: "Desfazer", onClick: desfazer } })
}

export function useGruposDeContexto() {
  const { escopo, filiais } = useEscopoDoAdmin()
  const funcionarios = useEquipe((estado) => estado.funcionarios)
  const roles = useEquipe((estado) => estado.roles)
  const segmentoId = useSegmentoAtual((estado) => estado.segmento)
  const atualUsuario = useUsuarioDoAdmin()
  const segmento = buscarSegmento(segmentoId)
  const ativas = filiais.filter((filial) => filial.ativa)

  const nomesDosRoles = (ids: string[]) =>
    roles
      .filter((role) => ids.includes(role.id))
      .map((role) => role.nome)
      .join(", ")

  const escolherSegmento = (valor: string) => {
    const anterior = useSegmentoAtual.getState().segmento
    if (!ehSegmentoPainel(valor) || valor === anterior) return
    useSegmentoAtual.getState().escolher(valor)
    const info = buscarSegmento(valor)
    avisarTroca(mensagemAgoraVendo(info.loja, info.nome), () =>
      useSegmentoAtual.getState().escolher(anterior),
    )
    voltarAoTopo()
  }

  const escolherFilial = (valor: string) => {
    const anterior = useFilialAtual.getState().escolha
    const atual = escopo.ativa?.id ?? ESCOLHA_TODAS
    if (valor === atual) return
    useFilialAtual.getState().escolher(valor)
    const nome = ativas.find((filial) => filial.id === valor)?.nome ?? ROTULO_DE_TODAS
    avisarTroca(mensagemAgoraVendo(nome, segmento.nome), () =>
      useFilialAtual.getState().escolher(anterior),
    )
    voltarAoTopo()
  }

  const daLoja = funcionarios.filter(
    (funcionario) => funcionario.lojaId === segmentoId && funcionario.ativo,
  )

  const escolherUsuario = (valor: string) => {
    if (valor === atualUsuario?.id) return
    const anterior = useUsuarioAtual.getState().funcionarioId
    const alvo = daLoja.find((funcionario) => funcionario.id === valor)
    if (!alvo) return
    useUsuarioAtual.getState().escolher(valor)
    avisarTroca(mensagemAgoraVendoComo(alvo.nome, nomesDosRoles(alvo.rolesIds)), () =>
      useUsuarioAtual.getState().escolher(anterior),
    )
    voltarAoTopo()
  }

  const grupoSegmento: GrupoDeContexto = {
    titulo: "Segmento",
    valor: segmentoId,
    opcoes: SEGMENTOS_PAINEL.map(({ id, nome, loja, icone }) => ({
      valor: id,
      rotulo: nome,
      detalhe: loja,
      icone,
    })),
    escolher: escolherSegmento,
  }

  const grupoFilial: GrupoDeContexto | null = escopo.mostraSeletor
    ? {
        titulo: "Filial",
        valor: escopo.ativa?.id ?? ESCOLHA_TODAS,
        opcoes: [
          {
            valor: ESCOLHA_TODAS,
            rotulo: ROTULO_DE_TODAS,
            detalhe: `${ativas.length} filiais`,
            icone: BuildingIcon,
          },
          ...ativas.map((filial) => {
            const info = buscarSegmento(filial.segmento)
            return {
              valor: filial.id,
              rotulo: filial.nome,
              detalhe: info.nome,
              icone: info.icone,
            }
          }),
        ],
        escolher: escolherFilial,
      }
    : null

  const grupoUsuario: GrupoDeContexto | null =
    atualUsuario && daLoja.length > 0
      ? {
          titulo: "Ver como",
          valor: atualUsuario.id,
          opcoes: daLoja.map((funcionario) => ({
            valor: funcionario.id,
            rotulo: funcionario.nome,
            detalhe: nomesDosRoles(funcionario.rolesIds),
            icone: null,
          })),
          escolher: escolherUsuario,
        }
      : null

  return {
    segmento: grupoSegmento,
    filial: grupoFilial,
    usuario: grupoUsuario,
    resumo: {
      segmento: segmento.nome,
      filial: escopo.ativa?.nome ?? ROTULO_DE_TODAS,
      mostraFilial: escopo.mostraSeletor,
    },
  }
}
