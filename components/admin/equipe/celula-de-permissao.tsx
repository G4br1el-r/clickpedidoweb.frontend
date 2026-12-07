"use client"

import { Checkbox as CheckboxPrimitive } from "radix-ui"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

export function CelulaDePermissao({
  perigo = false,
  className,
  ...props
}: ComponentProps<typeof CheckboxPrimitive.Root> & { perigo?: boolean }) {
  return (
    <CheckboxPrimitive.Root
      data-slot="celula-de-permissao"
      className={cn(
        "group/cela relative grid size-5 shrink-0 place-content-center rounded-[5px] border border-input outline-none transition-[background-color,border-color,scale,opacity] duration-150 ease-saida after:absolute after:-inset-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-90 disabled:cursor-not-allowed motion-reduce:transition-none",
        perigo
          ? "data-[state=checked]:border-destructive data-[state=checked]:bg-destructive data-[state=checked]:text-white"
          : "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator forceMount className="grid place-content-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-3.5 fill-none stroke-current stroke-[2.25] [stroke-linecap:round] [stroke-linejoin:round]"
        >
          <path
            d="M3.5 8.5 6.5 11.5 12.5 4.5"
            pathLength={1}
            className="[stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-200 ease-saida group-data-[state=checked]/cela:[stroke-dashoffset:0] motion-reduce:transition-none"
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}
