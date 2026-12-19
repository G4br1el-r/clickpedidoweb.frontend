"use client"

import NumberFlow from "@number-flow/react"
import { ArmchairIcon } from "lucide-react"
import { AnimatePresence, useReducedMotion } from "motion/react"
import { useState } from "react"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useAgora } from "@/hooks/use-agora"
import { useFila } from "@/lib/admin/dados/consultas"
import { useMesas } from "@/lib/admin/dados/consultas-mesas"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { Mesa, Pedido } from "@/lib/admin/dados/tipos"
import { rotuloDoGrupo } from "@/lib/admin/regras/comandas"
import { agruparMesas, type CartaoDeMesa, estadoDaMesa } from "@/lib/admin/regras/mesas"
import { temModulo } from "@/lib/admin/segmentos-painel"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import type { Filial } from "@/lib/filiais/tipos"
import { emReais, formatoMoeda, plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { RadarAoVivo } from "../entrega/atualizando"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { BlocoEntrando, ItemEntrando } from "../movimento/entrada-admin"
import { Traco } from "../traco"
import { ComandaMesa } from "./comanda-mesa"
import { EsqueletoMesas, GRADE_DE_MESAS } from "./esqueleto-mesas"
import { JuntarMesas } from "./juntar-mesas"
import { NovaMesa } from "./nova-mesa"

/** "25 min" ou "1 h 05". */
function tempoDesde(inicio: string, agora: Date) {
  const minutos = Math.max(0, Math.floor((agora.getTime() - Date.parse(inicio)) / 60_000))
  if (minutos < 60) return `${minutos} min`
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, "0")}`
}

const nomePadrao = (mesa: Mesa) => mesa.nome === `Mesa ${String(mesa.numero).padStart(2, "0")}`

function CartaoMesa({
  cartao: { principal: mesa, membros },
  comandas,
  agora,
  aoAbrir,
}: {
  cartao: CartaoDeMesa
  comandas: Pedido[]
  agora: Date | null
  aoAbrir: () => void
}) {
  const ocupada = mesa.status === "ocupada"
  const estado = estadoDaMesa(mesa, comandas)
  const [comanda] = comandas
  const juntas = membros.length > 1
  const titulo = juntas
    ? `Mesas ${rotuloDoGrupo(membros.map((item) => item.numero))}`
    : `Mesa ${mesa.numero}`
  const total = comandas.reduce((soma, atual) => soma + atual.total, 0)
  const itens = comandas.reduce(
    (soma, atual) => soma + atual.itens.reduce((parcial, item) => parcial + item.quantidade, 0),
    0,
  )
  return (
    <button
      type="button"
      onClick={aoAbrir}
      aria-labelledby={`mesa-${chaveDaLinha(mesa)}`}
      aria-describedby={`mesa-${chaveDaLinha(mesa)}-detalhes`}
      className={cn(
        "flex h-full min-h-32 w-full cursor-pointer flex-col gap-1.5 rounded-xl p-3 text-left outline-none",
        "transition-[transform,box-shadow,background-color] duration-150 ease-saida active:scale-[0.98] motion-reduce:transition-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        ocupada
          ? "bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-border/80 hover:ring-foreground/25"
          : "bg-foreground/[0.03] hover:bg-foreground/[0.06]",
      )}
    >
      <span className="flex items-center gap-2">
        <span id={`mesa-${chaveDaLinha(mesa)}`} className="text-[15px] font-semibold">
          {titulo}
        </span>
        <span
          className={cn(
            "ml-auto flex items-center gap-1.5 text-xs font-medium",
            !ocupada && "text-muted-foreground",
          )}
        >
          <Traco tom={estado.tom} />
          {estado.rotulo}
        </span>
      </span>
      <span id={`mesa-${chaveDaLinha(mesa)}-detalhes`} className="sr-only">
        {[estado.rotulo, mesa.clienteNome, comanda ? emReais(total) : null]
          .filter(Boolean)
          .join(", ")}
      </span>
      {!juntas && !nomePadrao(mesa) && (
        <span className="-mt-1 truncate text-xs text-muted-foreground">{mesa.nome}</span>
      )}
      {ocupada ? (
        <>
          <span className="truncate text-sm font-medium">
            {comandas.length > 1
              ? plural(comandas.length, "comanda", "comandas")
              : mesa.clienteNome}
          </span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums">
            {mesa.ocupadaEm && agora && <span>{tempoDesde(mesa.ocupadaEm, agora)}</span>}
            {mesa.ocupadaEm && agora && comanda?.mesa?.garcom && <span aria-hidden="true">·</span>}
            {comanda?.mesa?.garcom && <span>Garçom {comanda.mesa.garcom}</span>}
          </span>
          {comanda && (
            <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-border/70 pt-2">
              <span className="text-xs text-muted-foreground">
                {plural(itens, "item", "itens")}
              </span>
              <NumberFlow
                value={total}
                locales="pt-BR"
                format={formatoMoeda}
                className="text-[15px] font-semibold tabular-nums"
              />
            </span>
          )}
        </>
      ) : (
        <span className="mt-auto text-xs text-muted-foreground">Toque para ver</span>
      )}
    </button>
  )
}

function GradeDeMesas({
  rotulo,
  mesas,
  comandasDa,
  agora,
  semMovimento,
  aoAbrir,
}: {
  rotulo: string
  mesas: Mesa[]
  comandasDa: (mesa: Mesa) => Pedido[]
  agora: Date | null
  semMovimento: boolean
  aoAbrir: (mesa: Mesa) => void
}) {
  return (
    <ul aria-label={rotulo} className={GRADE_DE_MESAS}>
      {/* As mesas entram em sequência na primeira vez; mesa criada ou excluída entra e sai. */}
      <AnimatePresence>
        {agruparMesas(mesas).map((cartao, indice) => (
          <ItemEntrando
            key={chaveDaLinha(cartao.principal)}
            como="li"
            indice={indice}
            layout={semMovimento ? false : "position"}
          >
            <CartaoMesa
              cartao={cartao}
              comandas={comandasDa(cartao.principal)}
              agora={agora}
              aoAbrir={() => aoAbrir(cartao.principal)}
            />
          </ItemEntrando>
        ))}
      </AnimatePresence>
    </ul>
  )
}

function GrupoDaFilial({
  filial,
  ...grade
}: { filial: Filial } & Omit<Parameters<typeof GradeDeMesas>[0], "rotulo">) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">{filial.nome}</h2>
      {grade.mesas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma mesa nesta filial.</p>
      ) : (
        <GradeDeMesas rotulo={`Mesas de ${filial.nome}`} {...grade} />
      )}
    </section>
  )
}

/** Mesas do salão: grade de livres e ocupadas e a comanda de cada uma. */
export function PaginaMesas() {
  const { escopo } = useEscopoDoAdmin()
  const {
    data: todas,
    isFetching: sincronizandoMesas,
    isError: mesasFalharam,
    refetch: recarregarMesas,
  } = useMesas()
  const { data: fila, isFetching: sincronizandoFila } = useFila()
  const semMovimento = useReducedMotion() ?? false
  const agora = useAgora(30_000)
  const [abertaChave, setAbertaChave] = useState<string | null>(null)

  const filiaisDasMesas = escopo.consolidado
    ? escopo.emEscopo.filter((filial) => temModulo(filial.segmento, "mesas"))
    : escopo.emEscopo
  const mesas = todas?.filter((mesa) =>
    filiaisDasMesas.some((filial) => filial.id === mesa.filialId),
  )
  const comandas = new Map(
    (fila ?? []).filter((pedido) => pedido.tipo === "mesa").map((p) => [chaveDaLinha(p), p]),
  )
  const comandasDa = (mesa: Mesa) =>
    (mesa.pedidosAtivosIds ?? (mesa.pedidoAtivoId ? [mesa.pedidoAtivoId] : []))
      .map((id) => comandas.get(chaveDaLinha({ id, filialId: mesa.filialId })))
      .filter((comanda) => comanda !== undefined)
  const ocupadas = mesas?.filter((mesa) => mesa.status === "ocupada").length ?? 0
  const naCozinha =
    mesas?.filter((mesa) => estadoDaMesa(mesa, comandasDa(mesa)).tom === "preparo").length ?? 0
  const aberta = mesas?.find((mesa) => chaveDaLinha(mesa) === abertaChave) ?? null
  const abrir = (mesa: Mesa) => setAbertaChave(chaveDaLinha(mesa))

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Mesas"
        vivo
        resumo={
          mesas
            ? [
                plural(ocupadas, "ocupada", "ocupadas"),
                plural(mesas.length - ocupadas, "livre", "livres"),
                naCozinha > 0 ? `${naCozinha} com rodada na cozinha` : null,
              ]
                .filter(Boolean)
                .join(" · ")
            : "Carregando as mesas…"
        }
        acoes={
          <>
            {/* Ao vivo: as mesas e as comandas conferem com o servidor de tempos em tempos. */}
            <RadarAoVivo
              ativo={Boolean(mesas) && (sincronizandoMesas || sincronizandoFila)}
              rotulo="Sincronizando as mesas"
            />
            {!escopo.consolidado && mesas && (
              <JuntarMesas mesas={mesas} filialId={escopo.ativa?.id} />
            )}
            <NovaMesa />
          </>
        }
      />

      {!mesas && mesasFalharam ? (
        <FalhaAoCarregar
          titulo="Não deu para carregar as mesas"
          aoTentar={() => recarregarMesas()}
        />
      ) : !mesas ? (
        <EsqueletoMesas />
      ) : mesas.length === 0 ? (
        <BlocoEntrando>
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ArmchairIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhuma mesa cadastrada</EmptyTitle>
              <EmptyDescription>
                Crie as mesas do salão em Nova mesa para o garçom lançar os pedidos.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </BlocoEntrando>
      ) : escopo.consolidado ? (
        filiaisDasMesas.map((filial) => (
          <GrupoDaFilial
            key={filial.id}
            filial={filial}
            mesas={mesas.filter((mesa) => mesa.filialId === filial.id)}
            comandasDa={comandasDa}
            agora={agora}
            semMovimento={semMovimento}
            aoAbrir={abrir}
          />
        ))
      ) : (
        <GradeDeMesas
          rotulo="Mesas"
          mesas={mesas}
          comandasDa={comandasDa}
          agora={agora}
          semMovimento={semMovimento}
          aoAbrir={abrir}
        />
      )}

      <ComandaMesa mesa={aberta} aoFechar={() => setAbertaChave(null)} />
    </div>
  )
}
