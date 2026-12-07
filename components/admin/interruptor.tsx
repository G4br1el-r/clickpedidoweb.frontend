"use client"

import { cn } from "cn"
import { CheckIcon } from "lucide-react"
import { Switch as SwitchPrimitive } from "radix-ui"
import { type ComponentProps, useEffect, useId, useRef, useState } from "react"
import { RotuloQueTroca } from "./rotulo-que-troca"

const RECUSA_VISIVEL_EM_MS = 600

type Rotulos = { ligado: string; desligado: string }

type InterruptorProps = Omit<
  ComponentProps<typeof SwitchPrimitive.Root>,
  "checked" | "defaultChecked" | "onCheckedChange" | "children"
> & {
  marcado: boolean
  aoMudar: (proximo: boolean) => string | null
  aoRecusar?: (motivo: string) => void
  rotulos?: Rotulos
}

export function Interruptor({
  marcado,
  aoMudar,
  aoRecusar,
  rotulos,
  className,
  disabled,
  id,
  ...props
}: InterruptorProps) {
  const idGerado = useId()
  const idDoControle = id ?? idGerado
  const [recusando, setRecusando] = useState(false)
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(temporizador.current), [])

  const tentar = (proximo: boolean) => {
    const motivo = aoMudar(proximo)
    if (!motivo) return
    clearTimeout(temporizador.current)
    setRecusando(true)
    temporizador.current = setTimeout(() => setRecusando(false), RECUSA_VISIVEL_EM_MS)
    aoRecusar?.(motivo)
  }

  return (
    <label
      htmlFor={idDoControle}
      data-slot="interruptor-rotulo"
      className={cn(
        "inline-flex items-center gap-2",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
      )}
    >
      <SwitchPrimitive.Root
        id={idDoControle}
        data-slot="interruptor"
        data-recusando={recusando ? "" : undefined}
        checked={marcado}
        disabled={disabled}
        onCheckedChange={tentar}
        className={cn(
          "group/interruptor relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-input outline-none transition-colors duration-200 ease-saida after:absolute after:-inset-x-1.5 after:-inset-y-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary data-[recusando]:border-destructive motion-reduce:transition-none",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
        >
          <span className="absolute inset-0 origin-left scale-x-0 bg-primary transition-transform duration-300 ease-saida group-data-[state=checked]/interruptor:scale-x-100 motion-reduce:transition-none" />
        </span>
        <SwitchPrimitive.Thumb
          data-slot="interruptor-marcador"
          className="pointer-events-none relative ml-0.5 grid size-3.5 origin-left translate-x-0 place-content-center rounded-full bg-muted-foreground text-primary transition-[translate,scale,background-color] duration-300 ease-saida group-active/interruptor:scale-x-125 data-[state=checked]:origin-right data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-foreground motion-reduce:transition-none"
        >
          <CheckIcon
            aria-hidden="true"
            className="size-2.5 stroke-[3] opacity-0 transition-opacity duration-150 group-data-[state=checked]/interruptor:opacity-100 motion-reduce:transition-none"
          />
        </SwitchPrimitive.Thumb>
      </SwitchPrimitive.Root>
      {rotulos && <RotuloDoEstado marcado={marcado} rotulos={rotulos} />}
    </label>
  )
}

function RotuloDoEstado({ marcado, rotulos }: { marcado: boolean; rotulos: Rotulos }) {
  return (
    <RotuloQueTroca
      mostrarPrimeiro={marcado}
      primeiro={rotulos.ligado}
      segundo={rotulos.desligado}
      classePrimeiro="text-foreground"
      classeSegundo="text-muted-foreground"
      className="text-[13px] font-medium"
    />
  )
}
