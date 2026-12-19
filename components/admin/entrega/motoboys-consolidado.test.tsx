import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { reiniciarServidores, servidorDa } from "@/lib/admin/dados/consultas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaMotoboys } from "./pagina-motoboys"

const CENTRO = "pizzaria-centro"
const ZONA_SUL = "pizzaria-zona-sul"
const PRAZO_DA_TELA = 30_000
const HOJE = new Date(2026, 10, 13, 20, 30)

function filial(id: string) {
  const encontrada = FILIAIS_DEMO.find((item) => item.id === id)
  if (!encontrada) throw new Error(`Filial ${id} não existe na demonstração`)
  return encontrada
}

const servidor = (id: string) => servidorDa(filial(id))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function abrir() {
  render(
    <Provedores>
      <PaginaMotoboys />
    </Provedores>,
  )
  await screen.findAllByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
  return userEvent.setup()
}

const linhaDa = (motoboy: string, nomeDaFilial: string) =>
  within(
    screen
      .getAllByRole("row", { name: new RegExp(motoboy) })
      .find((linha) => within(linha).queryByText(nomeDaFilial)) as HTMLElement,
  )

const motoboysDe = async (id: string) => servidor(id).motoboys.listar()

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(HOJE)
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "pizzaria" }, true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaMotoboys consolidada", { timeout: PRAZO_DA_TELA }, () => {
  test("cada linha mostra a etiqueta da filial e o mesmo motoboy aparece nas duas", async () => {
    await abrir()
    expect(screen.getAllByRole("row", { name: /Diego Ramos/ })).toHaveLength(2)
    expect(linhaDa("Diego Ramos", "Centro").getByText("Centro")).toBeInTheDocument()
    expect(linhaDa("Diego Ramos", "Zona Sul").getByText("Zona Sul")).toBeInTheDocument()
    expect(linhaDa("Rafael Cardoso", "Burger House").getByText("Burger House")).toBeInTheDocument()
  })

  test("com uma filial escolhida, não há etiqueta nem repetição", async () => {
    useFilialAtual.setState({ escolha: ZONA_SUL })
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
    expect(screen.getAllByRole("row", { name: /Diego Ramos/ })).toHaveLength(1)
    expect(screen.queryByText("Zona Sul")).not.toBeInTheDocument()
  })

  test("desativar pela chave muda só o motoboy da filial da linha", async () => {
    const usuario = await abrir()
    const chave = linhaDa("Diego Ramos", "Zona Sul").getByRole("switch", {
      name: "Diego Ramos ativo",
    })

    await usuario.click(chave)
    await waitFor(async () =>
      expect((await motoboysDe(ZONA_SUL)).find((item) => item.id === "moto-1")?.ativo).toBe(false),
    )
    expect((await motoboysDe(CENTRO)).find((item) => item.id === "moto-1")?.ativo).toBe(true)
  })

  test("as entregas de hoje contam por filial", async () => {
    const deHoje = (pedido: Pedido) =>
      pedido.tipo === "entrega" && new Date(pedido.criadoEm).getDate() === HOJE.getDate()
    const [entrega] = (await servidor(ZONA_SUL).pedidos.listar({ status: ["concluido"] })).filter(
      deHoje,
    )
    for (const id of [CENTRO, ZONA_SUL]) {
      const doThiago = (await servidor(id).pedidos.listar({})).filter(
        (pedido) => pedido.motoboyId === "moto-2",
      )
      for (const pedido of doThiago) await servidor(id).pedidos.atribuirMotoboy(pedido.id, "moto-3")
    }
    await servidor(ZONA_SUL).pedidos.atribuirMotoboy(entrega.id, "moto-2")
    await abrir()

    await waitFor(() =>
      expect(
        linhaDa("Thiago Neves", "Zona Sul").getByRole("cell", { name: /^\d+$/ }),
      ).toHaveTextContent("1"),
    )
    expect(
      linhaDa("Thiago Neves", "Centro").getByRole("cell", { name: /^\d+$/ }),
    ).toHaveTextContent("0")
  })

  test("excluir e desfazer usam a filial da linha e não gravam a marca da filial", async () => {
    const naRua = (await servidor(ZONA_SUL).pedidos.listar({})).filter(
      (pedido) => pedido.motoboyId && !["concluido", "cancelado"].includes(pedido.status),
    )
    for (const pedido of naRua) await servidor(ZONA_SUL).pedidos.cancelar(pedido.id, pedido.status)
    const usuario = await abrir()
    await usuario.click(
      linhaDa("Thiago Neves", "Zona Sul").getByRole("button", { name: "Excluir Thiago Neves" }),
    )
    await usuario.click(
      within(screen.getByRole("alertdialog", { name: "Excluir Thiago Neves?" })).getByRole(
        "button",
        { name: "Excluir" },
      ),
    )
    await waitFor(async () =>
      expect((await motoboysDe(ZONA_SUL)).map((item) => item.id)).not.toContain("moto-2"),
    )
    expect((await motoboysDe(CENTRO)).map((item) => item.id)).toContain("moto-2")

    await usuario.click(await screen.findByRole("button", { name: "Desfazer" }))
    await waitFor(async () =>
      expect((await motoboysDe(ZONA_SUL)).map((item) => item.id)).toContain("moto-2"),
    )
    const devolvido = (await motoboysDe(ZONA_SUL)).find((item) => item.id === "moto-2")
    expect(devolvido).toEqual({
      id: "moto-2",
      nome: "Thiago Neves",
      telefone: "12992318844",
      ativo: true,
    })
  })

  test("editar muda só a filial da linha e não pergunta a filial", async () => {
    const usuario = await abrir()
    await usuario.click(
      linhaDa("Diego Ramos", "Zona Sul").getByRole("button", { name: "Editar Diego Ramos" }),
    )
    const janela = within(screen.getByRole("dialog", { name: "Editar motoboy" }))
    expect(janela.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
    const nome = janela.getByRole("textbox", { name: "Nome" })
    await usuario.clear(nome)
    await usuario.type(nome, "Diego da Zona Sul")
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))

    await waitFor(async () =>
      expect((await motoboysDe(ZONA_SUL)).find((item) => item.id === "moto-1")?.nome).toBe(
        "Diego da Zona Sul",
      ),
    )
    expect((await motoboysDe(CENTRO)).find((item) => item.id === "moto-1")?.nome).toBe(
      "Diego Ramos",
    )
  })

  test("novo motoboy pede a filial e só habilita Salvar depois de escolher", async () => {
    const usuario = await abrir()
    await usuario.click(screen.getByRole("button", { name: "Novo motoboy" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo motoboy" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome" }), "Davi Souza")
    await usuario.type(janela.getByRole("textbox", { name: "WhatsApp" }), "12992220000")
    expect(janela.getByRole("button", { name: "Salvar" })).toBeDisabled()

    await usuario.click(janela.getByRole("combobox", { name: "Em qual filial?" }))
    await usuario.click(await screen.findByRole("option", { name: "Zona Sul" }))
    await usuario.click(janela.getByRole("button", { name: "Salvar" }))

    await waitFor(async () =>
      expect((await motoboysDe(ZONA_SUL)).map((item) => item.nome)).toContain("Davi Souza"),
    )
    expect((await motoboysDe(CENTRO)).map((item) => item.nome)).not.toContain("Davi Souza")
  })

  test("com uma filial escolhida, novo motoboy não pergunta a filial", async () => {
    useFilialAtual.setState({ escolha: CENTRO })
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
    await userEvent.setup().click(screen.getByRole("button", { name: "Novo motoboy" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo motoboy" }))
    expect(janela.queryByRole("combobox", { name: "Em qual filial?" })).not.toBeInTheDocument()
    expect(janela.getByRole("button", { name: "Salvar" })).toBeEnabled()
  })
})

describe("AvisoSemEntrega nas filiais", { timeout: PRAZO_DA_TELA }, () => {
  test("segue a filial ativa: só avisa quando a filial escolhida não entrega", async () => {
    await servidor(ZONA_SUL).definirEntrega(false)
    useFilialAtual.setState({ escolha: ZONA_SUL })
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    expect(
      await screen.findByText("A loja não está aceitando entregas agora.", {}, { timeout: 8000 }),
    ).toBeInTheDocument()
  })

  test("consolidado, avisa quais filiais não estão aceitando entregas", async () => {
    await servidor(ZONA_SUL).definirEntrega(false)
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    expect(
      await screen.findByText("Zona Sul não está aceitando entregas agora.", {}, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.queryByText("Centro não está aceitando entregas agora.")).not.toBeInTheDocument()
    expect(screen.queryByText("A loja não está aceitando entregas agora.")).not.toBeInTheDocument()
  })

  test("com a filial que entrega escolhida, não avisa", async () => {
    await servidor(ZONA_SUL).definirEntrega(false)
    useFilialAtual.setState({ escolha: CENTRO })
    render(
      <Provedores>
        <PaginaMotoboys />
      </Provedores>,
    )
    await screen.findByRole("row", { name: /Diego Ramos/ }, { timeout: 8000 })
    expect(screen.queryByText("A loja não está aceitando entregas agora.")).not.toBeInTheDocument()
  })
})
