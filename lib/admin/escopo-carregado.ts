"use client"

import { useEquipe } from "@/lib/acesso/equipe"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { useFilialAtual } from "./filial-atual"
import { useSegmentoAtual } from "./segmento-atual"
import { useUsuarioAtual } from "./usuario-atual"

export function useEscopoCarregado(): boolean {
  const segmento = useSegmentoAtual((estado) => estado.hidratado)
  const filial = useFilialAtual((estado) => estado.hidratado)
  const registro = useRegistroDeFiliais((estado) => estado.hidratado)
  const equipe = useEquipe((estado) => estado.hidratado)
  const usuario = useUsuarioAtual((estado) => estado.hidratado)
  return segmento && filial && registro && equipe && usuario
}
