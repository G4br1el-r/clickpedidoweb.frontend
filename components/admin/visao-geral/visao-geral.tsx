"use client"

import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { ReceiptTextIcon, SquareKanbanIcon } from "lucide-react"
import Link from "next/link"
import { parseAsString, useQueryState } from "nuqs"
import { type ReactNode, useCallback, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { useReactToPrint } from "react-to-print"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { idDaAba } from "@/lib/acesso/catalogo"
import { useAcesso } from "@/lib/admin/acesso"
import { useLoja, useLojasEmEscopo, useMotoboys, usePedidos } from "@/lib/admin/dados/consultas"
import { useCategorias, useProdutos } from "@/lib/admin/dados/consultas-cardapio"
import { useMesas } from "@/lib/admin/dados/consultas-mesas"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useFarmacia } from "@/lib/admin/farmacia-estado"
import { useMetas } from "@/lib/admin/metas"
import { type AbaId, abaEscolhida, abasDo } from "@/lib/admin/regras/dashboard/abas"
import { alertasDoPainel } from "@/lib/admin/regras/dashboard/alertas"
import { periodoDaBusca } from "@/lib/admin/regras/dashboard/busca"
import { periodoDeClientes } from "@/lib/admin/regras/dashboard/clientes"
import { noPeriodo } from "@/lib/admin/regras/dashboard/comum"
import { resumir } from "@/lib/admin/regras/dashboard/resumo"
import { destaquesDoSegmento } from "@/lib/admin/regras/dashboard/segmento"
import { hojeVsSemanaPassada } from "@/lib/admin/regras/dashboard/semana-passada"
import { escrituracao } from "@/lib/admin/regras/farmacia"
import { temModulo } from "@/lib/admin/segmentos-painel"
import { chaveDaBase } from "@/lib/filiais/chave"
import { situacaoDasFiliais } from "@/lib/filiais/metas"
import { porFilial as porFilialDe } from "@/lib/filiais/por-filial"
import { segmentosEmEscopo } from "@/lib/filiais/segmentos"
import { lotesDemo, movimentosDemo, receitasDemo } from "@/lib/mock/admin/farmacia"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { FaixaRolavel } from "../faixa-rolavel"
import { FalhaAoCarregar } from "../falha-ao-carregar"
import { AbaAgenda } from "./agenda/aba-agenda"
import { useAvisosAoVivo } from "./ao-vivo"
import { useAtalhosDasAbas } from "./atalhos-das-abas"
import { BotaoImprimir } from "./botao-imprimir"
import { AbaClientes } from "./clientes/aba-clientes"
import { AbaEntrega } from "./entrega/aba-entrega"
import { EsqueletoVisaoGeral } from "./esqueletos-visao-geral"
import { ProvedorDaAba } from "./exportar"
import { AbaFarmacia } from "./farmacia/aba-farmacia"
import { FiltroPeriodo, usePeriodo } from "./filtro-periodo"
import { AbaFinanceiro } from "./financeiro/aba-financeiro"
import { MenuMais } from "./menu-mais"
import { AbaOperacao } from "./operacao/aba-operacao"
import { AbaResumo } from "./painel-visao-geral"
import { AbaPesagem } from "./pesagem/aba-pesagem"
import { AbaProdutos } from "./produtos/aba-produtos"
import { TrocaDeAba } from "./troca-de-aba"
import { AbaVendas } from "./vendas/aba-vendas"

const ATUALIZAR_RESUMO_A_CADA = 30_000
const DICA_DAS_ABAS = "dica-das-abas"

export function VisaoGeral() {
  const { segmento, escopo, filiais } = useEscopoDoAdmin()
  const { agora, periodo } = usePeriodo()
  const [valorDaAba, setAba] = useQueryState("aba", parseAsString)
  const { pode } = useAcesso()
  const contextoDasAbas = useMemo(
    () => ({
      consolidado: escopo.consolidado,
      segmentos: segmentosEmEscopo(escopo),
      permitida: (aba: AbaId) => pode(idDaAba(aba), "ver"),
    }),
    [escopo, pode],
  )
  const aba = abaEscolhida(valorDaAba, segmento, contextoDasAbas)
  const abasVisiveis = useMemo(() => abasDo(segmento, contextoDasAbas), [segmento, contextoDasAbas])
  const trocarDeAba = useCallback(
    (valor: string) => void setAba(valor === "resumo" ? null : valor),
    [setAba],
  )
  useAtalhosDasAbas(abasVisiveis, trocarDeAba)
  const { data: loja } = useLoja()
  const { data: lojas } = useLojasEmEscopo()

  const filtro = agora && periodo ? periodoDaBusca(periodo, agora) : undefined
  const {
    data: pedidos,
    isFetching: sincronizando,
    isError: falhouAoAtualizar,
    dataUpdatedAt,
    refetch,
  } = usePedidos(filtro, {
    ativo: Boolean(filtro),
    atualizarACada: aba === "resumo" ? ATUALIZAR_RESUMO_A_CADA : undefined,
  })

  const { data: pedidosDeClientes } = usePedidos(agora ? periodoDeClientes(agora) : undefined, {
    ativo: aba === "clientes" && Boolean(agora),
  })
  const { data: agenda } = usePedidos({}, { ativo: aba === "agenda" })
  const { data: motoboys } = useMotoboys()

  useAvisosAoVivo({
    pedidos,
    erro: falhouAoAtualizar,
    tentarDeNovo: refetch,
    ativo: aba === "resumo",
    chave: `${filtro?.de ?? ""}:${filtro?.ate ?? ""}`,
  })

  const resumo = useMemo(
    () => (pedidos && periodo && agora ? resumir(pedidos, periodo, agora) : null),
    [pedidos, periodo, agora],
  )
  const comparacao = useMemo(
    () => (pedidos && agora ? hojeVsSemanaPassada(pedidos, agora) : undefined),
    [pedidos, agora],
  )

  const metas = useMetas((estado) => estado.metas)
  const meta = useMemo(
    () =>
      pedidos && lojas && agora
        ? situacaoDasFiliais({
            filiais: escopo.emEscopo,
            metaDe: (filial) => metas[chaveDaBase(filial, filiais)],
            horariosDe: (filial) => lojas.find((item) => item.filialId === filial.id)?.horarios,
            pedidos,
            agora,
          })
        : null,
    [metas, pedidos, lojas, agora, escopo, filiais],
  )
  const chaveDaMeta = escopo.ativa ? chaveDaBase(escopo.ativa, filiais) : undefined
  const porFilial = useMemo(
    () =>
      escopo.consolidado && pedidos && periodo
        ? porFilialDe(noPeriodo(pedidos, periodo), escopo.emEscopo)
        : undefined,
    [escopo, pedidos, periodo],
  )

  const temMesas = temModulo(segmento, "mesas")
  const { data: mesas } = useMesas(30_000, { ativo: temMesas })

  const { data: produtos } = useProdutos()
  const { data: categorias } = useCategorias()
  const decisoes = useFarmacia((estado) => estado.decisoes)
  const farmacia = useMemo(
    () =>
      segmento === "farmacia" && agora
        ? { lotes: lotesDemo(agora), receitas: receitasDemo(agora) }
        : { lotes: [], receitas: [] },
    [segmento, agora],
  )
  const movimentos = useMemo(
    () =>
      aba === "farmacia" && agora && produtos
        ? escrituracao(movimentosDemo(agora), farmacia.receitas, produtos, decisoes)
        : [],
    [aba, agora, produtos, farmacia, decisoes],
  )
  const alertas = useMemo(
    () =>
      pedidos && produtos && loja && agora
        ? alertasDoPainel({ segmento, agora, pedidos, produtos, loja, ...farmacia, decisoes, meta })
        : [],
    [pedidos, produtos, loja, agora, segmento, farmacia, decisoes, meta],
  )
  const destaques = useMemo(
    () =>
      pedidos && agora && (!temMesas || mesas)
        ? destaquesDoSegmento({
            segmento,
            agora,
            pedidos,
            ...farmacia,
            decisoes,
            mesas: temMesas ? (mesas ?? []) : null,
          })
        : [],
    [pedidos, agora, segmento, farmacia, decisoes, temMesas, mesas],
  )

  const tituloDaAba =
    abasDo(segmento, contextoDasAbas).find((item) => item.id === aba)?.titulo ?? "Resumo"
  const periodoDaAba = aba === "clientes" && agora ? periodoDeClientes(agora) : periodo
  const areaDeImpressao = useRef<HTMLDivElement>(null)
  const [impressoEm, setImpressoEm] = useState<Date | null>(null)
  const nomeDaLoja = loja?.nome ?? ""
  const imprimir = useReactToPrint({
    contentRef: areaDeImpressao,
    documentTitle: periodoDaAba
      ? `${nomeDaLoja} · ${tituloDaAba} · ${format(periodoDaAba.de, "dd/MM")} a ${format(periodoDaAba.ate, "dd/MM")}`
      : nomeDaLoja,
    pageStyle:
      "@page { margin: 12mm } [data-slot=button], [data-slot=toggle-group] { display: none !important }",
    onBeforePrint: async () => {
      flushSync(() => setImpressoEm(new Date()))
    },
    onAfterPrint: () => setImpressoEm(null),
    onPrintError: () => {
      setImpressoEm(null)
      toast.error("Não deu para montar a folha. Tente imprimir de novo.")
    },
  })

  const semPedidos = falhouAoAtualizar && !pedidos
  const corpo = ((): ReactNode => {
    if (!resumo || !periodo) return null
    switch (aba) {
      case "vendas":
        return <AbaVendas pedidos={pedidos ?? []} periodo={periodo} segmento={segmento} />
      case "clientes":
        return pedidosDeClientes && loja && agora ? (
          <AbaClientes
            pedidos={pedidosDeClientes}
            agora={agora}
            segmento={segmento}
            loja={loja}
            linkDaLoja={typeof window === "undefined" ? "/" : `${window.location.origin}/`}
          />
        ) : null
      case "operacao":
        return <AbaOperacao pedidos={pedidos ?? []} periodo={periodo} segmento={segmento} />
      case "produtos":
        return produtos && categorias ? (
          <AbaProdutos
            pedidos={pedidos ?? []}
            periodo={periodo}
            segmento={segmento}
            produtos={produtos}
            categorias={categorias}
          />
        ) : null
      case "entrega":
        return <AbaEntrega pedidos={pedidos ?? []} periodo={periodo} motoboys={motoboys ?? []} />
      case "agenda":
        return agenda && loja && agora ? (
          <AbaAgenda
            pedidos={agenda}
            periodo={periodo}
            agora={agora}
            horarios={loja.horarios}
            capacidade={loja.capacidadeAtendimentos ?? 1}
          />
        ) : null
      case "farmacia":
        return produtos && agora ? (
          <AbaFarmacia
            pedidos={pedidos ?? []}
            periodo={periodo}
            agora={agora}
            produtos={produtos}
            receitas={farmacia.receitas}
            decisoes={decisoes}
            lotes={farmacia.lotes}
            movimentos={movimentos}
          />
        ) : null
      case "pesagem":
        return <AbaPesagem pedidos={pedidos ?? []} periodo={periodo} />
      case "financeiro":
        return (
          <AbaFinanceiro pedidos={pedidos ?? []} periodo={periodo} taxas={loja?.taxasPagamento} />
        )
      default:
        return (
          <AbaResumo
            resumo={resumo}
            periodo={periodo}
            segmento={segmento}
            comparacao={comparacao}
            alertas={alertas}
            meta={meta}
            destaques={destaques}
            sincronizando={sincronizando}
            atualizadoEm={dataUpdatedAt}
            chaveDaMeta={chaveDaMeta}
            metaSomenteLeitura={escopo.consolidado}
            porFilial={porFilial}
            filiais={escopo.consolidado ? escopo.emEscopo : undefined}
          />
        )
    }
  })()

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Visão geral"
        resumo={
          <span className="first-letter:uppercase">
            {agora ? format(agora, "EEEE, d 'de' MMMM", { locale: ptBR }) : " "}
            {loja ? ` · ${loja.nome}` : ""}
          </span>
        }
        acoes={
          <>
            <MenuMais
              imprimindo={impressoEm !== null}
              desabilitado={!resumo}
              aoImprimir={() => imprimir()}
            />
            <div className="contents max-md:hidden">
              <BotaoImprimir
                imprimindo={impressoEm !== null}
                desabilitado={!resumo}
                aoClicar={() => imprimir()}
              />
            </div>
            <Button asChild variant="outline" size="sm" className="max-md:hidden">
              <Link href="/admin/pedidos">
                <ReceiptTextIcon data-icon="inline-start" />
                Pedidos
              </Link>
            </Button>
            <Button asChild size="sm" className="max-md:min-h-11">
              <Link href="/admin/fila">
                <SquareKanbanIcon data-icon="inline-start" />
                Abrir a fila
              </Link>
            </Button>
          </>
        }
      />

      <Tabs value={aba} onValueChange={trocarDeAba} className="gap-6">
        <div className="max-md:sticky max-md:top-14 max-md:z-20 max-md:-mx-4 max-md:border-b max-md:border-border/70 max-md:bg-card max-md:px-4">
          <FaixaRolavel>
            <TabsList
              variant="line"
              aria-label="Abas da visão geral"
              aria-describedby={DICA_DAS_ABAS}
              className="w-max min-w-full justify-start"
            >
              {abasVisiveis.map((item, posicao) => (
                <TabsTrigger
                  key={item.id}
                  value={item.id}
                  aria-keyshortcuts={String(posicao + 1)}
                  className="flex-none cursor-pointer max-md:min-h-11"
                >
                  {item.titulo}
                </TabsTrigger>
              ))}
            </TabsList>
          </FaixaRolavel>
          <p id={DICA_DAS_ABAS} className="sr-only">
            Teclas de 1 a {abasVisiveis.length} abrem cada aba. Home e End vão à primeira e à
            última.
          </p>
        </div>

        {aba === "clientes" ? (
          <p className="text-sm text-muted-foreground">Últimos 90 dias, até hoje</p>
        ) : (
          <FiltroPeriodo emFolha />
        )}

        <TabsContent value={aba}>
          <div ref={areaDeImpressao}>
            {periodoDaAba && (
              <div
                data-testid="cabecalho-da-impressao"
                className="mb-6 hidden flex-col gap-1 border-b border-border pb-4 print:flex"
              >
                <p className="text-lg font-semibold">{`${nomeDaLoja} · ${tituloDaAba}`}</p>
                <p className="text-sm">
                  {`Período: ${format(periodoDaAba.de, "dd/MM/yyyy")} a ${format(periodoDaAba.ate, "dd/MM/yyyy")}`}
                </p>
                <p className="text-sm">
                  {`Impresso em ${format(impressoEm ?? agora ?? periodoDaAba.ate, "dd/MM/yyyy 'às' HH:mm")}`}
                </p>
              </div>
            )}
            <ProvedorDaAba
              loja={nomeDaLoja}
              aba={tituloDaAba}
              periodo={periodoDaAba ?? { de: new Date(0), ate: new Date(0) }}
              imprimindo={impressoEm !== null}
            >
              <TrocaDeAba
                chave={`${aba}:${corpo ? "pronto" : semPedidos ? "falha" : "carregando"}`}
              >
                {corpo ??
                  (semPedidos ? (
                    <FalhaAoCarregar
                      titulo="Não deu para carregar a visão geral"
                      aoTentar={() => refetch()}
                    />
                  ) : (
                    <EsqueletoVisaoGeral aba={aba} />
                  ))}
              </TrocaDeAba>
            </ProvedorDaAba>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
