"use client"

import { SearchIcon, SlidersHorizontalIcon } from "lucide-react"
import { useId, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useTelaGrande } from "@/hooks/use-tela-grande"
import {
  alternarValor,
  type CampoDeFiltro,
  quantosFiltrosAtivos,
  semFiltros,
  type ValoresDosFiltros,
  type VisaoDeFiltros,
} from "@/lib/admin/filtros/estado"
import { normalizar } from "@/lib/admin/regras/filtro-pedidos"
import { plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { VisoesDaLista } from "./visoes-da-lista"

const LIMITE_DE_OPCOES_SEM_BUSCA = 8

export type CampoDaSheet = CampoDeFiltro

const temOpcaoParaMostrar = (campo: CampoDaSheet, marcados: readonly string[]) =>
  campo.opcoes.some((opcao) => opcao.quantidade !== 0 || marcados.includes(opcao.valor))

function SecaoDoCampo({
  campo,
  marcados,
  aoAlternar,
}: {
  campo: CampoDaSheet
  marcados: readonly string[]
  aoAlternar: (valor: string) => void
}) {
  const id = useId()
  const [busca, setBusca] = useState("")
  const buscavel = campo.opcoes.length > LIMITE_DE_OPCOES_SEM_BUSCA
  const termo = normalizar(busca).trim()
  const visiveis = campo.opcoes.filter(
    (opcao) =>
      (marcados.includes(opcao.valor) || opcao.quantidade !== 0) &&
      (!termo || normalizar(opcao.rotulo).includes(termo)),
  )

  return (
    <fieldset aria-labelledby={`${id}-titulo`} className="flex flex-col gap-2">
      <legend className="sr-only">{campo.titulo}</legend>
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={`${id}-titulo`} className="text-sm font-medium">
          {campo.titulo}
        </h3>
        {marcados.length > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {plural(marcados.length, "escolhido", "escolhidos")}
          </span>
        )}
      </div>
      {buscavel && (
        <InputGroup className="h-9">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={`Buscar em ${campo.titulo}`}
            placeholder={`Buscar ${campo.titulo.toLowerCase()}`}
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </InputGroup>
      )}
      {visiveis.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">Nada encontrado.</p>
      ) : (
        <ul className="flex flex-col">
          {visiveis.map((opcao) => {
            const marcado = marcados.includes(opcao.valor)
            const texto = opcao.detalhe ? `${opcao.detalhe} ${opcao.rotulo}` : opcao.rotulo
            const nome = opcao.quantidade === undefined ? texto : `${texto}, ${opcao.quantidade}`
            const idDaOpcao = `${id}-${opcao.valor}`
            return (
              <li
                key={opcao.valor}
                className="flex min-h-10 items-center gap-3 rounded-md px-2 text-sm transition-colors hover:bg-muted/60"
              >
                <Checkbox
                  id={idDaOpcao}
                  checked={marcado}
                  aria-label={nome}
                  onCheckedChange={() => aoAlternar(opcao.valor)}
                />
                <label
                  htmlFor={idDaOpcao}
                  className={cn(
                    "flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-3",
                    marcado && "font-medium",
                  )}
                >
                  <span className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="truncate">{opcao.detalhe ?? opcao.rotulo}</span>
                    {opcao.detalhe && (
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {opcao.rotulo}
                      </span>
                    )}
                  </span>
                  {opcao.quantidade !== undefined && (
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {opcao.quantidade}
                    </span>
                  )}
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </fieldset>
  )
}

export function FiltrosDaLista({
  tela,
  campos,
  valores,
  aoMudar,
  resultados,
  rotuloResultados,
  visoesProntas = [],
  aberta: abertaDeFora,
  aoMudarAberta,
}: {
  tela: string
  campos: readonly CampoDaSheet[]
  valores: ValoresDosFiltros
  aoMudar: (valores: ValoresDosFiltros) => void
  resultados: number
  rotuloResultados: (quantos: number) => string
  visoesProntas?: readonly VisaoDeFiltros[]
  aberta?: boolean
  aoMudarAberta?: (aberta: boolean) => void
}) {
  const [abertaAqui, setAbertaAqui] = useState(false)
  const aberta = abertaDeFora ?? abertaAqui
  const setAberta = aoMudarAberta ?? setAbertaAqui
  const telaGrande = useTelaGrande()
  const ativos = quantosFiltrosAtivos(valores)

  return (
    <Sheet open={aberta} onOpenChange={setAberta}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="max-md:h-11"
          aria-label={ativos > 0 ? `Filtros, ${plural(ativos, "ativo", "ativos")}` : "Filtros"}
        >
          <SlidersHorizontalIcon data-icon="inline-start" />
          Filtros
          {ativos > 0 && (
            <Badge className="ml-0.5 h-5 min-w-5 rounded-full px-1.5 tabular-nums">{ativos}</Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent
        side={telaGrande ? "right" : "bottom"}
        overlayClassName="bg-black/10 supports-backdrop-filter:backdrop-blur-none"
        className="gap-0 data-[side=bottom]:max-h-[85dvh] data-[side=right]:w-full data-[side=right]:sm:max-w-sm"
      >
        <SheetHeader className="border-b border-border/70">
          <SheetTitle className="text-lg">Filtros</SheetTitle>
          <SheetDescription>A lista muda enquanto você escolhe.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4">
          <VisoesDaLista
            tela={tela}
            prontas={visoesProntas}
            valores={valores}
            aoAplicar={(novos) => aoMudar({ ...semFiltros(campos), ...novos })}
          />
          {campos
            .filter((campo) => temOpcaoParaMostrar(campo, valores[campo.id] ?? []))
            .map((campo) => (
              <SecaoDoCampo
                key={campo.id}
                campo={campo}
                marcados={valores[campo.id] ?? []}
                aoAlternar={(valor) => aoMudar(alternarValor(valores, campo.id, valor))}
              />
            ))}
        </div>
        <SheetFooter className="flex-row border-t border-border/70">
          <Button
            type="button"
            variant="ghost"
            disabled={ativos === 0}
            onClick={() => aoMudar(semFiltros(campos))}
          >
            Limpar tudo
          </Button>
          <Button type="button" className="flex-1" onClick={() => setAberta(false)}>
            Ver {rotuloResultados(resultados)}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
