"use client"

import { ChevronsUpDownIcon, Link2Icon, Link2OffIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useSepararMesas } from "@/lib/admin/dados/consultas-mesas"
import type { Mesa } from "@/lib/admin/dados/tipos"
import {
  agruparMesas,
  type CartaoDeMesa,
  estadoDaMesa,
  tituloDoCartao,
} from "@/lib/admin/regras/mesas"
import { cn } from "@/lib/utils"
import { BotaoAcao } from "../acao-protegida"
import { JuntarMesas } from "../mesas/juntar-mesas"
import { Traco } from "../traco"

const UMA_COMANDA = 1

function detalheDoCartao({ principal }: CartaoDeMesa): string {
  if (principal.status === "livre") return "livre"
  const comandas = principal.pedidosAtivosIds?.length ?? UMA_COMANDA
  if (comandas > UMA_COMANDA) return `${comandas} comandas`
  return principal.clienteNome ?? "ocupada"
}

const temComanda = ({ principal }: CartaoDeMesa) => (principal.pedidosAtivosIds?.length ?? 0) > 0

/**
 * Botão da mesa do garçom: mostra a mesa escolhida e abre a janela com todas as mesas.
 * Juntar e separar ficam em cada mesa, aqui mesmo, e não dentro da comanda.
 */
export function EscolherMesa({
  mesas,
  mesaId,
  aoEscolher,
  filialId,
}: {
  mesas: Mesa[]
  mesaId: string | null
  aoEscolher: (mesaId: string) => void
  filialId?: string
}) {
  const [aberta, setAberta] = useState(false)
  const [juntando, setJuntando] = useState<string | null>(null)
  const separar = useSepararMesas(filialId)
  const cartoes = agruparMesas(mesas)
  const atual = cartoes.find(({ membros }) => membros.some((mesa) => mesa.id === mesaId)) ?? null

  return (
    <>
      <Dialog open={aberta} onOpenChange={setAberta}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            data-slot="select-trigger"
            className="w-full justify-between font-normal max-md:h-11"
          >
            <span className="flex min-w-0 items-center gap-2">
              {atual && <Traco tom={estadoDaMesa(atual.principal, undefined).tom} />}
              <span className="truncate">
                {atual
                  ? atual.principal.status === "ocupada" && atual.principal.clienteNome
                    ? `${tituloDoCartao(atual)} · ${atual.principal.clienteNome}`
                    : tituloDoCartao(atual)
                  : "Escolher a mesa"}
              </span>
            </span>
            <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </DialogTrigger>
        <DialogContent
          className="sm:max-w-2xl"
          onOpenAutoFocus={(evento) => {
            evento.preventDefault()
            const alvo = (evento.currentTarget as HTMLElement).querySelector<HTMLButtonElement>(
              "ul button",
            )
            alvo?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>Mesas</DialogTitle>
            <DialogDescription>
              Toque numa mesa para abrir. Para juntar ou separar, use o botão da própria mesa.
            </DialogDescription>
          </DialogHeader>
          <ul className="grid max-h-[60dvh] grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2 overflow-y-auto p-1">
            {cartoes.map((cartao) => {
              const titulo = tituloDoCartao(cartao)
              const juntas = cartao.membros.length > 1
              const estado = estadoDaMesa(cartao.principal, undefined)
              const detalhe = detalheDoCartao(cartao)
              return (
                <li
                  key={cartao.principal.id}
                  className={cn(
                    "flex flex-col rounded-xl border border-border bg-card",
                    cartao.principal.id === mesaId && "border-ring ring-2 ring-ring/15",
                  )}
                >
                  <button
                    type="button"
                    aria-label={`Abrir ${titulo}, ${detalhe}`}
                    onClick={() => {
                      aoEscolher(cartao.principal.id)
                      setAberta(false)
                    }}
                    className={cn(
                      "flex gap-1 px-3 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50",
                      "min-h-16 flex-col items-start rounded-t-xl",
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Traco tom={estado.tom} />
                      {titulo}
                    </span>
                    <span className="text-[13px] text-muted-foreground">{detalhe}</span>
                  </button>
                  <div className={"flex border-t border-border/70 p-1"}>
                    {juntas ? (
                      <Dica texto="Separar as mesas, só sem comanda aberta">
                        <span className="w-full">
                          <BotaoAcao
                            acao="editar"
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Separar ${titulo}`}
                            className="w-full justify-start"
                            disabled={temComanda(cartao) || separar.isPending}
                            onClick={() =>
                              separar.mutate(cartao.principal.grupoId as string, {
                                onSuccess: () => toast.success("Mesas separadas."),
                                onError: (erro) => toast.error(erro.message),
                              })
                            }
                          >
                            <Link2OffIcon data-icon="inline-start" />
                            Separar
                          </BotaoAcao>
                        </span>
                      </Dica>
                    ) : (
                      <BotaoAcao
                        acao="editar"
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Juntar a ${titulo}`}
                        className="w-full justify-start"
                        onClick={() => {
                          setAberta(false)
                          setJuntando(cartao.principal.id)
                        }}
                      >
                        <Link2Icon data-icon="inline-start" />
                        Juntar
                      </BotaoAcao>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </DialogContent>
      </Dialog>
      {juntando && (
        <JuntarMesas
          key={juntando}
          mesas={mesas}
          filialId={filialId}
          inicial={juntando}
          aberta
          aoMudar={(valor) => {
            if (!valor) setJuntando(null)
          }}
        />
      )}
    </>
  )
}
