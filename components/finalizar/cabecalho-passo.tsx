import type { ReactNode } from "react"

export function CabecalhoPasso({ titulo, descricao }: { titulo: string; descricao?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2
        tabIndex={-1}
        data-titulo-passo
        className="text-display-celular font-semibold tracking-[-0.022em] text-balance outline-none md:text-headline"
      >
        {titulo}
      </h2>
      {descricao && <p className="text-[15px] text-muted-foreground">{descricao}</p>}
    </div>
  )
}
