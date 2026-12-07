import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test } from "vitest"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { servidorDa } from "@/lib/admin/dados/servidores"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { AvisoEstoque } from "./aviso-estoque"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
}

const [CENTRO, ZONA_SUL] = FILIAIS_DEMO
const MINIMO = 5
const SALDO_BAIXO = 3
const SALDO_ZERADO = 0

async function deixarBaixo(filial: typeof CENTRO, produtoId: string, contado: number) {
  const api = servidorDa(filial)
  await api.estoque.configurar(produtoId, { controlar: true, minimo: MINIMO, esgotarAoZerar: true })
  await api.estoque.contagem(produtoId, { contado })
}

beforeEach(async () => {
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

describe("AvisoEstoque", { timeout: 15_000 }, () => {
  test("consolidado, soma o que pede reposição em todas as filiais", async () => {
    const [primeiro] = await servidorDa(CENTRO).produtos.listar()
    await deixarBaixo(CENTRO, primeiro.id, SALDO_BAIXO)
    await deixarBaixo(ZONA_SUL, primeiro.id, SALDO_ZERADO)

    render(
      <Provedores>
        <AvisoEstoque />
      </Provedores>,
    )

    expect(await screen.findByText("12 produtos para repor")).toBeInTheDocument()
  })

  test("com uma filial escolhida, conta só a dela", async () => {
    const [primeiro] = await servidorDa(CENTRO).produtos.listar()
    await deixarBaixo(CENTRO, primeiro.id, SALDO_BAIXO)
    await deixarBaixo(ZONA_SUL, primeiro.id, SALDO_ZERADO)
    useFilialAtual.setState({ escolha: "pizzaria-zona-sul" })

    render(
      <Provedores>
        <AvisoEstoque />
      </Provedores>,
    )

    expect(await screen.findByText("5 produtos para repor")).toBeInTheDocument()
  })
})
