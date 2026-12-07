"use client"

import { MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"
import { useSyncExternalStore } from "react"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const semAssinatura = () => () => {}

export function AlternarTema({
  className,
  aoTrocar,
}: {
  className?: string
  aoTrocar?: (proximo: "light" | "dark") => void
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const montado = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  )
  const escuro = montado && resolvedTheme === "dark"

  return (
    <Dica texto={escuro ? "Tema escuro ativo" : "Tema claro ativo"}>
      <Button
        type="button"
        variant="ghost"
        size="toque"
        aria-label="Alternar tema claro e escuro"
        aria-pressed={montado && resolvedTheme ? escuro : undefined}
        data-testid="alternar-tema"
        onClick={() => {
          const proximo = escuro ? "light" : "dark"
          if (aoTrocar) aoTrocar(proximo)
          else setTheme(proximo)
        }}
        className={cn("relative overflow-hidden rounded-full", className)}
      >
        <SunIcon className="absolute size-5 scale-50 rotate-90 opacity-0 transition-[transform,opacity] duration-300 ease-saida dark:scale-100 dark:rotate-0 dark:opacity-100" />
        <MoonIcon className="absolute size-5 scale-100 rotate-0 opacity-100 transition-[transform,opacity] duration-300 ease-saida dark:scale-50 dark:-rotate-90 dark:opacity-0" />
      </Button>
    </Dica>
  )
}
