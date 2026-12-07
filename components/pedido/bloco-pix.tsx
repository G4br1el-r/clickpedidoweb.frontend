"use client"

import { CheckIcon, CopyIcon, QrCodeIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { QRCodeSVG } from "qrcode.react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { emReais } from "@/lib/formato"
import { vibrar } from "@/lib/haptico"
import { codigoPix, pixExpirado, progressoDoPix, tempoRestantePix } from "@/lib/pedido"
import type { Pedido } from "@/lib/sacola"
import { cn } from "@/lib/utils"

const CURVA = [0.23, 1, 0.32, 1] as const
const TAMANHO_DO_QR_PX = 168
const AVISO_COPIADO_MS = 2200
const PERCENTUAL_TOTAL = 100
const TROCA_S = 0.18
const DESLOCAMENTO_PX = 8

export function BlocoPix({
  pedido,
  agora,
  onGerarNovo,
}: {
  pedido: Pedido
  agora: number
  onGerarNovo: () => void
}) {
  const [copiado, setCopiado] = useState(false)
  const [qrAberto, setQrAberto] = useState(false)
  const reduzido = useReducedMotion()
  const codigo = codigoPix(pedido)
  const restante = tempoRestantePix(pedido.criadoEm, agora)
  const expirado = pixExpirado(pedido.criadoEm, agora)
  const progresso = Math.round(progressoDoPix(pedido.criadoEm, agora) * PERCENTUAL_TOTAL)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
    } catch {
      setCopiado(false)
    }
    vibrar()
    setCopiado(true)
    toast.success("Código Pix copiado")
    setTimeout(() => setCopiado(false), AVISO_COPIADO_MS)
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border/70 p-4 md:flex-row md:items-start md:gap-5 md:p-5">
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="text-[17px] font-semibold tracking-[-0.015em]">
            Pague <span className="tabular-nums">{emReais(pedido.total)}</span> com Pix
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Abra o app do banco, escolha Pix e cole o código ou leia o QR Code.
          </p>
        </div>

        {expirado ? (
          <>
            <p role="status" className="text-[15px] font-semibold text-atencao">
              Pix expirado
            </p>
            <Button type="button" size="cta" className="w-full md:w-fit" onClick={onGerarNovo}>
              Gerar novo código
            </Button>
          </>
        ) : (
          <>
            <p className="truncate rounded-lg bg-secondary px-3 py-2.5 font-mono text-xs text-muted-foreground">
              {codigo}
            </p>
            <Button type="button" size="cta" className="w-full md:w-fit" onClick={copiar}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={copiado ? "copiado" : "copiar"}
                  className="flex items-center gap-2"
                  initial={{
                    opacity: 0,
                    y: reduzido ? 0 : DESLOCAMENTO_PX,
                    filter: reduzido ? "none" : "blur(2px)",
                  }}
                  animate={{ opacity: 1, y: 0, filter: "none" }}
                  exit={{
                    opacity: 0,
                    y: reduzido ? 0 : -DESLOCAMENTO_PX,
                    filter: reduzido ? "none" : "blur(2px)",
                  }}
                  transition={{ duration: TROCA_S, ease: CURVA }}
                >
                  {copiado ? <CheckIcon /> : <CopyIcon />}
                  {copiado ? "Código copiado" : "Copiar código Pix"}
                </motion.span>
              </AnimatePresence>
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-11 w-full rounded-full text-[15px] font-medium md:hidden"
              aria-expanded={qrAberto}
              aria-controls="qr-pix"
              onClick={() => setQrAberto((aberto) => !aberto)}
            >
              <QrCodeIcon data-icon="inline-start" />
              {qrAberto ? "Esconder QR Code" : "Ver QR Code"}
            </Button>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
                <span>Validade do código</span>
                <strong className="font-semibold text-foreground tabular-nums">{restante}</strong>
              </div>
              <div
                role="progressbar"
                aria-label="Validade do Pix"
                aria-valuemin={0}
                aria-valuemax={PERCENTUAL_TOTAL}
                aria-valuenow={progresso}
                className="h-1 w-full overflow-hidden rounded-full bg-muted"
              >
                <span
                  className="block h-full origin-left bg-primary transition-transform duration-1000 ease-linear motion-reduce:transition-none"
                  style={{ transform: `scaleX(${progresso / PERCENTUAL_TOTAL})` }}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Esta tela atualiza sozinha quando o banco confirmar.
              </p>
            </div>
          </>
        )}
      </div>

      {!expirado && (
        <div
          id="qr-pix"
          className={cn(
            "grid transition-[grid-template-rows] duration-200 ease-saida motion-reduce:transition-none md:order-first md:block",
            qrAberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden md:overflow-visible">
            <div className="mx-auto w-fit rounded-xl bg-white p-2.5 ring-1 ring-border/70 md:mx-0">
              <QRCodeSVG
                value={codigo}
                size={TAMANHO_DO_QR_PX}
                level="M"
                marginSize={0}
                role="img"
                aria-label="QR Code do Pix"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
