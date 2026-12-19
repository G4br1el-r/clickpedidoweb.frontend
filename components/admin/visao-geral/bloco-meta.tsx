"use client"

import { useId, useState } from "react"
import { NumericFormat } from "react-number-format"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useMetas } from "@/lib/admin/metas"
import type { SituacaoMeta } from "@/lib/admin/regras/dashboard/metas"
import type { Filial } from "@/lib/filiais/tipos"
import { emReais } from "@/lib/formato"
import { BotaoAcao } from "../acao-protegida"
import { Indicador, Regua } from "../regua"
import { Numero } from "./numero"

function FormularioMeta({
  inicial,
  aoSalvar,
  aoCancelar,
}: {
  inicial?: number
  aoSalvar: (faturamento: number) => void
  aoCancelar: () => void
}) {
  const [valor, setValor] = useState<number | undefined>(inicial)
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(evento) => {
        evento.preventDefault()
        if (valor && valor > 0) aoSalvar(valor)
      }}
    >
      <NumericFormat
        customInput={Input}
        aria-label="Faturamento do mês"
        inputMode="decimal"
        prefix="R$ "
        decimalSeparator=","
        thousandSeparator="."
        decimalScale={2}
        value={valor ?? ""}
        onValueChange={({ floatValue }) => setValor(floatValue)}
        onFocus={(evento: React.FocusEvent<HTMLInputElement>) => evento.target.select()}
        className="h-9 w-44 tabular-nums"
        autoFocus
      />
      <Button type="submit" size="sm">
        Salvar meta
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={aoCancelar}>
        Cancelar
      </Button>
    </form>
  )
}

function EscolherFilial({ filiais }: { filiais: Pick<Filial, "id" | "nome">[] }) {
  const escolher = useFilialAtual((estado) => estado.escolher)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="max-md:min-h-11">
          Escolher filial
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {filiais.map((filial) => (
          <DropdownMenuItem
            key={filial.id}
            className="min-h-11 md:min-h-8"
            onSelect={() => escolher(filial.id)}
          >
            {filial.nome}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function BlocoMeta({
  chave,
  situacao,
  somenteLeitura = false,
  filiais = [],
}: {
  chave?: string
  situacao: SituacaoMeta | null
  somenteLeitura?: boolean
  filiais?: Pick<Filial, "id" | "nome">[]
}) {
  const id = useId()
  const definir = useMetas((estado) => estado.definir)
  const apagar = useMetas((estado) => estado.apagar)
  const [editando, setEditando] = useState(false)

  return (
    <section id="meta" aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-[15px] font-semibold tracking-[-0.01em]">
        Meta do mês
      </h2>
      {editando && !somenteLeitura ? (
        <FormularioMeta
          inicial={situacao?.mes.meta}
          aoSalvar={(faturamento) => {
            if (chave) definir(chave, { faturamento, pedidos: null })
            setEditando(false)
          }}
          aoCancelar={() => setEditando(false)}
        />
      ) : situacao ? (
        <>
          <Regua>
            <Indicador
              rotulo="Vendido no mês"
              detalhe={
                <span className="flex flex-col gap-2">
                  {`de ${emReais(situacao.mes.meta)} · ${Math.floor(situacao.mes.percentual)}%`}
                  <Progress
                    className="h-1.5"
                    value={Math.min(100, situacao.mes.percentual)}
                    aria-label={`${Math.floor(situacao.mes.percentual)}% da meta do mês`}
                  />
                </span>
              }
            >
              <Numero valor={situacao.mes.realizado} moeda />
            </Indicador>
            <Indicador
              rotulo="Meta de hoje"
              detalhe={`Vendido hoje: ${emReais(situacao.hoje.realizado)}`}
            >
              <Numero valor={situacao.hoje.meta} moeda />
            </Indicador>
            <Indicador
              rotulo="Projeção do mês"
              detalhe={
                situacao.projecao === null
                  ? "A partir do 3º dia de funcionamento"
                  : "No ritmo dos dias abertos"
              }
            >
              {situacao.projecao === null ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                <Numero valor={situacao.projecao} moeda />
              )}
            </Indicador>
            <Indicador rotulo="Falta para a meta">
              <Numero valor={Math.max(0, situacao.mes.meta - situacao.mes.realizado)} moeda />
            </Indicador>
          </Regua>
          {somenteLeitura ? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
              Soma das metas de cada filial
              {filiais.length > 0 && <EscolherFilial filiais={filiais} />}
            </p>
          ) : (
            <div className="flex gap-2">
              <BotaoAcao acao="editar" size="sm" variant="ghost" onClick={() => setEditando(true)}>
                Mudar meta
              </BotaoAcao>
              <BotaoAcao
                acao="excluir"
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (chave) apagar(chave)
                }}
              >
                Apagar meta
              </BotaoAcao>
            </div>
          )}
        </>
      ) : somenteLeitura ? (
        <div className="flex flex-wrap items-center gap-3 border-y border-border/70 py-4 text-sm text-muted-foreground">
          Escolha uma filial para definir a meta do mês dela
          {filiais.length > 0 && <EscolherFilial filiais={filiais} />}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 border-y border-border/70 py-4 text-sm">
          <span className="text-muted-foreground">
            Defina a meta do mês para acompanhar o ritmo
          </span>
          <BotaoAcao acao="editar" size="sm" variant="outline" onClick={() => setEditando(true)}>
            Definir meta
          </BotaoAcao>
        </div>
      )}
    </section>
  )
}
