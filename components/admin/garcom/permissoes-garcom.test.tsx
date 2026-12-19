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
import type { Produto } from "@/lib/admin/dados/tipos"
import { useGarcom } from "@/lib/admin/garcom"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaGarcom } from "./pagina-garcom"

vi.mock("react-to-print", () => ({ useReactToPrint: () => () => {} }))

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <ProvedorDeTela tela="garcom">{children}</ProvedorDeTela>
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

const api = () => servidorDo("pizzaria")

async function produtoSimples() {
  const lista = await api().produtos.listar()
  return lista.find((produto) => produto.grupos.length === 0 && produto.disponivel) as Produto
}

const botao = (nome: string) => {
  const cartao = within(screen.getByRole("list", { name: "Produtos" }))
    .getByText(nome, { exact: false, selector: "span" })
    .closest("button")
  if (!cartao) throw new Error(`Cartão de ${nome} não encontrado`)
  return cartao
}

async function abrir() {
  telaGrande()
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaGarcom />
    </Provedores>,
  )
  await within(
    await screen.findByRole("list", { name: "Produtos" }, { timeout: 8000 }),
  ).findAllByRole("listitem")
  return usuario
}

async function escolherMesa(usuario: ReturnType<typeof userEvent.setup>, numero: number) {
  await usuario.click(await screen.findByRole("button", { name: /^(Escolher a mesa|Mesas? \d)/ }))
  await usuario.click(
    await screen.findByRole("button", { name: new RegExp(`^Abrir Mesa ${numero}\\b`) }),
  )
}

const bandeja = () => within(screen.getByRole("region", { name: "Bandeja" }))
const temCadeado = (elemento: HTMLElement) => elemento.querySelector("[data-cadeado]") !== null

async function prepararRodada(usuario: ReturnType<typeof userEvent.setup>) {
  await escolherMesa(usuario, 70)
  await usuario.click(botao((await produtoSimples()).nome))
}

beforeEach(async () => {
  await clear()
  localStorage.clear()
  reiniciarServidores()
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useGarcom.setState(useGarcom.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  await api().mesas.criar({ numero: 70 })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("Garçom: permissões", () => {
  test("só com ver, enviar para a cozinha e lançar na mesa ficam travados com cadeado", async () => {
    verComoPerfil(somenteVer())
    const usuario = await abrir()
    await prepararRodada(usuario)

    const cozinha = bandeja().getByRole("button", { name: "Enviar para a cozinha" })
    const mesa = bandeja().getByRole("button", { name: "Lançar na mesa" })
    expect(cozinha).toBeDisabled()
    expect(mesa).toBeDisabled()
    expect(temCadeado(cozinha)).toBe(true)
    expect(temCadeado(mesa)).toBe(true)

    await usuario.hover(cozinha.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para criar")
  })

  test("com o perfil completo, a rodada sai como sempre", async () => {
    verComoPerfil(permissoesCompletas())
    const usuario = await abrir()
    await prepararRodada(usuario)

    expect(bandeja().getByRole("button", { name: "Enviar para a cozinha" })).toBeEnabled()
    expect(bandeja().getByRole("button", { name: "Lançar na mesa" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, continua lançando", async () => {
    const usuario = await abrir()
    await prepararRodada(usuario)

    expect(bandeja().getByRole("button", { name: "Enviar para a cozinha" })).toBeEnabled()
    expect(bandeja().getByRole("button", { name: "Lançar na mesa" })).toBeEnabled()
  })

  test("a comanda embutida vale a permissão do Garçom, não a das Mesas", async () => {
    const mesa = (await api().mesas.listar()).find((item) => item.numero === 70)
    await api().mesas.lancar({
      mesaId: mesa?.id as string,
      clienteNome: "Júlia",
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 2 }],
    })
    verComoPerfil(semAcoes(permissoesCompletas(), "garcom", ["editar", "excluir"]))
    const usuario = await abrir()
    await escolherMesa(usuario, 70)
    await usuario.click(await screen.findByRole("button", { name: "Ver comanda" }))

    const comanda = within(await screen.findByRole("dialog", { name: /^Mesa 70/ }))
    const agua = within(comanda.getByRole("listitem", { name: "Água" }))
    expect(agua.getByRole("button", { name: "Mais um" })).toBeDisabled()
    expect(agua.getByRole("button", { name: "Remover" })).toBeDisabled()
    expect(comanda.getByRole("button", { name: "Fechar conta" })).toBeDisabled()
    expect(comanda.getByRole("button", { name: "Incluir item avulso" })).toBeEnabled()
  })

  test("com editar mas sem excluir no Garçom, só o remover da comanda trava", async () => {
    const mesa = (await api().mesas.listar()).find((item) => item.numero === 70)
    await api().mesas.lancar({
      mesaId: mesa?.id as string,
      clienteNome: "Júlia",
      enviarParaCozinha: false,
      itens: [{ avulso: { nome: "Água", preco: 4 }, quantidade: 2 }],
    })
    verComoPerfil(semAcoes(permissoesCompletas(), "garcom", ["excluir"]))
    const usuario = await abrir()
    await escolherMesa(usuario, 70)
    await usuario.click(await screen.findByRole("button", { name: "Ver comanda" }))

    const comanda = within(await screen.findByRole("dialog", { name: /^Mesa 70/ }))
    const agua = within(comanda.getByRole("listitem", { name: "Água" }))
    expect(agua.getByRole("button", { name: "Mais um" })).toBeEnabled()
    expect(agua.getByRole("button", { name: "Remover" })).toBeDisabled()
    expect(comanda.getByRole("button", { name: "Fechar conta" })).toBeEnabled()
  })
})
