import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { semAcoes, somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaMesas } from "./pagina-mesas"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <ProvedorDeTela tela="mesas">{children}</ProvedorDeTela>
      </TooltipProvider>
    </QueryClientProvider>
  )
}

function telaGrande() {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: consulta.includes("min-width"),
    media: consulta,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const TEMPO_DO_TESTE_LONGO = 20_000

const api = () => servidorDo("pizzaria")

async function mesaOcupada() {
  const mesa = await api().mesas.criar({ numero: 60 })
  await api().mesas.lancar({
    mesaId: mesa.id,
    clienteNome: "Júlia",
    enviarParaCozinha: false,
    itens: [
      { avulso: { nome: "Água", preco: 4 }, quantidade: 2 },
      { avulso: { nome: "Suco", preco: 9.5 }, quantidade: 1 },
    ],
  })
}

async function abrir() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaMesas />
    </Provedores>,
  )
  await screen.findByRole("list", { name: "Mesas" }, { timeout: 8000 })
  return usuario
}

const cartao = (numero: number) =>
  screen.findByRole("button", { name: new RegExp(`^Mesa ${numero}\\b`) })
const comanda = () => within(screen.getByRole("dialog", { name: /^Mesa 60/ }))
const temCadeado = (botao: HTMLElement) => botao.querySelector("[data-cadeado]") !== null

async function dicaDe(usuario: ReturnType<typeof userEvent.setup>, botao: HTMLElement) {
  await usuario.hover(botao.parentElement as HTMLElement)
  return (await screen.findByRole("tooltip")).textContent
}

beforeEach(async () => {
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("Mesas: permissões", () => {
  test("só com ver, Nova mesa fica desabilitado com cadeado e o motivo", async () => {
    verComoPerfil(somenteVer())
    const usuario = await abrir()

    const nova = screen.getByRole("button", { name: "Nova mesa" })
    expect(nova).toBeDisabled()
    expect(temCadeado(nova)).toBe(true)
    expect(await dicaDe(usuario, nova)).toBe("Sem permissão para criar")
  })

  test("só com ver, a comanda aberta trava mais, menos, remover, avulso e fechar conta", async () => {
    await mesaOcupada()
    verComoPerfil(somenteVer())
    const usuario = await abrir()
    await usuario.click(await cartao(60))

    const agua = within(comanda().getByRole("listitem", { name: "Água" }))
    expect(agua.getByRole("button", { name: "Mais um" })).toBeDisabled()
    expect(agua.getByRole("button", { name: "Menos um" })).toBeDisabled()
    expect(agua.getByRole("button", { name: "Remover" })).toBeDisabled()
    expect(comanda().getByRole("button", { name: "Incluir item avulso" })).toBeDisabled()
    const fechar = comanda().getByRole("button", { name: "Fechar conta" })
    expect(fechar).toBeDisabled()
    expect(temCadeado(fechar)).toBe(true)
    expect(await dicaDe(usuario, fechar)).toBe("Sem permissão para editar")
    expect(comanda().getByRole("button", { name: "Imprimir conta" })).toBeEnabled()
  })

  test(
    "só com ver, juntar mesas, nova comanda, renomear, dividir e juntar comandas ficam travados",
    async () => {
      await mesaOcupada()
      await api().mesas.criar({ numero: 61 })
      await api().mesas.lancar({
        mesaId: (await api().mesas.listar()).find((mesa) => mesa.numero === 60)?.id as string,
        novaComanda: true,
        enviarParaCozinha: false,
        itens: [{ avulso: { nome: "Cerveja", preco: 12 }, quantidade: 1 }],
      })
      verComoPerfil(somenteVer())
      const usuario = await abrir()

      const juntar = screen.getByRole("button", { name: "Juntar mesas" })
      expect(juntar).toBeDisabled()
      expect(temCadeado(juntar)).toBe(true)

      await usuario.click(await cartao(60))
      await usuario.click(await comanda().findByRole("button", { name: "Mais ações" }))
      for (const nome of [
        "Nova comanda",
        "Renomear comanda",
        "Dividir comanda",
        "Juntar comandas",
      ]) {
        const item = await screen.findByRole("menuitem", { name: nome })
        expect(item).toHaveAttribute("aria-disabled", "true")
        expect(temCadeado(item)).toBe(true)
      }
    },
    TEMPO_DO_TESTE_LONGO,
  )

  test("só com ver, a mesa livre não pode ser excluída", async () => {
    await api().mesas.criar({ numero: 60 })
    verComoPerfil(somenteVer())
    const usuario = await abrir()
    await usuario.click(await cartao(60))

    const excluir = comanda().getByRole("button", { name: "Excluir mesa" })
    expect(excluir).toBeDisabled()
    expect(temCadeado(excluir)).toBe(true)
    expect(await dicaDe(usuario, excluir)).toBe("Sem permissão para excluir")
    expect(comanda().getByRole("link", { name: "Abrir o Garçom" })).toBeInTheDocument()
  })

  test("só com ver, liberar a mesa com a comanda vazia fica travado", async () => {
    const mesa = await api().mesas.criar({ numero: 60 })
    await api().mesas.lancar({
      mesaId: mesa.id,
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 1 }],
    })
    const [pedido] = await api().pedidos.listar({})
    await api().mesas.removerItem(pedido.id, pedido.itens[0].id)
    verComoPerfil(somenteVer())
    const usuario = await abrir()
    await usuario.click(await cartao(60))

    const liberar = await comanda().findByRole("button", { name: "Liberar mesa" })
    expect(liberar).toBeDisabled()
    expect(temCadeado(liberar)).toBe(true)
  })

  test("com o perfil completo, tudo continua liberado", async () => {
    await mesaOcupada()
    verComoPerfil(permissoesCompletas())
    const usuario = await abrir()

    expect(screen.getByRole("button", { name: "Nova mesa" })).toBeEnabled()
    await usuario.click(await cartao(60))
    const agua = within(comanda().getByRole("listitem", { name: "Água" }))
    expect(agua.getByRole("button", { name: "Mais um" })).toBeEnabled()
    expect(agua.getByRole("button", { name: "Menos um" })).toBeEnabled()
    expect(agua.getByRole("button", { name: "Remover" })).toBeEnabled()
    expect(comanda().getByRole("button", { name: "Incluir item avulso" })).toBeEnabled()
    expect(comanda().getByRole("button", { name: "Fechar conta" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, não perde nenhum botão", async () => {
    await mesaOcupada()
    const usuario = await abrir()

    expect(screen.getByRole("button", { name: "Nova mesa" })).toBeEnabled()
    await usuario.click(await cartao(60))
    expect(comanda().getByRole("button", { name: "Fechar conta" })).toBeEnabled()
    expect(
      within(comanda().getByRole("listitem", { name: "Suco" })).getByRole("button", {
        name: "Remover",
      }),
    ).toBeEnabled()
  })

  test("com criar e editar mas sem excluir, só remover e excluir mesa travam", async () => {
    await mesaOcupada()
    await api().mesas.criar({ numero: 61 })
    verComoPerfil(semAcoes(permissoesCompletas(), "mesas", ["excluir"]))
    const usuario = await abrir()

    expect(screen.getByRole("button", { name: "Nova mesa" })).toBeEnabled()
    await usuario.click(await cartao(60))
    const agua = within(comanda().getByRole("listitem", { name: "Água" }))
    expect(agua.getByRole("button", { name: "Mais um" })).toBeEnabled()
    expect(agua.getByRole("button", { name: "Menos um" })).toBeEnabled()
    expect(agua.getByRole("button", { name: "Remover" })).toBeDisabled()
    expect(comanda().getByRole("button", { name: "Incluir item avulso" })).toBeEnabled()
    expect(comanda().getByRole("button", { name: "Fechar conta" })).toBeEnabled()

    await usuario.keyboard("{Escape}")
    await usuario.click(await cartao(61))
    expect(
      within(screen.getByRole("dialog", { name: /^Mesa 61/ })).getByRole("button", {
        name: "Excluir mesa",
      }),
    ).toBeDisabled()
  })
})
