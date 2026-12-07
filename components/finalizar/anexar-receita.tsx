"use client"

import { CameraIcon, FileTextIcon, RefreshCwIcon } from "lucide-react"
import { useEffect, useId } from "react"
import { Button } from "@/components/ui/button"
import { avisoDaReceita } from "@/lib/checkout"
import { cn } from "@/lib/utils"

export type ReceitaAnexada = { nome: string; url: string }

type AnexarReceitaProps = {
  exigida: { itens: string[]; retida: boolean }
  receita: ReceitaAnexada | null
  aoMudar: (receita: ReceitaAnexada | null) => void
  invalida?: boolean
  tipo: "entrega" | "retirada"
}

export function AnexarReceita({
  exigida,
  receita,
  aoMudar,
  invalida = false,
  tipo,
}: AnexarReceitaProps) {
  const id = useId()

  useEffect(() => {
    if (!receita) return
    return () => URL.revokeObjectURL(receita.url)
  }, [receita])

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className={cn(
        "flex flex-col gap-3.5 rounded-2xl border border-border p-4 transition-[border-color,box-shadow] duration-150 md:p-5",
        invalida && !receita && "border-destructive shadow-[inset_0_0_0_1px_var(--destructive)]",
      )}
    >
      <div className="flex items-start gap-3">
        <FileTextIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id={`${id}-titulo`} className="text-base font-semibold tracking-[-0.01em]">
            Receita médica
          </h2>
          <p className="text-sm text-muted-foreground">
            Pedem receita: <span className="text-foreground">{exigida.itens.join(", ")}</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Seu pedido precisa de receita. Pode anexar já: a farmacêutica confere a foto antes de
            separar.
          </p>
        </div>
      </div>

      {exigida.retida && (
        <p className="rounded-2xl bg-atencao/10 p-3 text-sm text-foreground ring-1 ring-atencao/40">
          {avisoDaReceita(tipo)}
        </p>
      )}

      {receita ? (
        <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-2.5">
          {/* biome-ignore lint/performance/noImgElement: prévia local (blob:) da foto escolhida, fora do otimizador do Next. */}
          <img
            src={receita.url}
            alt="Receita anexada"
            className="size-16 shrink-0 rounded-xl object-cover"
          />
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{receita.nome}</p>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 min-w-11 rounded-full px-3"
            aria-label="Trocar a foto da receita"
            onClick={() => aoMudar(null)}
          >
            <RefreshCwIcon data-icon="inline-start" />
            Trocar
          </Button>
        </div>
      ) : (
        <label
          htmlFor={`${id}-arquivo`}
          className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 text-sm font-medium text-marca-texto outline-none transition-[border-color,transform] duration-150 ease-saida hover:border-primary active:scale-[0.98] has-focus-visible:ring-3 has-focus-visible:ring-ring"
        >
          <CameraIcon className="size-5" aria-hidden="true" />
          Tirar foto ou escolher arquivo
          <input
            id={`${id}-arquivo`}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Foto da receita"
            className="sr-only"
            onChange={(evento) => {
              const arquivo = evento.target.files?.[0]
              if (arquivo) aoMudar({ nome: arquivo.name, url: URL.createObjectURL(arquivo) })
            }}
          />
        </label>
      )}

      {invalida && !receita && (
        <p role="alert" className="text-sm font-medium text-destructive">
          Anexe a foto da receita para enviar.
        </p>
      )}
    </section>
  )
}
