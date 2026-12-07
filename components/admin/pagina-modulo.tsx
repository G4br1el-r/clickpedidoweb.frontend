"use client"

import { ConstructionIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ComponentType, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { destinoDoRedirecionamento, primeiraTelaPermitida } from "@/lib/acesso/navegacao"
import { ProvedorDeTela, useAcesso } from "@/lib/admin/acesso"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import {
  buscarModulo,
  buscarSegmento,
  type ModuloId,
  temAlgumModulo,
  temModulo,
} from "@/lib/admin/segmentos-painel"
import { segmentosEmEscopo } from "@/lib/filiais/segmentos"
import { PaginaAgendamentos } from "./agendamentos/pagina-agendamentos"
import { PaginaCardapio } from "./cardapio/pagina-cardapio"
import { PaginaCategorias } from "./cardapio/pagina-categorias"
import { PaginaCozinha } from "./cozinha/pagina-cozinha"
import { PaginaBairros } from "./entrega/pagina-bairros"
import { PaginaMotoboys } from "./entrega/pagina-motoboys"
import { PaginaEquipe } from "./equipe/pagina-equipe"
import { EsqueletoPagina } from "./esqueletos"
import { PaginaEstoque } from "./estoque/pagina-estoque"
import { PaginaControlados } from "./farmacia/pagina-controlados"
import { PaginaReceitas } from "./farmacia/pagina-receitas"
import { PaginaValidade } from "./farmacia/pagina-validade"
import { PaginaFila } from "./fila/pagina-fila"
import { PaginaFiliais } from "./filiais/pagina-filiais"
import { PaginaGarcom } from "./garcom/pagina-garcom"
import { PaginaLoja } from "./loja/pagina-loja"
import { PaginaMesas } from "./mesas/pagina-mesas"
import { PaginaPdv } from "./pdv/pagina-pdv"
import { PaginaPedidos } from "./pedidos/pagina-pedidos"
import { VisaoGeral } from "./visao-geral/visao-geral"

const PAGINAS: Partial<Record<ModuloId, ComponentType>> = {
  "visao-geral": VisaoGeral,
  pedidos: PaginaPedidos,
  fila: PaginaFila,
  cardapio: PaginaCardapio,
  categorias: PaginaCategorias,
  estoque: PaginaEstoque,
  pdv: PaginaPdv,
  cozinha: PaginaCozinha,
  mesas: PaginaMesas,
  garcom: PaginaGarcom,
  agendamentos: PaginaAgendamentos,
  motoboys: PaginaMotoboys,
  bairros: PaginaBairros,
  loja: PaginaLoja,
  filiais: PaginaFiliais,
  equipe: PaginaEquipe,
  receitas: PaginaReceitas,
  controlados: PaginaControlados,
  validade: PaginaValidade,
}

const MODULOS_DE_UMA_FILIAL: readonly ModuloId[] = ["pdv", "garcom"]

export function CarregandoModulo() {
  return <EsqueletoPagina />
}

export function PaginaModulo({ id }: { id: ModuloId }) {
  const { escopo, segmento } = useEscopoDoAdmin()
  const { pode, permissoes } = useAcesso()
  const hidratado = useSegmentoAtual((estado) => estado.hidratado)
  const filialHidratada = useFilialAtual((estado) => estado.hidratado)
  const escolherFilial = useFilialAtual((estado) => estado.escolher)
  const roteador = useRouter()
  const modulo = buscarModulo(id)
  const destinoDeRedirecionamento = destinoDoRedirecionamento(
    id,
    permissoes,
    segmentosEmEscopo(escopo),
  )
  const hrefDeRedirecionamento = destinoDeRedirecionamento?.href ?? null

  useEffect(() => {
    if (hrefDeRedirecionamento) roteador.replace(hrefDeRedirecionamento)
  }, [hrefDeRedirecionamento, roteador])

  if (!modulo) return null
  if (hrefDeRedirecionamento) return <CarregandoModulo />

  if (!temAlgumModulo(segmentosEmEscopo(escopo), id)) {
    if (!hidratado) return <CarregandoModulo />
    const Icone = modulo.icone
    return (
      <Empty className="m-4 border md:m-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icone />
          </EmptyMedia>
          <EmptyTitle>
            {modulo.titulo} não faz parte de {buscarSegmento(segmento).nome}
          </EmptyTitle>
          <EmptyDescription>
            Troque o segmento no topo do painel para ver esta página.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="sm">
            <Link href="/admin">Ir para a visão geral</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  if (!pode(id, "ver")) {
    const Icone = modulo.icone
    const destino = primeiraTelaPermitida(permissoes, segmentosEmEscopo(escopo))
    return (
      <Empty className="m-4 border md:m-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icone />
          </EmptyMedia>
          <EmptyTitle>Sem acesso a {modulo.titulo}</EmptyTitle>
          <EmptyDescription>O perfil que você está usando não libera esta tela.</EmptyDescription>
        </EmptyHeader>
        {destino && (
          <EmptyContent>
            <Button asChild size="sm">
              <Link href={destino.href}>Ir para {destino.titulo}</Link>
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )
  }

  if (escopo.consolidado && MODULOS_DE_UMA_FILIAL.includes(id)) {
    if (!filialHidratada) return <CarregandoModulo />
    const Icone = modulo.icone
    return (
      <Empty className="m-4 border md:m-6">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icone />
          </EmptyMedia>
          <EmptyTitle>{modulo.titulo} funciona em uma filial por vez</EmptyTitle>
          <EmptyDescription>Escolha em qual filial você quer trabalhar agora.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center">
          {escopo.emEscopo
            .filter((filial) => temModulo(filial.segmento, id))
            .map((filial) => (
              <Button
                key={filial.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => escolherFilial(filial.id)}
              >
                {filial.nome}
              </Button>
            ))}
        </EmptyContent>
      </Empty>
    )
  }

  const Pagina = PAGINAS[id]
  if (Pagina) {
    return (
      <ProvedorDeTela tela={id}>
        <Pagina />
      </ProvedorDeTela>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">{modulo.titulo}</h1>
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ConstructionIcon />
          </EmptyMedia>
          <EmptyTitle>Em construção</EmptyTitle>
          <EmptyDescription>Esta página chega numa das próximas fases do painel.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}
