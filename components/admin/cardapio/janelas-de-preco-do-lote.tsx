"use client"

import { type ReactNode, useState } from "react"
import { NumericFormat } from "react-number-format"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { Produto } from "@/lib/admin/dados/tipos"
import {
  type AjusteDePreco,
  precoAjustado,
  produtoEmOferta,
} from "@/lib/admin/regras/lote-cardapio"
import { emReais, plural } from "@/lib/formato"

const DESCONTO_MAXIMO = 99
const CASAS_DO_REAL = 2

function Exemplo({ nome, de, para }: { nome: string; de: number; para: number }) {
  return (
    <p className="text-sm text-muted-foreground tabular-nums">
      {`${nome}: de ${emReais(de)} para ${emReais(para)}`}
    </p>
  )
}

function Janela({
  aberta,
  aoMudar,
  titulo,
  descricao,
  confirmar,
  podeConfirmar,
  aoConfirmar,
  children,
}: {
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  titulo: string
  descricao: string
  confirmar: string
  podeConfirmar: boolean
  aoConfirmar: () => void
  children: ReactNode
}) {
  return (
    <Dialog open={aberta} onOpenChange={aoMudar}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault()
            if (!podeConfirmar) return
            aoConfirmar()
            aoMudar(false)
          }}
        >
          {children}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Voltar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!podeConfirmar}>
              {confirmar}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function JanelaDeAjusteDePreco({
  produtos,
  aberta,
  aoMudar,
  aoConfirmar,
}: {
  produtos: Produto[]
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  aoConfirmar: (ajuste: AjusteDePreco) => void
}) {
  const [direcao, setDirecao] = useState<AjusteDePreco["direcao"]>("aumentar")
  const [modo, setModo] = useState<AjusteDePreco["modo"]>("percentual")
  const [quanto, setQuanto] = useState<number | undefined>()
  const ajuste = quanto ? { direcao, modo, quanto } : null
  const zerados = ajuste
    ? produtos.filter((produto) => precoAjustado(produto.preco, ajuste) === null).length
    : 0
  const [primeiro] = produtos
  const exemplo = ajuste && primeiro ? precoAjustado(primeiro.preco, ajuste) : null
  const quantos = plural(produtos.length, "produto", "produtos")
  return (
    <Janela
      aberta={aberta}
      aoMudar={aoMudar}
      titulo={`Ajustar o preço de ${quantos}`}
      descricao="Cada preço muda a partir do valor de hoje e é arredondado para centavos."
      confirmar={`Aplicar em ${quantos}`}
      podeConfirmar={Boolean(ajuste) && zerados === 0}
      aoConfirmar={() => ajuste && aoConfirmar(ajuste)}
    >
      <div className="flex flex-wrap gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Aumentar ou diminuir"
          value={direcao}
          onValueChange={(valor) => valor && setDirecao(valor as AjusteDePreco["direcao"])}
        >
          <ToggleGroupItem value="aumentar">Aumentar</ToggleGroupItem>
          <ToggleGroupItem value="diminuir">Diminuir</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Porcentagem ou reais"
          value={modo}
          onValueChange={(valor) => valor && setModo(valor as AjusteDePreco["modo"])}
        >
          <ToggleGroupItem value="percentual">Em %</ToggleGroupItem>
          <ToggleGroupItem value="valor">Em reais</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ajuste-quanto">Quanto</Label>
        <NumericFormat
          id="ajuste-quanto"
          customInput={Input}
          inputMode="decimal"
          autoComplete="off"
          decimalSeparator=","
          thousandSeparator="."
          decimalScale={CASAS_DO_REAL}
          allowNegative={false}
          prefix={modo === "valor" ? "R$ " : undefined}
          suffix={modo === "percentual" ? "%" : undefined}
          value={quanto ?? ""}
          onValueChange={({ floatValue }) => setQuanto(floatValue)}
          className="tabular-nums sm:max-w-40"
        />
      </div>
      {primeiro && exemplo !== null && (
        <Exemplo nome={primeiro.nome} de={primeiro.preco} para={exemplo} />
      )}
      {zerados > 0 && (
        <p role="alert" className="text-sm text-destructive">
          {zerados === 1
            ? "1 produto ficaria com preço zerado ou negativo."
            : `${zerados} produtos ficariam com preço zerado ou negativo.`}
        </p>
      )}
    </Janela>
  )
}

export function JanelaDeOferta({
  produtos,
  aberta,
  aoMudar,
  aoConfirmar,
}: {
  produtos: Produto[]
  aberta: boolean
  aoMudar: (aberta: boolean) => void
  aoConfirmar: (percentual: number) => void
}) {
  const [desconto, setDesconto] = useState<number | undefined>()
  const valido = desconto !== undefined && desconto > 0 && desconto <= DESCONTO_MAXIMO
  const [primeiro] = produtos
  const exemplo = valido && primeiro ? produtoEmOferta(primeiro, desconto) : null
  const quantos = plural(produtos.length, "produto", "produtos")
  return (
    <Janela
      aberta={aberta}
      aoMudar={aoMudar}
      titulo={`Colocar ${quantos} em oferta`}
      descricao="O preço de hoje vira o preço “de”, riscado no cardápio, e o desconto vale sobre ele."
      confirmar="Colocar em oferta"
      podeConfirmar={valido}
      aoConfirmar={() => valido && aoConfirmar(desconto)}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="oferta-desconto">Desconto</Label>
        <NumericFormat
          id="oferta-desconto"
          customInput={Input}
          inputMode="numeric"
          autoComplete="off"
          decimalScale={0}
          allowNegative={false}
          suffix="%"
          isAllowed={({ floatValue }) => floatValue === undefined || floatValue <= DESCONTO_MAXIMO}
          value={desconto ?? ""}
          onValueChange={({ floatValue }) => setDesconto(floatValue)}
          className="tabular-nums sm:max-w-40"
        />
      </div>
      {primeiro && exemplo && (
        <Exemplo
          nome={primeiro.nome}
          de={exemplo.precoOriginal ?? primeiro.preco}
          para={exemplo.preco}
        />
      )}
    </Janela>
  )
}
