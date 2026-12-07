"use client"

import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useTelaGrande } from "@/hooks/use-tela-grande"
import { contarItens, useSacola } from "@/lib/sacola"

const DESLOCAMENTO_PADRAO_PX = 16
const DESLOCAMENTO_ACIMA_DA_BARRA_PX = 88

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()
  const telaGrande = useTelaGrande()
  const comItens = useSacola((estado) => estado.hidratada && contarItens(estado.itens) > 0)
  const deslocamento =
    !telaGrande && comItens ? DESLOCAMENTO_ACIMA_DA_BARRA_PX : DESLOCAMENTO_PADRAO_PX

  return (
    <Sonner
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-center"
      offset={{ bottom: deslocamento }}
      mobileOffset={{ bottom: deslocamento, left: DESLOCAMENTO_PADRAO_PX, right: DESLOCAMENTO_PADRAO_PX }}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          actionButton:
            "!h-11 !min-w-11 !rounded-full !bg-primary !px-4 !text-sm !font-medium !text-primary-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
