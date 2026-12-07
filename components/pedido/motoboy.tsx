"use client"

import { type DotLottie, DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react"
import { useReducedMotion } from "motion/react"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

setWasmUrl("/lottie/dotlottie-player.wasm")

export function Motoboy({
  acelerando = false,
  className,
}: {
  acelerando?: boolean
  className?: string
}) {
  const reduzido = useReducedMotion()
  const [animacao, setAnimacao] = useState<DotLottie | null>(null)

  useEffect(() => {
    animacao?.setSpeed(acelerando ? 2.4 : 1)
  }, [animacao, acelerando])

  return (
    <div
      role="img"
      aria-label="Entregador de moto a caminho"
      className={cn("aspect-[16/9] w-full", className)}
    >
      <DotLottieReact
        src="/lottie/motoboy.lottie"
        loop
        autoplay={!reduzido}
        layout={{ fit: "cover", align: [0.5, 0.5] }}
        dotLottieRefCallback={setAnimacao}
        className="size-full"
      />
    </div>
  )
}
