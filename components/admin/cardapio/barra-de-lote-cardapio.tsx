"use client"

import {
  CircleCheckIcon,
  CircleOffIcon,
  EllipsisIcon,
  EyeIcon,
  EyeOffIcon,
  FolderInputIcon,
  PercentIcon,
  StarIcon,
  StarOffIcon,
  TagIcon,
  TicketXIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { AnimatePresence } from "motion/react"
import { useState } from "react"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Categoria, Produto } from "@/lib/admin/dados/tipos"
import {
  type AcaoDoLote,
  type AjusteDePreco,
  chaveDaAcao,
  produtosQueMudam,
  textoDaConfirmacaoDeExclusao,
  textoDoLoteDeProdutos,
} from "@/lib/admin/regras/lote-cardapio"
import { useReservarRodape } from "@/lib/admin/rodape-reservado"
import { EtiquetaDeFilial } from "../filial-do-cadastro"
import { BotaoCarregando } from "../movimento/botao-carregando"
import { BlocoEntrando } from "../movimento/entrada-admin"
import { JanelaDeAjusteDePreco, JanelaDeOferta } from "./janelas-de-preco-do-lote"

const ITEM_DO_MENU = "min-h-11 md:min-h-0"

const ACOES: {
  acao: "disponivel" | "indisponivel" | "visivel" | "oculto"
  rotulo: string
  Icone: typeof EyeIcon
}[] = [
  { acao: "disponivel", rotulo: "Disponível", Icone: CircleCheckIcon },
  { acao: "indisponivel", rotulo: "Indisponível", Icone: CircleOffIcon },
  { acao: "visivel", rotulo: "Visível", Icone: EyeIcon },
  { acao: "oculto", rotulo: "Oculto", Icone: EyeOffIcon },
]

/**
 * Barra que aparece quando há produtos marcados: troca disponibilidade ou visibilidade de
 * todos de uma vez, ou exclui (com confirmação). Cada ação só manda quem de fato muda; a que
 * não muda ninguém fica desligada. Cola na parte de baixo da tela, ao alcance do polegar.
 */
export function BarraDeLoteCardapio({
  selecionados,
  categorias = [],
  aoAplicar,
  aoAjustarPreco,
  aoOfertar,
  aoLimpar,
  aplicando = null,
}: {
  selecionados: Produto[]
  categorias?: Categoria[]
  aoAplicar: (acao: AcaoDoLote, produtos: Produto[]) => void
  aoAjustarPreco?: (produtos: Produto[], ajuste: AjusteDePreco) => void
  aoOfertar?: (produtos: Produto[], percentual: number) => void
  aoLimpar: () => void
  /** A ação em andamento: mostra o carregamento nela e trava a barra. */
  aplicando?: AcaoDoLote | null
}) {
  useReservarRodape(selecionados.length > 0)
  const [confirmando, setConfirmando] = useState(false)
  const [janela, setJanela] = useState<"preco" | "oferta" | null>(null)
  const aplicandoChave = aplicando === null ? null : chaveDaAcao(aplicando)
  const itemDoLote = (acao: AcaoDoLote, rotulo: string, Icone: typeof EyeIcon) => {
    const lote = produtosQueMudam(selecionados, acao)
    return (
      <DropdownMenuItem
        className={ITEM_DO_MENU}
        disabled={lote.length === 0}
        onSelect={() => aoAplicar(acao, lote)}
      >
        <Icone />
        {rotulo}
      </DropdownMenuItem>
    )
  }
  const ocupado = aplicando !== null
  const confirmacao = textoDaConfirmacaoDeExclusao(selecionados)
  return (
    <AnimatePresence>
      {selecionados.length > 0 && (
        <BlocoEntrando
          key="barra-de-lote-cardapio"
          role="region"
          aria-label="Ações em lote"
          className="sticky bottom-4 z-30 mx-auto flex w-full max-w-3xl flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-lg sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:px-4"
        >
          <div className="flex items-center justify-between gap-3 sm:contents">
            <p className="flex items-center gap-2 text-sm font-medium tabular-nums sm:mr-1">
              {textoDoLoteDeProdutos(selecionados.length)}
              <EtiquetaDeFilial filialId={selecionados[0]?.filialId} />
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="max-md:h-11 sm:order-last sm:ml-auto"
              disabled={ocupado}
              onClick={aoLimpar}
            >
              <XIcon data-icon="inline-start" />
              Limpar seleção
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            {ACOES.map(({ acao, rotulo, Icone }) => (
              <BotaoCarregando
                key={acao}
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-11"
                acao="editar"
                carregando={aplicandoChave === acao}
                rotuloCarregando="Aplicando no cardápio"
                disabled={ocupado || produtosQueMudam(selecionados, acao).length === 0}
                onClick={() => aoAplicar(acao, produtosQueMudam(selecionados, acao))}
              >
                <Icone data-icon="inline-start" />
                {rotulo}
              </BotaoCarregando>
            ))}
            <BotaoCarregando
              type="button"
              variant="destructive"
              size="sm"
              className="max-md:col-span-2 max-md:h-11"
              acao="excluir"
              carregando={aplicandoChave === "excluir"}
              rotuloCarregando="Excluindo do cardápio"
              disabled={ocupado}
              onClick={() => setConfirmando(true)}
            >
              <Trash2Icon data-icon="inline-start" />
              Excluir
            </BotaoCarregando>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Mais ações do lote"
                  className="max-md:col-span-2 max-md:h-11 max-md:w-full"
                  disabled={ocupado}
                >
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="top" className="w-auto min-w-56">
                {itemDoLote("destacar", "Destacar", StarIcon)}
                {itemDoLote("tirar-destaque", "Tirar destaque", StarOffIcon)}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className={ITEM_DO_MENU}>
                    <FolderInputIcon />
                    Mover para categoria
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="min-w-40">
                    {categorias.map((categoria) => {
                      const acao = { mover: categoria.id }
                      const lote = produtosQueMudam(selecionados, acao)
                      return (
                        <DropdownMenuItem
                          key={categoria.id}
                          className={ITEM_DO_MENU}
                          disabled={lote.length === 0}
                          onSelect={() => aoAplicar(acao, lote)}
                        >
                          {categoria.nome}
                        </DropdownMenuItem>
                      )
                    })}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                {aoAjustarPreco && (
                  <DropdownMenuItem className={ITEM_DO_MENU} onSelect={() => setJanela("preco")}>
                    <PercentIcon />
                    Ajustar preço
                  </DropdownMenuItem>
                )}
                {aoOfertar && (
                  <DropdownMenuItem className={ITEM_DO_MENU} onSelect={() => setJanela("oferta")}>
                    <TagIcon />
                    Colocar em oferta
                  </DropdownMenuItem>
                )}
                {itemDoLote("tirar-oferta", "Tirar da oferta", TicketXIcon)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {aoAjustarPreco && (
            <JanelaDeAjusteDePreco
              key={`preco-${janela === "preco"}`}
              produtos={selecionados}
              aberta={janela === "preco"}
              aoMudar={(aberta) => setJanela(aberta ? "preco" : null)}
              aoConfirmar={(ajuste) => aoAjustarPreco(selecionados, ajuste)}
            />
          )}
          {aoOfertar && (
            <JanelaDeOferta
              key={`oferta-${janela === "oferta"}`}
              produtos={selecionados}
              aberta={janela === "oferta"}
              aoMudar={(aberta) => setJanela(aberta ? "oferta" : null)}
              aoConfirmar={(percentual) => aoOfertar(selecionados, percentual)}
            />
          )}

          <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirmacao.titulo}</AlertDialogTitle>
                <AlertDialogDescription>{confirmacao.descricao}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Voltar</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => aoAplicar("excluir", selecionados)}
                >
                  Sim, excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </BlocoEntrando>
      )}
    </AnimatePresence>
  )
}
