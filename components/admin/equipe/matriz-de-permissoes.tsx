"use client"

import NumberFlow from "@number-flow/react"
import { LockIcon, LockOpenIcon } from "lucide-react"
import { type FocusEvent, type KeyboardEvent, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { type GrupoDeAcesso, TELAS_DE_ACESSO, type TelaCatalogada } from "@/lib/acesso/catalogo"
import { type Celula, vizinhaDaCelula } from "@/lib/acesso/grade"
import {
  acaoDisponivel,
  alternarAcao,
  alternarGrupo,
  grupoCompleto,
  resumoDoGrupo,
} from "@/lib/acesso/matriz"
import { pode } from "@/lib/acesso/permissoes"
import type { Acao, Permissoes } from "@/lib/acesso/tipos"
import { cn } from "@/lib/utils"
import { RotuloQueTroca } from "../rotulo-que-troca"
import { CelulaDePermissao } from "./celula-de-permissao"

const ACOES: readonly { acao: Acao; titulo: string }[] = [
  { acao: "ver", titulo: "Ver" },
  { acao: "criar", titulo: "Criar" },
  { acao: "editar", titulo: "Editar" },
  { acao: "excluir", titulo: "Excluir" },
]

const GRUPOS: readonly GrupoDeAcesso[] = ["Telas", "Configurações", "Abas do dashboard"]
const TECLAS_DE_NAVEGACAO = new Set([
  "ArrowRight",
  "ArrowLeft",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
])
const COLUNA_DE_ACAO = "w-10 sm:w-16"

type LinhaDaMatriz = { tela: TelaCatalogada; linha: number }

const LINHAS_POR_GRUPO: ReadonlyMap<GrupoDeAcesso, LinhaDaMatriz[]> = (() => {
  const mapa = new Map<GrupoDeAcesso, LinhaDaMatriz[]>()
  let linha = 0
  for (const grupo of GRUPOS) {
    const doGrupo = TELAS_DE_ACESSO.filter((tela) => tela.grupo === grupo)
    mapa.set(
      grupo,
      doGrupo.map((tela) => ({ tela, linha: linha++ })),
    )
  }
  return mapa
})()

const TODAS_AS_LINHAS = [...LINHAS_POR_GRUPO.values()].flat()

function celulasHabilitadas(valor: Permissoes, somenteLeitura: boolean): Celula[] {
  if (somenteLeitura) return []
  return TODAS_AS_LINHAS.flatMap(({ tela, linha }) =>
    ACOES.flatMap(({ acao }, coluna) =>
      tela.acoes.includes(acao) && acaoDisponivel(valor, tela.id, acao) ? [{ linha, coluna }] : [],
    ),
  )
}

const mesmaCelula = (a: Celula | null, b: Celula) => a?.linha === b.linha && a.coluna === b.coluna

export function MatrizDePermissoes({
  valor,
  aoMudar,
  somenteLeitura = false,
}: {
  valor: Permissoes
  aoMudar: (permissoes: Permissoes) => void
  somenteLeitura?: boolean
}) {
  const grade = useRef<HTMLTableElement>(null)
  const [foco, setFoco] = useState<Celula | null>(null)
  const habilitadas = useMemo(
    () => celulasHabilitadas(valor, somenteLeitura),
    [valor, somenteLeitura],
  )
  const naSequencia =
    habilitadas.find((celula) => mesmaCelula(foco, celula)) ?? habilitadas[0] ?? null

  const aoFocar = (evento: FocusEvent<HTMLTableElement>) => {
    const celula = (evento.target as HTMLElement).closest<HTMLElement>("[data-celula]")
    if (celula)
      setFoco({ linha: Number(celula.dataset.linha), coluna: Number(celula.dataset.coluna) })
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLTableElement>) => {
    const celula = (evento.target as HTMLElement).closest<HTMLElement>("[data-celula]")
    if (!celula || !TECLAS_DE_NAVEGACAO.has(evento.key)) return
    evento.preventDefault()
    const proxima = vizinhaDaCelula(
      habilitadas,
      { linha: Number(celula.dataset.linha), coluna: Number(celula.dataset.coluna) },
      evento.key,
    )
    if (!proxima) return
    grade.current
      ?.querySelector<HTMLElement>(
        `[data-celula][data-linha="${proxima.linha}"][data-coluna="${proxima.coluna}"]`,
      )
      ?.focus()
  }

  return (
    <table
      ref={grade}
      aria-label="Permissões"
      onFocus={aoFocar}
      onKeyDown={aoTeclar}
      className="w-full table-fixed border-collapse text-sm"
    >
      <thead>
        <tr className="border-b border-border/70 text-xs font-medium text-muted-foreground sm:text-[13px]">
          <th scope="col" className="px-3 py-2 text-left font-medium">
            Tela
          </th>
          {ACOES.map(({ acao, titulo }) => (
            <th
              key={acao}
              scope="col"
              className={cn("px-0 py-2 text-center font-medium", COLUNA_DE_ACAO)}
            >
              {titulo}
            </th>
          ))}
        </tr>
      </thead>
      {GRUPOS.map((grupo) => (
        <GrupoDaMatriz
          key={grupo}
          grupo={grupo}
          valor={valor}
          aoMudar={aoMudar}
          somenteLeitura={somenteLeitura}
          naSequencia={naSequencia}
        />
      ))}
    </table>
  )
}

function GrupoDaMatriz({
  grupo,
  valor,
  aoMudar,
  somenteLeitura,
  naSequencia,
}: {
  grupo: GrupoDeAcesso
  valor: Permissoes
  aoMudar: (permissoes: Permissoes) => void
  somenteLeitura: boolean
  naSequencia: Celula | null
}) {
  const { liberadas, total } = resumoDoGrupo(valor, grupo)
  const completo = grupoCompleto(valor, grupo)

  return (
    <tbody>
      <tr className="border-b border-border/70 bg-foreground/[0.04]">
        <th scope="row" colSpan={2} className="px-3 py-1.5 text-left align-middle font-normal">
          <span className="block text-[13px] font-semibold">{grupo}</span>
          <span aria-hidden="true" className="block text-xs text-muted-foreground tabular-nums">
            <NumberFlow value={liberadas} /> de {total} liberadas
          </span>
        </th>
        <td colSpan={3} className="px-1 py-1 text-right align-middle">
          <span role="status" data-testid={`resumo-${grupo}`} className="sr-only">
            {`${liberadas} de ${total} liberadas`}
          </span>
          {!somenteLeitura && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={completo ? `Limpar ${grupo}` : `Marcar tudo em ${grupo}`}
              className="max-md:h-11"
              onClick={() => aoMudar(alternarGrupo(valor, grupo))}
            >
              <RotuloQueTroca
                mostrarPrimeiro={!completo}
                primeiro="Marcar tudo"
                segundo="Limpar"
                className="justify-items-center"
              />
            </Button>
          )}
        </td>
      </tr>
      {(LINHAS_POR_GRUPO.get(grupo) ?? []).map(({ tela, linha }) => (
        <LinhaDaTela
          key={tela.id}
          tela={tela}
          linha={linha}
          valor={valor}
          aoMudar={aoMudar}
          somenteLeitura={somenteLeitura}
          naSequencia={naSequencia}
        />
      ))}
    </tbody>
  )
}

function LinhaDaTela({
  tela,
  linha,
  valor,
  aoMudar,
  somenteLeitura,
  naSequencia,
}: {
  tela: TelaCatalogada
  linha: number
  valor: Permissoes
  aoMudar: (permissoes: Permissoes) => void
  somenteLeitura: boolean
  naSequencia: Celula | null
}) {
  const liberada = pode(valor, tela.id, "ver")

  return (
    <tr
      data-liberada={liberada}
      className="border-b border-border/70 transition-colors duration-150 hover:bg-foreground/[0.025]"
    >
      <th
        scope="row"
        className={cn(
          "relative px-3 py-2 text-left align-middle font-medium transition-colors duration-200 ease-saida motion-reduce:transition-none",
          liberada ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <span
          aria-hidden="true"
          data-traco=""
          className={cn(
            "absolute inset-y-1.5 left-0 w-[3px] origin-center rounded-full bg-(--tom-pronto) transition-[scale,opacity] duration-200 ease-saida motion-reduce:transition-none",
            liberada ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0",
          )}
        />
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="relative hidden size-3.5 shrink-0 place-content-center sm:grid"
          >
            <LockOpenIcon
              className={cn(
                "col-start-1 row-start-1 size-3.5 transition-[opacity,scale] duration-200 ease-saida motion-reduce:transition-none",
                liberada ? "scale-100 opacity-100" : "scale-75 opacity-0",
              )}
            />
            <LockIcon
              className={cn(
                "col-start-1 row-start-1 size-3.5 transition-[opacity,scale] duration-200 ease-saida motion-reduce:transition-none",
                liberada ? "scale-75 opacity-0" : "scale-100 opacity-100",
              )}
            />
          </span>
          <span className="min-w-0 text-[13px] leading-tight sm:text-sm">{tela.titulo}</span>
        </span>
      </th>
      {ACOES.map(({ acao }, coluna) => {
        const existe = tela.acoes.includes(acao)
        const disponivel = acaoDisponivel(valor, tela.id, acao)
        const ativa = existe && disponivel
        const celula = { linha, coluna }
        return (
          <td key={acao} className="h-11 p-0 text-center align-middle sm:h-10">
            <span className="relative mx-auto grid size-5 place-content-center">
              {existe && (
                <CelulaDePermissao
                  aria-label={`${tela.titulo}: ${acao}`}
                  data-celula=""
                  data-linha={linha}
                  data-coluna={coluna}
                  perigo={acao === "excluir"}
                  checked={pode(valor, tela.id, acao)}
                  disabled={somenteLeitura || !disponivel}
                  tabIndex={ativa && mesmaCelula(naSequencia, celula) ? 0 : -1}
                  onCheckedChange={() => aoMudar(alternarAcao(valor, tela.id, acao))}
                  className={cn(
                    !disponivel && "pointer-events-none scale-75 opacity-0",
                    somenteLeitura && disponivel && "opacity-60",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute text-muted-foreground transition-opacity duration-150 ease-saida motion-reduce:transition-none",
                  ativa ? "opacity-0" : "opacity-100",
                )}
              >
                —
              </span>
            </span>
          </td>
        )
      })}
    </tr>
  )
}
