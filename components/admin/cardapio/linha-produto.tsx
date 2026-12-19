"use client"

import {
  CheckIcon,
  CopyIcon,
  EyeOffIcon,
  type LucideIcon,
  MoreHorizontalIcon,
  PencilIcon,
  StarIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react"
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react"
import Image from "next/image"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { NumericFormat } from "react-number-format"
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
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  useAlternarProduto,
  useCopiarProduto,
  useDefinirPreco,
  useExcluirProduto,
} from "@/lib/admin/dados/consultas-cardapio"
import type { Produto } from "@/lib/admin/dados/tipos"
import { semRelogioDoNavegador } from "@/lib/admin/movimento"
import { percentualOferta } from "@/lib/admin/regras/cardapio"
import { chaveDaLinha } from "@/lib/filiais/chave-de-linha"
import { emReais, plural } from "@/lib/formato"
import { cn } from "@/lib/utils"
import { Cadeado, ComMotivoDeBloqueio, useBloqueio } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { SeloLista, SeloTarja } from "../farmacia/selos"
import { Interruptor } from "../interruptor"
import { ItemEntrando } from "../movimento/entrada-admin"
import { Traco } from "../traco"

const TIPO_MEDICAMENTO = { referencia: "Referência", generico: "Genérico", similar: "Similar" }

/** Quanto tempo o "Salvo" fica ao lado do preço depois de gravar. */
const TEMPO_SALVO = 1800

/**
 * Preço editado na própria linha: Enter (ou sair do campo) salva, Esc desfaz.
 * Ao gravar, um "Salvo" aparece ao lado e some sozinho; o campo não muda de tamanho.
 */
function PrecoNaLinha({ produto }: { produto: Produto }) {
  const definirPreco = useDefinirPreco(produto.filialId)
  const { bloqueado, motivo } = useBloqueio("editar")
  const semMovimento = useReducedMotion()
  const [valor, setValor] = useState<number | undefined>(produto.preco)
  const [salvo, setSalvo] = useState(false)
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => setValor(produto.preco), [produto.preco])
  useEffect(() => () => clearTimeout(relogio.current), [])

  const salvar = () => {
    if (valor === undefined || valor === produto.preco) return setValor(produto.preco)
    const anterior = produto.preco
    definirPreco.mutate(
      { id: produto.id, preco: valor },
      {
        onSuccess: (gravado) => {
          avisarComDesfazer(`${gravado.nome}: ${emReais(gravado.preco)}`, () =>
            definirPreco.mutate(
              { id: produto.id, preco: anterior },
              { onError: (erro) => toast.error(erro.message) },
            ),
          )
          setSalvo(true)
          clearTimeout(relogio.current)
          relogio.current = setTimeout(() => setSalvo(false), TEMPO_SALVO)
        },
        onError: (erro) => {
          toast.error(erro.message)
          setValor(produto.preco)
        },
      },
    )
  }

  const alterado = valor !== produto.preco
  return (
    <div className="flex items-center gap-2">
      {/* O aviso existe sempre (vazio) para o leitor de tela anunciar quando muda. */}
      <span
        role="status"
        className="flex w-14 justify-end text-xs font-medium text-(--tom-pronto) @max-3xl:order-last @max-3xl:justify-start"
      >
        <AnimatePresence initial={false}>
          {salvo && (
            <motion.span
              key="salvo"
              className="inline-flex items-center gap-1"
              initial={semMovimento ? { opacity: 0 } : { opacity: 0, x: 4 }}
              animate={{ opacity: 1, x: 0 }}
              onUpdate={semRelogioDoNavegador}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              <CheckIcon className="size-3.5" aria-hidden="true" />
              Salvo
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <ComMotivoDeBloqueio motivo={motivo}>
        <NumericFormat
          customInput={Input}
          aria-label="Preço"
          inputMode="decimal"
          prefix="R$ "
          decimalSeparator=","
          thousandSeparator="."
          decimalScale={2}
          fixedDecimalScale
          disabled={bloqueado}
          value={valor ?? ""}
          onValueChange={({ floatValue }) => setValor(floatValue)}
          onKeyDown={(evento) => {
            if (evento.key === "Enter") {
              evento.preventDefault()
              salvar()
            } else if (evento.key === "Escape") {
              setValor(produto.preco)
            }
          }}
          onBlur={salvar}
          className={cn(
            // Parece texto até a pessoa passar o mouse ou focar: a lista continua escaneável.
            "h-9 w-28 border-transparent bg-foreground/[0.035] text-right font-medium tabular-nums shadow-none transition-[border-color,background-color,box-shadow] duration-150 hover:border-border md:h-8",
            "focus-visible:bg-background",
            alterado && "border-(--grafico) bg-background ring-1 ring-(--grafico)",
          )}
        />
      </ComMotivoDeBloqueio>
    </div>
  )
}

function EtiquetaComIcone({ Icone, children }: { Icone: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icone className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  )
}

function Foto({ produto }: { produto: Produto }) {
  if (!produto.imagem) {
    return (
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-md bg-foreground/[0.05] text-sm font-semibold text-muted-foreground"
      >
        {produto.nome.charAt(0)}
      </span>
    )
  }
  return (
    <Image
      src={produto.imagem}
      alt=""
      width={40}
      height={40}
      unoptimized={produto.imagem.startsWith("data:")}
      className="size-10 shrink-0 rounded-md object-cover"
    />
  )
}

/** Chave com o rótulo ao lado; o rótulo inteiro é clicável (alvo grande no celular). */
function Chave({
  id,
  rotulo,
  ligada,
  aoMudar,
}: {
  id: string
  rotulo: string
  ligada: boolean
  aoMudar: () => void
}) {
  const { bloqueado, motivo } = useBloqueio("editar")
  return (
    <div className="flex items-center gap-2">
      <ComMotivoDeBloqueio motivo={motivo}>
        <Interruptor
          id={id}
          marcado={ligada}
          disabled={bloqueado}
          aoMudar={() => {
            aoMudar()
            return null
          }}
        />
      </ComMotivoDeBloqueio>
      <Label
        htmlFor={id}
        className={cn(
          "min-h-11 cursor-pointer text-[13px] font-normal md:min-h-8",
          !ligada && "text-muted-foreground",
        )}
      >
        {rotulo}
      </Label>
    </div>
  )
}

/** Uma linha do cardápio: foto, nome e situação, preço na linha, chaves e ações. */
export function LinhaProduto({
  produto,
  indice,
  mostrarBalcao,
  marcado,
  bloqueado = false,
  aoMarcar,
  aoEditar,
}: {
  produto: Produto
  /** Posição na lista da categoria: a entrada em sequência para no oitavo. */
  indice: number
  mostrarBalcao: boolean
  /** Marcado para a ação em lote. */
  marcado: boolean
  bloqueado?: boolean
  aoMarcar: () => void
  aoEditar: () => void
}) {
  // Na saída (produto excluído ou fora do filtro) a linha ainda some por 160 ms: já não conta
  // para o leitor de tela nem para o toque.
  const presente = useIsPresent()
  const chave = chaveDaLinha(produto)
  const alternar = useAlternarProduto(produto.filialId)
  const copiar = useCopiarProduto(produto.filialId)
  const excluir = useExcluirProduto(produto.filialId)
  const [confirmando, setConfirmando] = useState(false)
  const bloqueioCriar = useBloqueio("criar")
  const bloqueioExcluir = useBloqueio("excluir")
  const alternarComAviso = (
    campo: "disponivel" | "ativo",
    avisos: { ligado: string; desligado: string },
  ) => {
    const ficaLigado = !produto[campo]
    const inverter = () => alternar.mutate({ id: produto.id, campo })
    alternar
      .mutateAsync({ id: produto.id, campo })
      .then(() => avisarComDesfazer(ficaLigado ? avisos.ligado : avisos.desligado, inverter))
      .catch((erro: Error) => toast.error(erro.message))
  }
  const desconto = percentualOferta(produto)
  const opcoes = produto.grupos.length
  const detalhe =
    [
      opcoes > 0 ? plural(opcoes, "grupo de opções", "grupos de opções") : null,
      produto.descricao || null,
    ]
      .filter(Boolean)
      .join(" · ") || "Sem descrição"

  return (
    <ItemEntrando
      como="li"
      indice={indice}
      aria-label={produto.nome}
      aria-hidden={presente ? undefined : true}
      className={cn(
        "flex flex-wrap items-center gap-x-5 gap-y-1 py-2.5 transition-colors duration-150 hover:bg-foreground/[0.02] @3xl:-mx-2 @3xl:flex-nowrap @3xl:px-2",
        marcado && "bg-foreground/[0.035] hover:bg-foreground/[0.045]",
        !presente && "pointer-events-none",
      )}
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 basis-full items-center gap-3 transition-opacity duration-200 @3xl:basis-auto",
          !produto.ativo && "opacity-55",
        )}
      >
        {/* O rótulo inteiro é o alvo: 44 px no celular, 32 px no computador. */}
        <label
          htmlFor={`${chave}-marca`}
          className="-ml-3 flex size-11 shrink-0 cursor-pointer items-center justify-center md:ml-0 md:size-8"
        >
          <Checkbox
            id={`${chave}-marca`}
            aria-label={`Selecionar ${produto.nome}`}
            checked={marcado}
            disabled={bloqueado}
            onCheckedChange={aoMarcar}
            className="max-md:size-5"
          />
        </label>
        <Foto produto={produto} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="truncate text-sm font-medium">{produto.nome}</span>
            {produto.unidade === "kg" && (
              <span className="text-xs text-muted-foreground">por kg</span>
            )}
            {!produto.disponivel && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                <Traco tom="cancelado" />
                Esgotado
              </span>
            )}
            {!produto.ativo && <EtiquetaComIcone Icone={EyeOffIcon}>Oculto</EtiquetaComIcone>}
            {produto.destaque && <EtiquetaComIcone Icone={StarIcon}>Destaque</EtiquetaComIcone>}
            {desconto !== null && (
              <EtiquetaComIcone Icone={TagIcon}>
                <span className="tabular-nums">−{desconto}%</span>
              </EtiquetaComIcone>
            )}
          </div>
          {produto.medicamento && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <SeloTarja tarja={produto.medicamento.tarja} />
              <span className="text-xs text-muted-foreground">
                {TIPO_MEDICAMENTO[produto.medicamento.tipo]}
              </span>
              {produto.medicamento.lista && <SeloLista lista={produto.medicamento.lista} />}
            </div>
          )}
          <span className="line-clamp-1 text-xs text-muted-foreground">{detalhe}</span>
        </div>
      </div>

      <div className="flex flex-col items-end gap-0.5 @max-3xl:items-start">
        <PrecoNaLinha produto={produto} />
        {mostrarBalcao && produto.precoBalcao ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            Balcão {emReais(produto.precoBalcao)}
          </span>
        ) : null}
      </div>

      <div className="ml-auto flex items-center @3xl:order-2 @3xl:ml-0">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="max-md:h-11 active:scale-[0.97]"
          onClick={aoEditar}
        >
          <PencilIcon data-icon="inline-start" />
          Editar
        </Button>
        <DropdownMenu>
          <Dica texto="Mais ações">
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Mais ações"
                className="max-md:size-11"
              >
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
          </Dica>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <ComMotivoDeBloqueio motivo={bloqueioCriar.motivo}>
                <DropdownMenuItem
                  disabled={bloqueioCriar.bloqueado}
                  onSelect={() =>
                    copiar.mutate(produto.id, { onSuccess: () => toast.success("Cópia criada.") })
                  }
                >
                  {bloqueioCriar.bloqueado ? <Cadeado /> : <CopyIcon />}
                  Copiar
                </DropdownMenuItem>
              </ComMotivoDeBloqueio>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <ComMotivoDeBloqueio motivo={bloqueioExcluir.motivo}>
                <DropdownMenuItem
                  variant="destructive"
                  disabled={bloqueioExcluir.bloqueado}
                  onSelect={() => setConfirmando(true)}
                >
                  {bloqueioExcluir.bloqueado ? <Cadeado /> : <Trash2Icon />}
                  Excluir
                </DropdownMenuItem>
              </ComMotivoDeBloqueio>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex basis-full items-center gap-4 @3xl:basis-auto">
        <Chave
          id={`${chave}-disponivel`}
          rotulo="Disponível"
          ligada={produto.disponivel}
          aoMudar={() =>
            alternarComAviso("disponivel", {
              ligado: `${produto.nome} disponível de novo.`,
              desligado: `${produto.nome} marcado como esgotado.`,
            })
          }
        />
        <Chave
          id={`${chave}-ativo`}
          rotulo="Visível"
          ligada={produto.ativo}
          aoMudar={() =>
            alternarComAviso("ativo", {
              ligado: `${produto.nome} visível no cardápio.`,
              desligado: `${produto.nome} oculto do cardápio.`,
            })
          }
        />
      </div>

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {produto.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              Ele sai do cardápio. Os pedidos antigos continuam com o nome do item.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                // A linha some na hora (otimista) e desmonta: o aviso vem da promessa,
                // porque os callbacks do mutate não rodam depois que o componente sai da tela.
                excluir
                  .mutateAsync(produto.id)
                  .then(() => toast.success("Produto excluído."))
                  .catch((erro: Error) => toast.error(erro.message))
              }
            >
              Sim, excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ItemEntrando>
  )
}
