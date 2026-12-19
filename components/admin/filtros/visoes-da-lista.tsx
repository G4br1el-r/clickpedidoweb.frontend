"use client"

import { BookmarkPlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  quantosFiltrosAtivos,
  type ValoresDosFiltros,
  type VisaoDeFiltros,
  visaoQueCombina,
} from "@/lib/admin/filtros/estado"
import { useVisoesSalvas, useVisoesSalvasCarregadas } from "@/lib/admin/filtros/visoes-salvas"
import { cn } from "@/lib/utils"

const SEM_VISOES: readonly VisaoDeFiltros[] = []

function BotaoDaVisao({
  visao,
  ativa,
  aoAplicar,
  aoExcluir,
}: {
  visao: VisaoDeFiltros
  ativa: boolean
  aoAplicar: () => void
  aoExcluir?: () => void
}) {
  return (
    <li
      className={cn(
        "flex items-center rounded-full border transition-colors",
        ativa ? "border-primary bg-primary/10 text-foreground" : "border-border",
      )}
    >
      <button
        type="button"
        aria-pressed={ativa}
        onClick={aoAplicar}
        className={cn(
          "min-h-8 cursor-pointer rounded-full px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          aoExcluir && "pr-1.5",
          ativa && "font-medium",
        )}
      >
        {visao.nome}
      </button>
      {aoExcluir && (
        <button
          type="button"
          aria-label={`Excluir a visão ${visao.nome}`}
          onClick={aoExcluir}
          className="mr-1 grid size-6 cursor-pointer place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </li>
  )
}

export function VisoesDaLista({
  tela,
  prontas,
  valores,
  aoAplicar,
}: {
  tela: string
  prontas: readonly VisaoDeFiltros[]
  valores: ValoresDosFiltros
  aoAplicar: (valores: ValoresDosFiltros) => void
}) {
  useVisoesSalvasCarregadas()
  const salvas = useVisoesSalvas((estado) => estado.porTela[tela] ?? SEM_VISOES)
  const salvar = useVisoesSalvas((estado) => estado.salvar)
  const excluir = useVisoesSalvas((estado) => estado.excluir)
  const [nomeando, setNomeando] = useState(false)
  const [nome, setNome] = useState("")
  const ativa = visaoQueCombina([...prontas, ...salvas], valores)

  const confirmar = () => {
    salvar(tela, nome, valores)
    setNome("")
    setNomeando(false)
  }

  return (
    <section aria-label="Visões" className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Visões</h3>
      {prontas.length + salvas.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {prontas.map((visao) => (
            <BotaoDaVisao
              key={visao.id}
              visao={visao}
              ativa={ativa === visao.id}
              aoAplicar={() => aoAplicar(visao.valores)}
            />
          ))}
          {salvas.map((visao) => (
            <BotaoDaVisao
              key={visao.id}
              visao={visao}
              ativa={ativa === visao.id}
              aoAplicar={() => aoAplicar(visao.valores)}
              aoExcluir={() => excluir(tela, visao.id)}
            />
          ))}
        </ul>
      )}
      {nomeando ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(evento) => {
            evento.preventDefault()
            confirmar()
          }}
        >
          <Input
            aria-label="Nome da visão"
            placeholder="Ex.: Entregas da noite"
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
            autoFocus
            className="h-9"
          />
          <Button type="submit" size="sm" disabled={!nome.trim()}>
            Salvar
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setNomeando(false)}>
            Cancelar
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start text-muted-foreground"
          disabled={quantosFiltrosAtivos(valores) === 0}
          onClick={() => setNomeando(true)}
        >
          <BookmarkPlusIcon data-icon="inline-start" />
          Salvar como visão
        </Button>
      )}
    </section>
  )
}
