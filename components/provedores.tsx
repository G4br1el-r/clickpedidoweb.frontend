"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MotionConfig } from "motion/react"
import { usePathname } from "next/navigation"
import { ThemeProvider } from "next-themes"
import { type ReactNode, useEffect, useState } from "react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useFilialCarregada } from "@/lib/filial-da-vitrine"
import { useLojaAtual } from "@/lib/loja-atual"
import { useSacola } from "@/lib/sacola"
import { TemaDaLoja } from "./tema-da-loja"

const PREFIXO_DO_PAINEL = "/admin"

export function Provedores({ children }: { children: ReactNode }) {
  const noPainel = usePathname().startsWith(PREFIXO_DO_PAINEL)
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } },
      }),
  )

  useFilialCarregada()

  useEffect(() => {
    void useSacola.persist.rehydrate()
    void useLojaAtual.persist.rehydrate()
  }, [])

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange={!noPainel}
    >
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={300}>
            <TemaDaLoja />
            {children}
            {!noPainel && <Toaster />}
          </TooltipProvider>
        </MotionConfig>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
