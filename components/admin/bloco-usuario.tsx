"use client"

import { LogOutIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSidebar } from "@/components/ui/sidebar"
import { useEquipe } from "@/lib/acesso/equipe"
import { useUsuarioDoAdmin } from "@/lib/admin/acesso"
import { iniciaisDoNome } from "@/lib/admin/regras/usuario-do-painel"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { Dica } from "../dica"

const NOME_DO_DONO = "Dono"
const PERFIL_DO_DONO = "Acesso total"

function Avatar({ nome, foto }: { nome: string; foto?: string }) {
  const [falhou, setFalhou] = useState(false)
  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-muted-foreground">
      {foto && !falhou ? (
        // biome-ignore lint/performance/noImgElement: foto de perfil de qualquer endereço, sem otimização.
        <img
          src={foto}
          alt={nome}
          onError={() => setFalhou(true)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{iniciaisDoNome(nome)}</span>
      )}
    </span>
  )
}

function useUsuarioDoPainel() {
  const funcionario = useUsuarioDoAdmin()
  const roles = useEquipe((estado) => estado.roles)
  const perfil = funcionario
    ? roles
        .filter((role) => funcionario.rolesIds.includes(role.id))
        .map((role) => role.nome)
        .join(", ")
    : PERFIL_DO_DONO
  return {
    nome: funcionario?.nome ?? NOME_DO_DONO,
    email: funcionario?.email ?? "",
    foto: funcionario?.foto,
    perfil,
  }
}

function sair() {
  useUsuarioAtual.getState().escolher(null)
  toast("Você saiu.")
}

/** Quem está no painel: avatar e nome com o botão de sair; recolhida, só o avatar e um pop-up. */
export function BlocoUsuario() {
  const { state, isMobile } = useSidebar()
  const { nome, email, foto, perfil } = useUsuarioDoPainel()
  const recolhida = state === "collapsed" && !isMobile

  if (recolhida) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Conta de ${nome}`}
            className="mx-auto flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Avatar nome={nome} foto={foto} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="end" className="w-56">
          <DropdownMenuLabel className="grid font-normal leading-tight">
            <span className="font-medium">{nome}</span>
            <span className="text-xs text-muted-foreground">{email || perfil}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={sair} className="cursor-pointer gap-2">
            <LogOutIcon />
            Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <div className="flex items-center gap-2 px-2">
      <Avatar nome={nome} foto={foto} />
      <span className="grid min-w-0 flex-1 leading-tight">
        <span className="truncate text-sm font-medium">{nome}</span>
        <span className="truncate text-xs text-muted-foreground">{perfil}</span>
      </span>
      <Dica texto="Sair">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Sair" onClick={sair}>
          <LogOutIcon />
        </Button>
      </Dica>
    </div>
  )
}
