import Link from "next/link"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Indicador({
  rotulo,
  children,
  detalhe,
  link,
}: {
  rotulo: string
  children: ReactNode
  detalhe?: ReactNode
  link?: { href: string; rotulo: string }
}) {
  return (
    <div data-indicador="" className="flex min-w-0 flex-col gap-1.5 py-4">
      <dt className="text-[13px] text-muted-foreground">{rotulo}</dt>
      <dd className="text-lg leading-none font-semibold tracking-[-0.025em] tabular-nums min-[400px]:text-[22px] sm:text-2xl lg:text-[28px]">
        {link ? (
          <Link
            href={link.href}
            className="alvo-toque relative underline-offset-4 decoration-1 hover:underline"
          >
            {children}
            <span className="sr-only">, {link.rotulo}</span>
          </Link>
        ) : (
          children
        )}
      </dd>
      {detalhe && <dd className="text-xs text-muted-foreground">{detalhe}</dd>}
    </div>
  )
}

export function Regua({ children }: { children: ReactNode }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 border-y border-border/70 lg:grid-cols-4",
        "*:border-border/70 *:px-4",
        "[&>*:first-child]:pl-0 max-lg:[&>*:nth-child(3)]:pl-0 max-lg:[&>*:nth-child(even)]:border-l max-lg:[&>*:nth-child(n+3)]:border-t",
        "lg:[&>*:not(:first-child)]:border-l",
      )}
    >
      {children}
    </dl>
  )
}

export function AoVivo({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="size-2 rounded-full bg-(--tom-pronto)" />
      {children}
    </span>
  )
}
