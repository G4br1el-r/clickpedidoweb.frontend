"use client"

import { Link2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useJuntarMesas } from "@/lib/admin/dados/consultas-mesas"
import type { Mesa } from "@/lib/admin/dados/tipos"
import { rotuloDoGrupo } from "@/lib/admin/regras/comandas"
import { BotaoAcao } from "../acao-protegida"
import { BotaoCarregando } from "../movimento/botao-carregando"

const MINIMO_DE_MESAS = 2

/** Botão e janela para juntar mesas: marca as que vão para o mesmo grupo, quantas quiser. */
export function JuntarMesas({
  mesas,
  filialId,
  inicial,
  aberta: abertaDeFora,
  aoMudar,
}: {
  mesas: Mesa[]
  filialId?: string
  inicial?: string
  aberta?: boolean
  aoMudar?: (aberta: boolean) => void
}) {
  const controlada = abertaDeFora !== undefined
  const [abertaPorDentro, setAbertaPorDentro] = useState(false)
  const aberta = controlada ? abertaDeFora : abertaPorDentro
  const setAberta = (valor: boolean) => {
    setAbertaPorDentro(valor)
    aoMudar?.(valor)
  }
  const [escolhidas, setEscolhidas] = useState<string[]>(inicial ? [inicial] : [])
  const juntar = useJuntarMesas(filialId)
  const soltas = mesas.filter((mesa) => !mesa.grupoId)
  const alternar = (id: string, marcada: boolean) =>
    setEscolhidas((atuais) => (marcada ? [...atuais, id] : atuais.filter((item) => item !== id)))
  const pronto = escolhidas.length >= MINIMO_DE_MESAS

  return (
    <Dialog
      open={aberta}
      onOpenChange={(valor) => {
        setAberta(valor)
        setEscolhidas(valor && inicial ? [inicial] : [])
      }}
    >
      {!controlada && (
        <DialogTrigger asChild>
          <BotaoAcao
            acao="editar"
            type="button"
            size="sm"
            variant="outline"
            className="max-sm:h-11"
            disabled={soltas.length < MINIMO_DE_MESAS}
          >
            <Link2Icon data-icon="inline-start" />
            Juntar mesas
          </BotaoAcao>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Juntar mesas</DialogTitle>
          <DialogDescription>
            Marque as mesas que ficam juntas. Cada comanda continua separada.
          </DialogDescription>
        </DialogHeader>
        <ul className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto">
          {soltas.map((mesa) => (
            <li key={mesa.id}>
              <Label
                htmlFor={`juntar-${mesa.id}`}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-[[data-state=checked]]:bg-muted"
              >
                <Checkbox
                  id={`juntar-${mesa.id}`}
                  aria-label={`Mesa ${mesa.numero}`}
                  checked={escolhidas.includes(mesa.id)}
                  onCheckedChange={(marcada) => alternar(mesa.id, marcada === true)}
                />
                Mesa {mesa.numero}
                {mesa.status === "ocupada" && (
                  <span className="ml-auto text-xs text-muted-foreground">ocupada</span>
                )}
              </Label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <BotaoCarregando
            acao="editar"
            type="button"
            className="h-11 w-full"
            disabled={!pronto}
            carregando={juntar.isPending}
            rotuloCarregando="Juntando as mesas"
            onClick={() =>
              juntar.mutate(escolhidas, {
                onSuccess: (grupo) => {
                  toast.success(
                    `Mesas ${rotuloDoGrupo(grupo.map((mesa) => mesa.numero))} juntadas.`,
                  )
                  setAberta(false)
                  setEscolhidas(inicial ? [inicial] : [])
                },
                onError: (erro) => toast.error(erro.message),
              })
            }
          >
            {pronto ? `Juntar ${escolhidas.length} mesas` : "Juntar mesas"}
          </BotaoCarregando>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
