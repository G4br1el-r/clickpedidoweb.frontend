"use client"

import { MinusIcon, PlusIcon } from "lucide-react"
import { type ReactNode, useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  useAbrirComanda,
  useDividirComanda,
  useJuntarComandas,
  useRenomearComanda,
} from "@/lib/admin/dados/consultas-mesas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { emReais } from "@/lib/formato"
import { BotaoCarregando } from "../movimento/botao-carregando"

const LIMITE_NOME_DA_COMANDA = 40
const MINIMO_DE_COMANDAS = 2
const NADA = 0

export type ComandaDaLista = { id: number; nome: string }

function JanelaComNome({
  aberta,
  aoMudar,
  titulo,
  descricao,
  rotuloDoBotao,
  valorInicial = "",
  carregando,
  aoConfirmar,
}: {
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  titulo: string
  descricao: string
  rotuloDoBotao: string
  valorInicial?: string
  carregando: boolean
  aoConfirmar: (nome: string) => void
}) {
  const [nome, setNome] = useState(valorInicial)
  useEffect(() => {
    if (aberta) setNome(valorInicial)
  }, [aberta, valorInicial])
  return (
    <Dialog open={aberta} onOpenChange={aoMudar}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault()
            aoConfirmar(nome)
          }}
        >
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
            <DialogDescription>{descricao}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="nome-da-comanda">Nome da comanda</FieldLabel>
            <Input
              id="nome-da-comanda"
              maxLength={LIMITE_NOME_DA_COMANDA}
              placeholder="Casal A, Aniversário…"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
            />
          </Field>
          <DialogFooter>
            <BotaoCarregando
              acao="editar"
              type="submit"
              className="h-11 w-full"
              carregando={carregando}
              rotuloCarregando={rotuloDoBotao}
            >
              {rotuloDoBotao}
            </BotaoCarregando>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function NovaComanda({
  mesaId,
  filialId,
  aberta,
  aoMudar,
  aoAbrir,
}: {
  mesaId: string
  filialId: string | undefined
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  aoAbrir: (pedido: Pedido) => void
}) {
  const abrir = useAbrirComanda(filialId)
  return (
    <JanelaComNome
      aberta={aberta}
      aoMudar={aoMudar}
      titulo="Nova comanda"
      descricao="A comanda abre vazia. Em branco, ela ganha o próximo número."
      rotuloDoBotao="Abrir comanda"
      carregando={abrir.isPending}
      aoConfirmar={(nome) =>
        abrir.mutate(
          { mesaId, ...(nome.trim() ? { nome } : {}) },
          {
            onSuccess: (pedido) => {
              aoAbrir(pedido)
              aoMudar(false)
            },
            onError: (erro) => toast.error(erro.message),
          },
        )
      }
    />
  )
}

export function RenomearComanda({
  comanda,
  filialId,
  aberta,
  aoMudar,
}: {
  comanda: ComandaDaLista
  filialId: string | undefined
  aberta: boolean
  aoMudar: (aberta: boolean) => void
}) {
  const renomear = useRenomearComanda(filialId)
  return (
    <JanelaComNome
      aberta={aberta}
      aoMudar={aoMudar}
      titulo="Renomear comanda"
      descricao="Em branco, volta ao nome automático."
      rotuloDoBotao="Salvar nome"
      valorInicial={comanda.nome}
      carregando={renomear.isPending}
      aoConfirmar={(nome) =>
        renomear.mutate(
          { pedidoId: comanda.id, nome },
          { onSuccess: () => aoMudar(false), onError: (erro) => toast.error(erro.message) },
        )
      }
    />
  )
}

export function JuntarComandas({
  comandas,
  filialId,
  aberta,
  aoMudar,
  aoJuntar,
}: {
  comandas: ComandaDaLista[]
  filialId: string | undefined
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  aoJuntar: (pedido: Pedido) => void
}) {
  const [escolhidas, setEscolhidas] = useState<number[]>([])
  const [nome, setNome] = useState("")
  const juntar = useJuntarComandas(filialId)
  const pronto = escolhidas.length >= MINIMO_DE_COMANDAS
  return (
    <Dialog open={aberta} onOpenChange={aoMudar}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Juntar comandas</DialogTitle>
          <DialogDescription>
            Marque as comandas que viram uma só. As outras ficam como estão.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          {comandas.map((comanda) => (
            <li key={comanda.id}>
              <Label
                htmlFor={`juntar-comanda-${comanda.id}`}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-[[data-state=checked]]:bg-muted"
              >
                <Checkbox
                  id={`juntar-comanda-${comanda.id}`}
                  aria-label={comanda.nome}
                  checked={escolhidas.includes(comanda.id)}
                  onCheckedChange={(marcada) =>
                    setEscolhidas((atuais) =>
                      marcada === true
                        ? [...atuais, comanda.id]
                        : atuais.filter((id) => id !== comanda.id),
                    )
                  }
                />
                {comanda.nome}
              </Label>
            </li>
          ))}
        </ul>
        <Field>
          <FieldLabel htmlFor="nome-da-comanda-juntada">Nome da comanda (opcional)</FieldLabel>
          <Input
            id="nome-da-comanda-juntada"
            maxLength={LIMITE_NOME_DA_COMANDA}
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
          />
        </Field>
        <DialogFooter>
          <BotaoCarregando
            acao="editar"
            type="button"
            className="h-11 w-full"
            disabled={!pronto}
            carregando={juntar.isPending}
            rotuloCarregando="Juntando as comandas"
            onClick={() =>
              juntar.mutate(
                { pedidoIds: escolhidas, ...(nome.trim() ? { nome } : {}) },
                {
                  onSuccess: (pedido) => {
                    aoJuntar(pedido)
                    setEscolhidas([])
                    setNome("")
                    aoMudar(false)
                  },
                  onError: (erro) => toast.error(erro.message),
                },
              )
            }
          >
            {pronto ? `Juntar ${escolhidas.length} comandas` : "Juntar comandas"}
          </BotaoCarregando>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DividirComanda({
  pedido,
  filialId,
  aberta,
  aoMudar,
  aoDividir,
}: {
  pedido: Pedido
  filialId: string | undefined
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  aoDividir: (nova: Pedido) => void
}) {
  const [levar, setLevar] = useState<Record<string, number>>({})
  const [nome, setNome] = useState("")
  const dividir = useDividirComanda(filialId)
  const escolhidos = Object.entries(levar)
    .filter(([, quantidade]) => quantidade > NADA)
    .map(([itemId, quantidade]) => ({ itemId, quantidade }))
  const levaTudo = pedido.itens.every((item) => (levar[item.id] ?? NADA) >= item.quantidade)
  const mudar = (itemId: string, passo: number, maximo: number) =>
    setLevar((atual) => ({
      ...atual,
      [itemId]: Math.min(maximo, Math.max(NADA, (atual[itemId] ?? NADA) + passo)),
    }))

  return (
    <Dialog open={aberta} onOpenChange={aoMudar}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Dividir comanda</DialogTitle>
          <DialogDescription>
            Escolha quanto de cada item vai para a comanda nova.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-72 flex-col divide-y divide-border/70 overflow-y-auto">
          {pedido.itens.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.nome}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {emReais(item.precoUnitario)} · tem {item.quantidade}
                </span>
              </span>
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                className="max-md:size-11"
                aria-label={`Menos um ${item.nome}`}
                disabled={(levar[item.id] ?? NADA) === NADA}
                onClick={() => mudar(item.id, -1, item.quantidade)}
              >
                <MinusIcon />
              </Button>
              <span className="w-6 text-center font-medium tabular-nums">
                {levar[item.id] ?? NADA}
              </span>
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                className="max-md:size-11"
                aria-label={`Mais um ${item.nome}`}
                disabled={(levar[item.id] ?? NADA) >= item.quantidade}
                onClick={() => mudar(item.id, 1, item.quantidade)}
              >
                <PlusIcon />
              </Button>
            </li>
          ))}
        </ul>
        {levaTudo && (
          <p role="alert" className="text-sm text-destructive">
            Deixe pelo menos um item na comanda de origem.
          </p>
        )}
        <Field>
          <FieldLabel htmlFor="nome-da-comanda-nova">Nome da comanda nova (opcional)</FieldLabel>
          <Input
            id="nome-da-comanda-nova"
            maxLength={LIMITE_NOME_DA_COMANDA}
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
          />
        </Field>
        <DialogFooter>
          <BotaoCarregando
            acao="editar"
            type="button"
            className="h-11 w-full"
            disabled={escolhidos.length === NADA || levaTudo}
            carregando={dividir.isPending}
            rotuloCarregando="Dividindo a comanda"
            onClick={() =>
              dividir.mutate(
                { pedidoId: pedido.id, escolhidos, ...(nome.trim() ? { nome } : {}) },
                {
                  onSuccess: ({ nova }) => {
                    aoDividir(nova)
                    setLevar({})
                    setNome("")
                    aoMudar(false)
                  },
                  onError: (erro) => toast.error(erro.message),
                },
              )
            }
          >
            Dividir
          </BotaoCarregando>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function BarraDeComandas({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-b border-border/70 px-4 py-3">{children}</div>
}
