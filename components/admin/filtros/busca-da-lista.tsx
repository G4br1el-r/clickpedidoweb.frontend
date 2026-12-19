"use client"

import { SearchIcon, XIcon } from "lucide-react"
import { useRef } from "react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { cn } from "@/lib/utils"

export function BuscaDaLista({
  rotulo,
  placeholder,
  valor,
  aoMudar,
  className,
}: {
  rotulo: string
  placeholder: string
  valor: string
  aoMudar: (valor: string) => void
  className?: string
}) {
  const campo = useRef<HTMLInputElement>(null)
  const limpar = () => {
    aoMudar("")
    campo.current?.focus()
  }

  return (
    <InputGroup className={cn("max-md:h-11 md:max-w-xs", className)}>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        ref={campo}
        type="search"
        data-busca-do-painel=""
        aria-label={rotulo}
        placeholder={placeholder}
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        onKeyDown={(evento) => {
          if (evento.key === "Escape" && valor) {
            evento.preventDefault()
            limpar()
          }
        }}
        className="[&::-webkit-search-cancel-button]:hidden"
      />
      {valor && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Limpar busca" onClick={limpar}>
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
