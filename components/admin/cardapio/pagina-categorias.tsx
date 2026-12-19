"use client"

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  useCategorias,
  useCriarCategoria,
  useExcluirCategoria,
  useProdutos,
  useReordenarCategorias,
  useSalvarCategoria,
} from "@/lib/admin/dados/consultas-cardapio"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import type { Categoria, Produto } from "@/lib/admin/dados/tipos"
import { estiloDeEntrada, semRelogioDoNavegador, variantesDoItem } from "@/lib/admin/movimento"
import { agruparPorFilial } from "@/lib/filiais/agrupar-por-filial"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { semFilial } from "@/lib/filiais/sem-filial"
import { plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { Cadeado, ComMotivoDeBloqueio, useBloqueio } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { SeletorDeFilialDoCadastro, useFilialDoCadastro } from "../filial-do-cadastro"
import { Interruptor } from "../interruptor"
import { BotaoCarregando } from "../movimento/botao-carregando"
import { AtualizandoLista } from "./atualizando-lista"
import { EsqueletoCategorias } from "./esqueletos-cardapio"

/** Botão de ícone da linha: 32 px no computador, 44 px no celular. */
const BOTAO_ICONE = "max-md:size-11"

function LinhaCategoria({
  categoria,
  posicao,
  indice,
  produtos,
  anterior,
  proxima,
  animarLugar,
  aoMover,
}: {
  categoria: Categoria
  /** Posição na ordem das abas, a partir de 1. */
  posicao: number
  /** Posição na lista, a partir de 0: a entrada em sequência para no oitavo. */
  indice: number
  produtos: number
  anterior?: Categoria
  proxima?: Categoria
  /** Troca de lugar pelos botões desliza; no arrasto quem anima é o próprio arrasto. */
  animarLugar: boolean
  aoMover: (para: Categoria, direcao: "subiu" | "desceu") => void
}) {
  const edicao = useBloqueio("editar")
  const exclusao = useBloqueio("excluir")
  const ordenavel = useSortable({ id: chaveDaLinha(categoria), disabled: edicao.bloqueado })
  const semMovimento = useReducedMotion() ?? false
  // Na saída a linha ainda some por 160 ms: já não conta para o leitor de tela nem para o toque.
  const presente = useIsPresent()
  const salvar = useSalvarCategoria(categoria.filialId)
  const excluir = useExcluirCategoria(categoria.filialId)
  const chave = chaveDaLinha(categoria)
  const [nome, setNome] = useState(categoria.nome)
  useEffect(() => setNome(categoria.nome), [categoria.nome])

  const salvarNome = () => {
    if (nome.trim() === categoria.nome) return setNome(categoria.nome)
    salvar.mutate(
      { ...semFilial(categoria), nome },
      {
        onSuccess: () => toast.success("Categoria salva."),
        onError: (erro) => {
          toast.error(erro.message)
          setNome(categoria.nome)
        },
      },
    )
  }

  const alterarVisibilidade = (ativa: boolean) => {
    salvar
      .mutateAsync({ ...semFilial(categoria), ativa })
      .then(() =>
        avisarComDesfazer(
          ativa
            ? `${categoria.nome} visível no cardápio.`
            : `${categoria.nome} oculta do cardápio.`,
          () => salvar.mutate({ ...semFilial(categoria), ativa: !ativa }),
        ),
      )
      .catch((erro: Error) => toast.error(erro.message))
  }

  return (
    <motion.li
      layout={animarLugar ? "position" : false}
      transition={{ layout: { duration: 0.25, ease: [0.23, 1, 0.32, 1] } }}
      variants={variantesDoItem(semMovimento)}
      custom={indice}
      initial="entrar"
      animate="parado"
      onUpdate={semRelogioDoNavegador}
      exit="sair"
      aria-label={categoria.nome}
      aria-hidden={presente ? undefined : true}
      style={estiloDeEntrada(indice)}
      className={cn("entra-item relative bg-card", !presente && "pointer-events-none")}
    >
      {/* O arrasto move o conteúdo; a troca pelos botões move a linha inteira (acima). */}
      <div
        ref={ordenavel.setNodeRef}
        style={{
          transform: CSS.Transform.toString(ordenavel.transform),
          transition: ordenavel.transition,
        }}
        className={cn(
          "flex flex-wrap items-center gap-x-3 gap-y-1 bg-card py-2 sm:flex-nowrap",
          ordenavel.isDragging &&
            "relative z-10 rounded-lg shadow-[0_8px_24px_rgb(0_0_0/0.12)] ring-1 ring-border/80",
        )}
      >
        <div className="flex min-w-0 flex-1 basis-full items-center gap-1 sm:basis-auto">
          <ComMotivoDeBloqueio motivo={edicao.motivo}>
            <Dica texto="Arrastar para reordenar">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Arrastar para reordenar"
                disabled={edicao.bloqueado}
                className={cn("cursor-grab touch-none text-muted-foreground", BOTAO_ICONE)}
                {...ordenavel.attributes}
                {...ordenavel.listeners}
              >
                {edicao.bloqueado ? <Cadeado /> : <GripVerticalIcon />}
              </Button>
            </Dica>
          </ComMotivoDeBloqueio>
          <span
            aria-hidden="true"
            className="w-6 shrink-0 text-right text-[13px] font-medium text-muted-foreground tabular-nums"
          >
            {posicao}
          </span>
          <Input
            aria-label="Nome da categoria"
            value={nome}
            maxLength={60}
            disabled={edicao.bloqueado}
            onChange={(evento) => setNome(evento.target.value)}
            onKeyDown={(evento) => {
              if (evento.key === "Enter") {
                evento.preventDefault()
                salvarNome()
              } else if (evento.key === "Escape") {
                setNome(categoria.nome)
              }
            }}
            onBlur={salvarNome}
            className={cn(
              // Parece texto até passar o mouse ou focar: a lista continua limpa.
              "h-9 min-w-0 flex-1 border-transparent bg-transparent font-medium shadow-none transition-[border-color,background-color,opacity] duration-150 hover:border-border focus-visible:bg-background md:h-8",
              !categoria.ativa && "text-muted-foreground",
            )}
          />
        </div>

        <span className="text-[13px] whitespace-nowrap text-muted-foreground tabular-nums max-sm:pl-3 sm:w-24 sm:text-right">
          {plural(produtos, "produto", "produtos")}
        </span>
        <div className="flex items-center gap-2">
          <ComMotivoDeBloqueio motivo={edicao.motivo}>
            <Interruptor
              id={`${chave}-visivel`}
              marcado={categoria.ativa}
              disabled={edicao.bloqueado}
              aoMudar={(ativa) => {
                alterarVisibilidade(ativa)
                return null
              }}
            />
          </ComMotivoDeBloqueio>
          <Label
            htmlFor={`${chave}-visivel`}
            className={cn(
              "min-h-11 cursor-pointer text-[13px] font-normal md:min-h-8",
              !categoria.ativa && "text-muted-foreground",
            )}
          >
            Visível
          </Label>
        </div>
        <div className="ml-auto flex">
          <ComMotivoDeBloqueio motivo={edicao.motivo}>
            <Dica texto="Subir">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Subir"
                className={BOTAO_ICONE}
                disabled={!anterior || edicao.bloqueado}
                onClick={() => anterior && aoMover(anterior, "subiu")}
              >
                <ArrowUpIcon />
              </Button>
            </Dica>
          </ComMotivoDeBloqueio>
          <ComMotivoDeBloqueio motivo={edicao.motivo}>
            <Dica texto="Descer">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Descer"
                className={BOTAO_ICONE}
                disabled={!proxima || edicao.bloqueado}
                onClick={() => proxima && aoMover(proxima, "desceu")}
              >
                <ArrowDownIcon />
              </Button>
            </Dica>
          </ComMotivoDeBloqueio>
          <AlertDialog>
            <Tooltip>
              <TooltipTrigger asChild>
                {/* O span recebe a dica mesmo com o botão desligado. */}
                <span>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Excluir"
                      className={BOTAO_ICONE}
                      disabled={produtos > 0 || exclusao.bloqueado}
                    >
                      {exclusao.bloqueado ? <Cadeado /> : <Trash2Icon />}
                    </Button>
                  </AlertDialogTrigger>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {exclusao.motivo ?? (produtos > 0 ? "Mova ou exclua os produtos antes" : "Excluir")}
              </TooltipContent>
            </Tooltip>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir a categoria {categoria.nome}?</AlertDialogTitle>
                <AlertDialogDescription>Ela está vazia e sai do cardápio.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Voltar</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() =>
                    excluir
                      .mutateAsync(categoria.id)
                      .then(() => toast.success("Categoria excluída."))
                      .catch((erro: Error) => toast.error(erro.message))
                  }
                >
                  Sim, excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </motion.li>
  )
}

function ListaDeCategorias({
  categorias,
  produtos,
  aoAvisar,
}: {
  categorias: Categoria[]
  produtos: Produto[]
  aoAvisar: (aviso: string) => void
}) {
  const reordenar = useReordenarCategorias(categorias[0]?.filialId)
  const semMovimento = useReducedMotion()
  const [modo, setModo] = useState<"botao" | "arrasto">("botao")
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const total = categorias.length

  const aoArrastar = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      const de = categorias.find((categoria) => chaveDaLinha(categoria) === active.id)
      const para = categorias.find((categoria) => chaveDaLinha(categoria) === over.id)
      if (de && para) reordenar.mutate({ de: de.id, para: para.id })
    }
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragStart={() => setModo("arrasto")}
      onDragEnd={aoArrastar}
    >
      <SortableContext items={categorias.map(chaveDaLinha)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col divide-y divide-border/70 border-y border-border/70">
          <AnimatePresence>
            {categorias.map((categoria, indice) => (
              <LinhaCategoria
                key={chaveDaLinha(categoria)}
                categoria={categoria}
                posicao={indice + 1}
                indice={indice}
                produtos={
                  produtos.filter(
                    (produto) =>
                      produto.categoriaId === categoria.id &&
                      produto.filialId === categoria.filialId,
                  ).length
                }
                anterior={categorias[indice - 1]}
                proxima={categorias[indice + 1]}
                animarLugar={modo === "botao" && !semMovimento}
                aoMover={(para, direcao) => {
                  setModo("botao")
                  reordenar.mutate({ de: categoria.id, para: para.id })
                  const destino = direcao === "subiu" ? indice : indice + 2
                  aoAvisar(`${categoria.nome} ${direcao} para a posição ${destino} de ${total}.`)
                }}
              />
            ))}
          </AnimatePresence>
        </ul>
      </SortableContext>
    </DndContext>
  )
}

/** Categorias do cardápio: a ordem aqui é a ordem das abas que o cliente vê. */
export function PaginaCategorias() {
  const { escopo, filiais } = useEscopoDoAdmin()
  const { data: categorias, isFetching, isError: falhou, refetch: recarregar } = useCategorias()
  const { data: produtos = [] } = useProdutos()
  const cadastro = useFilialDoCadastro()
  const criar = useCriarCategoria(cadastro.filialId)
  const criacao = useBloqueio("criar")
  const [nova, setNova] = useState("")
  const [aviso, setAviso] = useState("")
  const grupos = useMemo(() => agruparPorFilial(categorias ?? [], filiais), [categorias, filiais])

  const adicionar = () => {
    if (!cadastro.pronto) return
    criar.mutate(nova, {
      onSuccess: () => setNova(""),
      onError: (erro) => toast.error(erro.message),
    })
  }

  return (
    <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Categorias"
        resumo="A ordem daqui é a ordem das abas no cardápio. Arraste ou use as setas; clique no nome para renomear."
        acoes={
          <Button asChild variant="outline" size="sm" className="max-md:h-11">
            <Link href="/admin/cardapio">
              <ArrowLeftIcon data-icon="inline-start" />
              Cardápio
            </Link>
          </Button>
        }
      />

      <form
        className="flex max-w-md flex-col gap-2"
        onSubmit={(evento) => {
          evento.preventDefault()
          adicionar()
        }}
      >
        <SeletorDeFilialDoCadastro valor={cadastro.filialId} aoMudar={cadastro.escolher} />
        <Label htmlFor="nova-categoria" className="text-[13px]">
          Nova categoria
        </Label>
        <div className="flex gap-2">
          <Input
            id="nova-categoria"
            value={nova}
            maxLength={60}
            placeholder="Ex.: Pastéis doces"
            disabled={criacao.bloqueado}
            className="max-md:h-11"
            onChange={(evento) => setNova(evento.target.value)}
          />
          <BotaoCarregando
            type="submit"
            acao="criar"
            carregando={criar.isPending}
            disabled={!cadastro.pronto}
            rotuloCarregando="Adicionando a categoria"
            className="max-md:h-11"
          >
            <PlusIcon data-icon="inline-start" />
            Adicionar
          </BotaoCarregando>
        </div>
      </form>

      {!categorias ? (
        falhou ? (
          <FalhaAoCarregar titulo="Não foi possível carregar as categorias" aoTentar={recarregar} />
        ) : (
          <EsqueletoCategorias />
        )
      ) : (
        <div className="relative flex flex-col gap-8">
          <AtualizandoLista atualizando={isFetching} rotulo="Atualizando as categorias" />
          {escopo.consolidado ? (
            grupos.map(({ filial, itens }) => (
              <section
                key={filial.id}
                aria-label={`Filial ${filial.nome}`}
                className="flex flex-col gap-3"
              >
                <h2 className="text-lg font-semibold tracking-[-0.01em]">{filial.nome}</h2>
                <ListaDeCategorias categorias={itens} produtos={produtos} aoAvisar={setAviso} />
              </section>
            ))
          ) : (
            <ListaDeCategorias categorias={categorias} produtos={produtos} aoAvisar={setAviso} />
          )}
        </div>
      )}
      <p role="status" className="sr-only">
        {aviso}
      </p>
    </div>
  )
}
