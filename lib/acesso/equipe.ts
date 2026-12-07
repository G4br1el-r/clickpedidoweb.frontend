"use client"

import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { ehSegmentoPainel } from "@/lib/admin/segmentos-painel"
import { FUNCIONARIOS_DEMO, ROLES_DEMO } from "@/lib/mock/equipe"
import { normalizarPermissoes } from "./permissoes"
import type { Funcionario, Role } from "./tipos"
import { type EstadoDeAcesso, validarMudanca } from "./trava"

type EstadoEquipe = EstadoDeAcesso & {
  hidratado: boolean
  usar: (estado: EstadoDeAcesso) => void
  salvarRole: (role: Role, usuarioId: string) => string | null
  apagarRole: (id: string, usuarioId: string) => string | null
  salvarFuncionario: (funcionario: Funcionario, usuarioId: string) => string | null
  alternarFuncionario: (id: string, usuarioId: string) => string | null
  restaurar: (estado: EstadoDeAcesso, usuarioId: string) => string | null
}

const ehTexto = (valor: unknown): valor is string => typeof valor === "string"

function ehRole(valor: unknown): valor is Role {
  if (typeof valor !== "object" || valor === null) return false
  const role = valor as Record<string, unknown>
  return (
    ehTexto(role.id) &&
    ehTexto(role.nome) &&
    ehTexto(role.descricao) &&
    typeof role.protegido === "boolean" &&
    typeof role.permissoes === "object" &&
    role.permissoes !== null
  )
}

function ehFuncionario(valor: unknown): valor is Funcionario {
  if (typeof valor !== "object" || valor === null) return false
  const funcionario = valor as Record<string, unknown>
  return (
    ehTexto(funcionario.id) &&
    ehSegmentoPainel(funcionario.lojaId) &&
    ehTexto(funcionario.nome) &&
    ehTexto(funcionario.telefone) &&
    ehTexto(funcionario.email) &&
    Array.isArray(funcionario.rolesIds) &&
    Array.isArray(funcionario.filiaisIds) &&
    typeof funcionario.todasAsFiliais === "boolean" &&
    typeof funcionario.ativo === "boolean"
  )
}

const trocarPorId = <T extends { id: string }>(lista: T[], item: T) =>
  lista.some((existente) => existente.id === item.id)
    ? lista.map((existente) => (existente.id === item.id ? item : existente))
    : [...lista, item]

export const useEquipe = create<EstadoEquipe>()(
  persist(
    (set, get) => {
      function aplicar(depois: EstadoDeAcesso, usuarioId: string): string | null {
        const { roles, funcionarios } = get()
        const erro = validarMudanca({ roles, funcionarios }, depois, usuarioId)
        if (erro) return erro
        set(depois)
        return null
      }

      return {
        roles: ROLES_DEMO,
        funcionarios: FUNCIONARIOS_DEMO,
        hidratado: false,
        usar: (estado) => set(estado),
        restaurar: (estado, usuarioId) => aplicar(estado, usuarioId),
        salvarRole: (role, usuarioId) => {
          const { roles, funcionarios } = get()
          const salvo = { ...role, permissoes: normalizarPermissoes(role.permissoes) }
          return aplicar({ roles: trocarPorId(roles, salvo), funcionarios }, usuarioId)
        },
        apagarRole: (id, usuarioId) => {
          const { roles, funcionarios } = get()
          return aplicar(
            {
              roles: roles.filter((role) => role.id !== id),
              funcionarios: funcionarios.map((funcionario) => ({
                ...funcionario,
                rolesIds: funcionario.rolesIds.filter((roleId) => roleId !== id),
              })),
            },
            usuarioId,
          )
        },
        salvarFuncionario: (funcionario, usuarioId) => {
          const { roles, funcionarios } = get()
          return aplicar({ roles, funcionarios: trocarPorId(funcionarios, funcionario) }, usuarioId)
        },
        alternarFuncionario: (id, usuarioId) => {
          const { roles, funcionarios } = get()
          if (!funcionarios.some((funcionario) => funcionario.id === id)) return null
          return aplicar(
            {
              roles,
              funcionarios: funcionarios.map((funcionario) =>
                funcionario.id === id ? { ...funcionario, ativo: !funcionario.ativo } : funcionario,
              ),
            },
            usuarioId,
          )
        },
      }
    },
    {
      name: "clickpedido-admin-equipe",
      version: 1,
      skipHydration: true,
      partialize: ({ roles, funcionarios }) => ({ roles, funcionarios }),
      merge: (salvo, atual) => {
        const guardado = salvo as { roles?: unknown; funcionarios?: unknown } | undefined
        if (guardado?.roles === undefined || guardado.funcionarios === undefined) return atual
        const validos =
          Array.isArray(guardado.roles) &&
          guardado.roles.length > 0 &&
          guardado.roles.every(ehRole) &&
          Array.isArray(guardado.funcionarios) &&
          guardado.funcionarios.length > 0 &&
          guardado.funcionarios.every(ehFuncionario)
        return validos
          ? {
              ...atual,
              roles: guardado.roles as Role[],
              funcionarios: guardado.funcionarios as Funcionario[],
            }
          : { ...atual, roles: ROLES_DEMO, funcionarios: FUNCIONARIOS_DEMO }
      },
      onRehydrateStorage: () => () => useEquipe.setState({ hidratado: true }),
    },
  ),
)

export function useEquipeCarregada() {
  useEffect(() => {
    if (!useEquipe.getState().hidratado) void useEquipe.persist.rehydrate()
  }, [])
}
