"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import type { FilialId } from "@/lib/filiais/tipos"
import { chaves, usePedidos } from "./consultas"
import { useFilialDeLeitura, useResolverFilialDeEscrita } from "./escopo"
import type { NovoAgendamento, Servidor } from "./servidor"
import { servidorDa } from "./servidores"

const SEM_FILIAL = "sem-filial"
const INTERVALO_DA_AGENDA_EM_MS = 30_000

export function useAgenda() {
  return usePedidos({}, { atualizarACada: INTERVALO_DA_AGENDA_EM_MS })
}

export function useHorariosLivres(
  dia: Date | null,
  servicos: string[],
  ignorarId?: number,
  filialId?: FilialId,
) {
  const filial = useFilialDeLeitura(filialId)
  return useQuery({
    queryKey: [
      ...chaves.tudo(filial?.id ?? SEM_FILIAL),
      "horarios",
      dia ? format(dia, "yyyy-MM-dd") : null,
      servicos,
      ignorarId ?? null,
    ],
    queryFn: () =>
      servidorDa(filial as NonNullable<typeof filial>).agendamentos.horarios({
        dia: dia as Date,
        servicos,
        ...(ignorarId ? { ignorarId } : {}),
      }),
    enabled: dia !== null && servicos.length > 0 && filial !== null,
  })
}

function useMudancaNaAgenda<A, R>(
  acao: (servidor: Servidor, argumentos: A) => Promise<R>,
  filialId?: FilialId,
) {
  const resolver = useResolverFilialDeEscrita()
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: (argumentos: A) => acao(servidorDa(resolver(filialId)), argumentos),
    onMutate: () => ({ filialId: resolver(filialId).id }),
    onSettled: (_resultado, _erro, _argumentos, contexto) =>
      contexto
        ? cliente.invalidateQueries({ queryKey: chaves.tudo(contexto.filialId) })
        : undefined,
  })
}

export function useCriarAgendamento(filialId?: FilialId) {
  return useMudancaNaAgenda(
    (servidor, novo: NovoAgendamento) => servidor.agendamentos.criar(novo),
    filialId,
  )
}

export function useRemarcar(filialId?: FilialId) {
  return useMudancaNaAgenda(
    (servidor, { id, inicio }: { id: number; inicio: string }) =>
      servidor.agendamentos.remarcar(id, inicio),
    filialId,
  )
}
