"use client"

import { ChevronDownIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useState } from "react"
import { Foto } from "@/components/foto"
import { useConsultaDeTela } from "@/hooks/use-consulta-de-tela"
import { textoDoHorario } from "@/lib/agendar"
import { FORMAS_PAGAMENTO } from "@/lib/checkout"
import { emReais, plural } from "@/lib/formato"
import { descricaoDoTroco } from "@/lib/pedido"
import { type Pedido, totalDoItem } from "@/lib/sacola"
import { cn } from "@/lib/utils"
import { Preco } from "./preco"

const CURVA = [0.23, 1, 0.32, 1] as const
const COLUNA_LATERAL = "(min-width: 1024px)"
const ABRIR_S = 0.28

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  )
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="text-[15px] leading-snug wrap-anywhere">{children}</dd>
    </div>
  )
}

function Detalhes({ pedido }: { pedido: Pedido }) {
  const forma = pedido.pagamento ? FORMAS_PAGAMENTO[pedido.pagamento] : null
  const retirada = pedido.tipo === "retirada"

  return (
    <>
      <ul className="mt-2 divide-y divide-border/70">
        {pedido.itens.map((item) => (
          <li key={item.chave} className="flex gap-3.5 py-3.5">
            <Foto src={item.imagem} alt="" sizes="56px" className="size-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-snug font-medium tracking-[-0.01em] wrap-anywhere">
                <span className="text-muted-foreground tabular-nums">{item.quantidade}× </span>
                {item.nome}
              </p>
              {item.resumo.length > 0 && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  {item.resumo.join(" · ")}
                </p>
              )}
              {item.observacao && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">Obs.: {item.observacao}</p>
              )}
              <Preco valor={totalDoItem(item)} className="mt-1.5 text-[15px]" />
            </div>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1.5 border-t border-border/70 pt-3.5 text-sm">
        <Linha rotulo="Subtotal">{emReais(pedido.subtotal)}</Linha>
        <Linha rotulo={retirada ? "Retirada" : "Entrega"}>
          {pedido.taxaEntrega > 0 ? emReais(pedido.taxaEntrega) : "Grátis"}
        </Linha>
        <div className="mt-1.5 flex items-baseline justify-between gap-4 border-t border-border/70 pt-3">
          <dt className="text-[15px] font-semibold">Total</dt>
          <dd>
            <Preco valor={pedido.total} className="text-[17px]" />
          </dd>
        </div>
      </dl>

      <dl className="mt-5 grid gap-4 border-t border-border/70 pt-5 sm:grid-cols-2 lg:grid-cols-1">
        {forma && (
          <Dado rotulo="Pagamento">
            {forma.titulo}
            {pedido.pagamento === "dinheiro" && (
              <span className="block text-muted-foreground">
                {descricaoDoTroco(pedido.troco, pedido.total)}
              </span>
            )}
          </Dado>
        )}
        {pedido.endereco && (
          <Dado rotulo={retirada ? "Retirada no balcão" : "Entrega em"}>{pedido.endereco}</Dado>
        )}
        {pedido.agendamento && (
          <Dado rotulo="Horário marcado">{textoDoHorario(pedido.agendamento.inicio)}</Dado>
        )}
        {pedido.receita && (
          <Dado rotulo="Receita enviada">
            {pedido.receita.retida
              ? `${pedido.receita.arquivo} · tenha a via original em mãos para ${retirada ? "o balcão" : "o entregador"}`
              : `${pedido.receita.arquivo} · conferida pela farmacêutica antes de separar`}
          </Dado>
        )}
        {pedido.observacao && <Dado rotulo="Observação">{pedido.observacao}</Dado>}
      </dl>
    </>
  )
}

export function ResumoPedido({ pedido }: { pedido: Pedido }) {
  const lateral = useConsultaDeTela(COLUNA_LATERAL)
  const reduzido = useReducedMotion()
  const [aberto, setAberto] = useState(false)
  const quantidade = pedido.itens.reduce((soma, item) => soma + item.quantidade, 0)
  const visivel = lateral || aberto

  return (
    <section aria-labelledby="titulo-resumo">
      {lateral ? (
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="titulo-resumo" className="text-lg font-semibold tracking-[-0.015em]">
            Seu pedido
          </h2>
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {plural(quantidade, "item", "itens")}
          </span>
        </div>
      ) : (
        <h2 id="titulo-resumo" className="text-[17px] font-semibold tracking-[-0.015em]">
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls="detalhes-resumo"
            onClick={() => setAberto((atual) => !atual)}
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="min-w-0 truncate">
              Seu pedido · {plural(quantidade, "item", "itens")} · {emReais(pedido.total)}
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className={cn(
                "size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-saida motion-reduce:transition-none",
                aberto && "rotate-180",
              )}
            />
          </button>
        </h2>
      )}

      <AnimatePresence initial={false}>
        {visivel && (
          <motion.div
            key="detalhes"
            id="detalhes-resumo"
            className="overflow-hidden"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reduzido ? 0 : ABRIR_S, ease: CURVA }}
          >
            <Detalhes pedido={pedido} />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
