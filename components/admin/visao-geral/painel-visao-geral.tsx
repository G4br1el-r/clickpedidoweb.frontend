"use client"

import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useState } from "react"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { Alerta } from "@/lib/admin/regras/dashboard/alertas"
import type { SituacaoMeta } from "@/lib/admin/regras/dashboard/metas"
import { nomesDo } from "@/lib/admin/regras/dashboard/nomes"
import type { Resumo } from "@/lib/admin/regras/dashboard/resumo"
import { type Destaque, destaquesSemAlerta } from "@/lib/admin/regras/dashboard/segmento"
import {
  type ComparacaoHoje,
  textosDaSemanaPassada,
} from "@/lib/admin/regras/dashboard/semana-passada"
import { diasNoPeriodo, type Periodo, parametrosDoPeriodo } from "@/lib/admin/regras/periodo"
import type { SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import type { LinhaPorFilial } from "@/lib/filiais/por-filial"
import type { Filial } from "@/lib/filiais/tipos"
import { emReais, plural } from "@/lib/formato"
import { BlocoSecao } from "../bloco-secao"
import { ItemEntrando } from "../movimento/entrada-admin"
import { Indicador, Regua } from "../regua"
import { AoVivoRadar } from "./ao-vivo"
import { BlocoMeta } from "./bloco-meta"
import { EsqueletoGrafico } from "./esqueletos-visao-geral"
import { FaixaAtencao } from "./faixa-atencao"
import { textoDoPeriodo } from "./filtro-periodo"
import type { MedidaDoGrafico } from "./grafico-por-dia"
import { inteiro, Numero } from "./numero"
import { Secao, Variacao } from "./partes"
import { PedidosRecentes } from "./pedidos-recentes"
import { BlocoPorFilial } from "./por-filial/bloco-por-filial"

const GraficoPorDia = dynamic(() => import("./grafico-por-dia"), {
  ssr: false,
  loading: () => <EsqueletoGrafico />,
})

function ListaMaisVendidos({ produtos }: { produtos: Resumo["maisVendidos"]["periodo"] }) {
  if (produtos.length === 0)
    return <p className="text-sm text-muted-foreground">Nenhuma venda ainda.</p>
  const maior = produtos[0].quantidade
  return (
    <ul className="barras-do-grafico flex flex-col gap-3">
      {produtos.map((produto, posicao) => (
        <ItemEntrando
          como="li"
          indice={posicao}
          key={produto.nome}
          className="flex items-center gap-3 text-sm"
        >
          <span className="w-4 text-right text-muted-foreground tabular-nums">{posicao + 1}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-baseline gap-2">
              <span className="truncate font-medium">{produto.nome}</span>
              <span className="shrink-0 text-muted-foreground">
                {plural(produto.quantidade, "vendido", "vendidos")}
              </span>
              <span className="ml-auto shrink-0 tabular-nums">{emReais(produto.total)}</span>
            </div>
            <Progress
              value={(produto.quantidade / maior) * 100}
              aria-hidden="true"
              className="h-1"
            />
          </div>
        </ItemEntrando>
      ))}
    </ul>
  )
}

export function AbaResumo({
  resumo,
  periodo,
  segmento,
  comparacao,
  alertas = [],
  meta = null,
  destaques = [],
  sincronizando = false,
  atualizadoEm = null,
  chaveDaMeta,
  metaSomenteLeitura = false,
  porFilial,
  filiais,
}: {
  resumo: Resumo
  periodo: Periodo
  segmento: SegmentoPainelId
  comparacao?: ComparacaoHoje
  alertas?: Alerta[]
  meta?: SituacaoMeta | null
  destaques?: Destaque[]
  sincronizando?: boolean
  atualizadoEm?: number | null
  chaveDaMeta?: string
  metaSomenteLeitura?: boolean
  porFilial?: LinhaPorFilial[]
  filiais?: Pick<Filial, "id" | "nome">[]
}) {
  const [medida, setMedida] = useState<MedidaDoGrafico>("faturamento")
  const n = nomesDo(segmento)
  const textos = comparacao && textosDaSemanaPassada(comparacao.dia)
  const comparar = (escolher: (variacao: NonNullable<ComparacaoHoje["variacao"]>) => number) =>
    comparacao && textos ? (
      comparacao.variacao ? (
        <Variacao valor={escolher(comparacao.variacao)} texto={textos.comparacao} />
      ) : (
        textos.semBase
      )
    ) : undefined
  const dias = diasNoPeriodo(periodo)
  const { hoje, periodo: kpi } = resumo
  const complementos = destaquesSemAlerta(destaques, alertas)
  const [destaqueUnico] = complementos.length === 1 ? complementos : []
  const anteriores = dias === 1 ? "o dia anterior" : `os ${dias} dias anteriores`
  const pedidosDoPeriodo = {
    href: `/admin/pedidos?${parametrosDoPeriodo(periodo)}`,
    rotulo: "ver os pedidos do período",
  }

  return (
    <div className="flex flex-col gap-10">
      <FaixaAtencao alertas={alertas} />
      <Secao
        titulo="Hoje"
        descricao={
          <span className="flex flex-wrap items-center gap-x-2">
            <AoVivoRadar sincronizando={sincronizando} atualizadoEm={atualizadoEm}>
              Ao vivo, desde a abertura
            </AoVivoRadar>
            <span aria-hidden="true" className="max-sm:hidden">
              ·
            </span>
            <span className="max-sm:basis-full">Não muda com o período</span>
          </span>
        }
      >
        <Regua>
          <Indicador
            rotulo={`${n.Pedidos} hoje`}
            detalhe={comparar((variacao) => variacao.pedidos)}
          >
            <Numero valor={hoje.pedidos} />
          </Indicador>
          <Indicador
            rotulo="Faturamento hoje"
            detalhe={comparar((variacao) => variacao.faturamento)}
          >
            <Numero valor={hoje.faturamento} moeda />
          </Indicador>
          <Indicador rotulo="Ticket médio hoje" detalhe={comparar((variacao) => variacao.ticket)}>
            <Numero valor={hoje.ticket} moeda />
          </Indicador>
          <Indicador
            rotulo="Em andamento"
            detalhe={
              <Link
                href="/admin/fila"
                className="alvo-toque relative underline-offset-4 hover:underline"
              >
                Ver na fila
              </Link>
            }
          >
            <Numero valor={hoje.emAndamento} />
          </Indicador>
        </Regua>
        <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
          <span>Faturamento sem cancelados e pagamentos pendentes</span>
          {hoje.aguardandoPagamento > 0 && (
            <span>{hoje.aguardandoPagamento} aguardando pagamento online</span>
          )}
          {hoje.cancelados > 0 && (
            <span>{plural(hoje.cancelados, "cancelado", "cancelados")} hoje</span>
          )}
        </p>
        {destaqueUnico && (
          <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
            <span className="tabular-nums">{`${destaqueUnico.rotulo}: ${destaqueUnico.valor}`}</span>
            <Link
              href={destaqueUnico.href}
              className="alvo-toque relative text-muted-foreground underline-offset-4 hover:underline"
            >
              {destaqueUnico.detalhe ?? "Ver"}
            </Link>
          </p>
        )}
      </Secao>

      <BlocoMeta
        chave={chaveDaMeta}
        situacao={meta}
        somenteLeitura={metaSomenteLeitura}
        filiais={filiais}
      />

      {complementos.length > 1 && (
        <Secao titulo="Agora na loja">
          <Regua>
            {complementos.map((destaque) => (
              <Indicador
                key={destaque.id}
                rotulo={destaque.rotulo}
                detalhe={
                  <Link
                    href={destaque.href}
                    className="alvo-toque relative underline-offset-4 hover:underline"
                  >
                    {destaque.detalhe ?? "Ver"}
                  </Link>
                }
              >
                <Numero valor={destaque.valor} />
              </Indicador>
            ))}
          </Regua>
        </Secao>
      )}

      <Secao titulo="Desempenho do período" descricao={textoDoPeriodo(periodo)}>
        <Regua>
          <Indicador
            rotulo="Faturamento"
            link={pedidosDoPeriodo}
            detalhe={
              kpi.variacao === null ? (
                "Sem vendas no período anterior"
              ) : (
                <Variacao valor={kpi.variacao} texto={`sobre ${anteriores}`} />
              )
            }
          >
            <Numero valor={kpi.faturamento} moeda />
          </Indicador>
          <Indicador
            rotulo={n.Pedidos}
            link={pedidosDoPeriodo}
            detalhe={`${inteiro.format(kpi.mediaPorDia)} por dia · ${plural(kpi.cancelados, "cancelado", "cancelados")}`}
          >
            <Numero valor={kpi.pedidos} />
          </Indicador>
          <Indicador rotulo="Ticket médio" detalhe={`Por ${n.pedido}`}>
            <Numero valor={kpi.ticket} moeda />
          </Indicador>
          <Indicador
            rotulo="Melhor dia"
            detalhe={
              kpi.melhorDia
                ? `${emReais(kpi.melhorDia.faturamento)} em ${plural(kpi.melhorDia.pedidos, n.pedido, n.pedidos)}`
                : undefined
            }
          >
            <span className="text-xl first-letter:uppercase">
              {kpi.melhorDia
                ? format(kpi.melhorDia.data, "EEEE, dd/MM", { locale: ptBR })
                : "Sem vendas"}
            </span>
          </Indicador>
        </Regua>

        <BlocoSecao
          titulo={medida === "faturamento" ? "Faturamento por dia" : `${n.Pedidos} por dia`}
          descricao="Toque num dia para ver os pedidos dele"
          acao={
            <ToggleGroup
              type="single"
              variant="segmento"
              size="sm"
              aria-label="O que mostrar no gráfico"
              value={medida}
              onValueChange={(valor) => valor && setMedida(valor as MedidaDoGrafico)}
            >
              <ToggleGroupItem value="faturamento" className="cursor-pointer max-md:min-h-11">
                R$
              </ToggleGroupItem>
              <ToggleGroupItem value="pedidos" className="cursor-pointer max-md:min-h-11">
                Qtd.
              </ToggleGroupItem>
            </ToggleGroup>
          }
        >
          <GraficoPorDia serie={resumo.serie} medida={medida} />
        </BlocoSecao>
      </Secao>

      {porFilial && <BlocoPorFilial linhas={porFilial} />}

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
        <Tabs defaultValue="periodo" className="contents">
          <BlocoSecao
            titulo="Mais vendidos"
            acao={
              <TabsList>
                <TabsTrigger value="periodo" className="max-md:min-h-11">
                  No período
                </TabsTrigger>
                <TabsTrigger value="hoje" className="max-md:min-h-11">
                  Hoje
                </TabsTrigger>
              </TabsList>
            }
          >
            <TabsContent value="periodo">
              <ListaMaisVendidos produtos={resumo.maisVendidos.periodo.slice(0, 5)} />
            </TabsContent>
            <TabsContent value="hoje">
              <ListaMaisVendidos produtos={resumo.maisVendidos.hoje.slice(0, 5)} />
            </TabsContent>
          </BlocoSecao>
        </Tabs>

        <BlocoSecao
          titulo={`${n.Pedidos} recentes`}
          acao={
            <Link
              href="/admin/pedidos"
              className="alvo-toque relative text-sm underline-offset-4 hover:underline"
            >
              Ver todos
            </Link>
          }
        >
          <PedidosRecentes pedidos={resumo.recentes} filiais={filiais} />
        </BlocoSecao>
      </div>
    </div>
  )
}
