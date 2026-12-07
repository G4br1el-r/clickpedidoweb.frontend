"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import type { CSSProperties } from "react"
import { Toaster, type ToasterProps } from "sonner"

const DESLOCAMENTO_PX = 16

export function PainelToaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme()

  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      offset={DESLOCAMENTO_PX}
      mobileOffset={DESLOCAMENTO_PX}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon data-icon="sucesso" className="size-4 text-(--sucesso)" />,
        info: <InfoIcon data-icon="info" className="size-4" />,
        warning: <TriangleAlertIcon data-icon="atencao" className="size-4 text-(--atencao)" />,
        error: <OctagonXIcon data-icon="perigo" className="size-4 text-(--perigo)" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-md)",
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          actionButton:
            "!h-11 !min-w-11 !rounded-md !bg-primary !px-4 !text-sm !font-medium !text-primary-foreground",
        },
      }}
      {...props}
    />
  )
}
