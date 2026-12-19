"use client"

import { useIsMutating } from "@tanstack/react-query"
import { BikeIcon, MessageCircleIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { AnimatePresence } from "motion/react"
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useMemo, useState } from "react"
import { PatternFormat } from "react-number-format"
import { toast } from "sonner"
import { Dica } from "@/components/dica"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAgora } from "@/hooks/use-agora"
import { useMotoboys, usePedidos } from "@/lib/admin/dados/consultas"
import {
  useAlternarMotoboy,
  useExcluirMotoboy,
  useSalvarMotoboy,
} from "@/lib/admin/dados/consultas-entrega"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { Motoboy } from "@/lib/admin/dados/tipos"
import type { ValoresDosFiltros } from "@/lib/admin/filtros/estado"
import {
  AGORA_DO_MOTOBOY,
  type AgoraMotoboy,
  camposDosFiltrosDeMotoboys,
  filtrarMotoboys,
  motoboysEmRota,
  SITUACOES_DO_MOTOBOY,
  type SituacaoMotoboy,
  VISOES_PRONTAS_DE_MOTOBOYS,
} from "@/lib/admin/regras/filtro-motoboys"
import { entregasDoDia } from "@/lib/admin/regras/loja"
import { formatarTelefone, linkWhatsApp } from "@/lib/admin/regras/mensagens"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { semFilial } from "@/lib/filiais/sem-filial"
import { plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { BotaoAcao, Cadeado, ComMotivoDeBloqueio, useBloqueio } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoLista } from "../esqueletos"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import {
  EtiquetaDeFilial,
  SeletorDeFilialDoCadastro,
  useFilialDoCadastro,
} from "../filial-do-cadastro"
import { BuscaDaLista } from "../filtros/busca-da-lista"
import { ChipsDosFiltros } from "../filtros/chips-dos-filtros"
import { FiltrosDaLista } from "../filtros/filtros-da-lista"
import { VazioDoFiltro } from "../filtros/vazio-do-filtro"
import { Interruptor } from "../interruptor"
import { BotaoCarregando } from "../movimento/botao-carregando"
import { BlocoEntrando } from "../movimento/entrada-admin"
import { Traco } from "../traco"
import { BarraAtualizando } from "./atualizando"
import { AvisoSemEntrega } from "./aviso-sem-entrega"
import { ALVO_DE_TOQUE, LinhaAnimada } from "./linha-animada"

function JanelaMotoboy({
  motoboy,
  aoFechar,
}: {
  /** `null` para um novo. */
  motoboy: Motoboy | null
  aoFechar: () => void
}) {
  const [nome, setNome] = useState(motoboy?.nome ?? "")
  const [telefone, setTelefone] = useState(motoboy?.telefone ?? "")
  const cadastro = useFilialDoCadastro(motoboy?.filialId)
  const salvar = useSalvarMotoboy(cadastro.filialId)
  return (
    <Dialog open onOpenChange={(aberta) => !aberta && aoFechar()}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="flex flex-col gap-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            if (!cadastro.pronto) return
            salvar.mutate(
              { ...(motoboy ? semFilial(motoboy) : { ativo: true }), nome, telefone },
              {
                onSuccess: (salvo) => {
                  toast.success(`${salvo.nome} salvo.`)
                  aoFechar()
                },
                onError: (erro) => toast.error(erro.message),
              },
            )
          }}
        >
          <DialogHeader>
            <DialogTitle>{motoboy ? "Editar motoboy" : "Novo motoboy"}</DialogTitle>
            <DialogDescription>
              O WhatsApp recebe o endereço e o valor de cada entrega.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-4">
            {!motoboy && (
              <SeletorDeFilialDoCadastro valor={cadastro.filialId} aoMudar={cadastro.escolher} />
            )}
            <Field>
              <FieldLabel htmlFor="motoboy-nome">Nome</FieldLabel>
              <Input
                id="motoboy-nome"
                maxLength={60}
                autoComplete="off"
                value={nome}
                onChange={(evento) => setNome(evento.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="motoboy-telefone">WhatsApp</FieldLabel>
              <PatternFormat
                id="motoboy-telefone"
                customInput={Input}
                format="(##) #####-####"
                mask="_"
                inputMode="tel"
                className="tabular-nums"
                value={telefone}
                onValueChange={({ value }) => setTelefone(value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={aoFechar}>
              Cancelar
            </Button>
            <BotaoCarregando
              type="submit"
              carregando={salvar.isPending}
              disabled={!cadastro.pronto}
              rotuloCarregando="Salvando o motoboy"
            >
              Salvar
            </BotaoCarregando>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Excluir({ motoboy, aoExcluir }: { motoboy: Motoboy; aoExcluir: () => void }) {
  const { bloqueado, motivo } = useBloqueio("excluir")
  return (
    <AlertDialog>
      <ComMotivoDeBloqueio motivo={motivo}>
        <Dica texto={`Excluir ${motoboy.nome}`}>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={ALVO_DE_TOQUE}
              aria-label={`Excluir ${motoboy.nome}`}
              disabled={bloqueado}
            >
              {bloqueado ? <Cadeado /> : <Trash2Icon />}
            </Button>
          </AlertDialogTrigger>
        </Dica>
      </ComMotivoDeBloqueio>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {motoboy.nome}?</AlertDialogTitle>
          <AlertDialogDescription>
            As entregas que ele já fez continuam nos pedidos.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={aoExcluir}>
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function LinhaDoMotoboy({
  motoboy,
  entregas,
  aoEditar,
}: {
  motoboy: Motoboy
  entregas: number
  aoEditar: () => void
}) {
  const alternar = useAlternarMotoboy(motoboy.filialId)
  const excluir = useExcluirMotoboy(motoboy.filialId)
  const salvar = useSalvarMotoboy(motoboy.filialId)
  const edicao = useBloqueio("editar")
  const aoErrar = (erro: Error) => toast.error(erro.message)

  const excluirComDesfazer = () =>
    excluir.mutate(motoboy.id, {
      onSuccess: () =>
        avisarComDesfazer(`${motoboy.nome} excluído.`, () =>
          salvar.mutate(semFilial(motoboy), {
            onSuccess: () => toast.success(`${motoboy.nome} voltou para a lista.`),
            onError: aoErrar,
          }),
        ),
      onError: aoErrar,
    })

  const alternarComDesfazer = () =>
    alternar.mutate(motoboy.id, {
      onSuccess: (atual) =>
        avisarComDesfazer(`${motoboy.nome} ${atual.ativo ? "ativado" : "desativado"}.`, () =>
          alternar.mutate(motoboy.id, { onError: aoErrar }),
        ),
      onError: aoErrar,
    })

  return (
    <LinhaAnimada>
      <TableCell className="py-2.5 pl-0">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span
            className={cn(
              "flex min-w-0 items-center gap-2 font-medium transition-colors duration-200",
              !motoboy.ativo && "text-muted-foreground",
            )}
          >
            <span className="truncate">{motoboy.nome}</span>
            <EtiquetaDeFilial filialId={motoboy.filialId} />
            {/* Inativo: a haste curta da Etiqueta e o estado escrito, alinhados ao nome. */}
            {!motoboy.ativo && (
              <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-normal">
                <Traco tom="fim" className="h-3" />
                Inativo
              </span>
            )}
          </span>
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {formatarTelefone(motoboy.telefone)}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-right font-medium">{entregas}</TableCell>
      <TableCell>
        <ComMotivoDeBloqueio motivo={edicao.motivo}>
          <Interruptor
            marcado={motoboy.ativo}
            disabled={edicao.bloqueado}
            aria-label={`${motoboy.nome} ativo`}
            aoMudar={() => {
              alternarComDesfazer()
              return null
            }}
          />
        </ComMotivoDeBloqueio>
      </TableCell>
      <TableCell className="pr-0">
        <div className="flex justify-end gap-2 sm:gap-1">
          <Button asChild variant="ghost" size="icon-sm" className={ALVO_DE_TOQUE}>
            <a
              href={linkWhatsApp(motoboy.telefone, "")}
              target="_blank"
              rel="noreferrer"
              aria-label={`Chamar ${motoboy.nome} no WhatsApp`}
            >
              <MessageCircleIcon />
            </a>
          </Button>
          <ComMotivoDeBloqueio motivo={edicao.motivo}>
            <Dica texto={`Editar ${motoboy.nome}`}>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={ALVO_DE_TOQUE}
                aria-label={`Editar ${motoboy.nome}`}
                disabled={edicao.bloqueado}
                onClick={aoEditar}
              >
                {edicao.bloqueado ? <Cadeado /> : <PencilIcon />}
              </Button>
            </Dica>
          </ComMotivoDeBloqueio>
          <Excluir motoboy={motoboy} aoExcluir={excluirComDesfazer} />
        </div>
      </TableCell>
    </LinhaAnimada>
  )
}

const PARAMETROS = {
  busca: parseAsString.withDefault(""),
  situacao: parseAsArrayOf(parseAsStringLiteral(SITUACOES_DO_MOTOBOY)).withDefault([]),
  agora: parseAsArrayOf(parseAsStringLiteral(AGORA_DO_MOTOBOY)).withDefault([]),
}

/** Motoboys da loja: quem está ativo, quantas entregas fez hoje e o atalho do WhatsApp. */
export function PaginaMotoboys() {
  const agora = useAgora(60_000)
  const { filiais } = useEscopoDoAdmin()
  const { data: motoboys, isFetching, isError: comFalha, refetch: recarregar } = useMotoboys()
  const { data: deHoje = [] } = usePedidos(agora ? { de: agora, ate: agora } : undefined, {
    ativo: Boolean(agora),
  })
  const mutando = useIsMutating() > 0
  const [editando, setEditando] = useState<Motoboy | null | "novo">(null)
  const entregasPorFilial = useMemo(
    () =>
      new Map(
        filiais.map((filial) => [
          filial.id,
          agora
            ? entregasDoDia(
                deHoje.filter((pedido) => pedido.filialId === filial.id),
                agora,
              )
            : new Map<string, number>(),
        ]),
      ),
    [filiais, deHoje, agora],
  )
  const ativos = motoboys?.filter((motoboy) => motoboy.ativo).length ?? 0
  const [filtros, setFiltros] = useQueryStates(PARAMETROS)
  const emRota = useMemo(() => motoboysEmRota(deHoje), [deHoje])
  const filtrosDaLista = useMemo(
    () => ({ busca: filtros.busca, situacoes: filtros.situacao, agora: filtros.agora }),
    [filtros.busca, filtros.situacao, filtros.agora],
  )
  const visiveis = useMemo(
    () => filtrarMotoboys(motoboys ?? [], emRota, filtrosDaLista),
    [motoboys, emRota, filtrosDaLista],
  )
  const campos = useMemo(
    () => camposDosFiltrosDeMotoboys(motoboys ?? [], emRota, filtrosDaLista),
    [motoboys, emRota, filtrosDaLista],
  )
  const valores: ValoresDosFiltros = { situacao: filtros.situacao, agora: filtros.agora }
  const mudarFiltros = (novos: ValoresDosFiltros) =>
    setFiltros({
      situacao: novos.situacao?.length ? (novos.situacao as SituacaoMotoboy[]) : null,
      agora: novos.agora?.length ? (novos.agora as AgoraMotoboy[]) : null,
    })

  return (
    <div className="flex w-full max-w-4xl flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Motoboys"
        resumo={
          motoboys && motoboys.length > 0
            ? `${plural(ativos, "ativo", "ativos")} de ${motoboys.length}. Só os ativos aparecem para escolher na Fila.`
            : "Só os ativos aparecem para escolher na Fila."
        }
        acoes={
          <BotaoAcao acao="criar" type="button" onClick={() => setEditando("novo")}>
            <PlusIcon data-icon="inline-start" />
            Novo motoboy
          </BotaoAcao>
        }
      />

      <AvisoSemEntrega />

      {comFalha && !motoboys ? (
        <FalhaAoCarregar titulo="Não deu para carregar os motoboys" aoTentar={() => recarregar()} />
      ) : !motoboys ? (
        <EsqueletoLista rotulo="Carregando os motoboys" linhas={4} />
      ) : motoboys.length === 0 ? (
        <Empty className="border border-border/70">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BikeIcon />
            </EmptyMedia>
            <EmptyTitle>Nenhum motoboy cadastrado</EmptyTitle>
            <EmptyDescription>
              Cadastre quem faz as entregas: na Fila, cada entrega vai para um deles, com o endereço
              pelo WhatsApp.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <BotaoAcao acao="criar" type="button" onClick={() => setEditando("novo")}>
              <PlusIcon data-icon="inline-start" />
              Cadastrar o primeiro motoboy
            </BotaoAcao>
          </EmptyContent>
        </Empty>
      ) : (
        <BlocoEntrando className="flex flex-col gap-3">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <BuscaDaLista
                rotulo="Buscar motoboy"
                placeholder="Nome ou telefone"
                valor={filtros.busca}
                aoMudar={(busca) => setFiltros({ busca: busca || null })}
                className="flex-1 sm:w-72 sm:flex-none"
              />
              <FiltrosDaLista
                tela="motoboys"
                campos={campos}
                valores={valores}
                aoMudar={mudarFiltros}
                resultados={visiveis.length}
                rotuloResultados={(quantos) => plural(quantos, "motoboy", "motoboys")}
                visoesProntas={VISOES_PRONTAS_DE_MOTOBOYS}
              />
            </div>
            <ChipsDosFiltros campos={campos} valores={valores} aoMudar={mudarFiltros} />
          </div>
          <BarraAtualizando
            ativa={isFetching || mutando}
            rotulo="Atualizando os motoboys"
            className="mb-1"
          />
          <Table aria-label="Motoboys">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-0">Motoboy</TableHead>
                <TableHead className="text-right">
                  <span className="sm:hidden">Hoje</span>
                  <span className="hidden sm:inline">Entregas hoje</span>
                </TableHead>
                <TableHead className="w-16">Ativo</TableHead>
                <TableHead className="w-28 text-right">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <AnimatePresence initial={false}>
                {visiveis.map((motoboy) => (
                  <LinhaDoMotoboy
                    key={chaveDaLinha(motoboy)}
                    motoboy={motoboy}
                    entregas={
                      (motoboy.filialId
                        ? entregasPorFilial.get(motoboy.filialId)?.get(motoboy.id)
                        : undefined) ?? 0
                    }
                    aoEditar={() => setEditando(motoboy)}
                  />
                ))}
              </AnimatePresence>
            </TableBody>
          </Table>
          {visiveis.length === 0 && (
            <VazioDoFiltro
              titulo="Nenhum motoboy com esses filtros"
              descricao="A busca olha o nome e o telefone. Mude a busca ou os filtros."
              aoLimpar={() => setFiltros(null)}
            />
          )}
        </BlocoEntrando>
      )}

      {editando && (
        <JanelaMotoboy
          motoboy={editando === "novo" ? null : editando}
          aoFechar={() => setEditando(null)}
        />
      )}
    </div>
  )
}
