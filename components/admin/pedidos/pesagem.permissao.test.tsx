import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores, servidorDo } from "@/lib/admin/dados/consultas"
import type { Pedido } from "@/lib/admin/dados/tipos"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { DetalhesPedido } from "./detalhes-pedido"

vi.mock("react-to-print", () => ({ useReactToPrint: () => vi.fn() }))

function Provedores({ children, pedido }: { children: ReactNode; pedido: number }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter searchParams={{ pedido: String(pedido) }} hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function paraPesar(): Promise<Pedido> {
  const abertos = await servidorDo("acougue").pedidos.listar({
    status: ["recebido", "em-preparo", "pronto"],
  })
  const pedido = abertos.find((item) => item.pagamento === "pagar-apos-pesagem" && !item.pesagem)
  if (!pedido) throw new Error("A demonstração do açougue devia ter um pedido a pesar")
  return pedido
}

async function abrir(pedido: Pedido) {
  render(
    <Provedores pedido={pedido.id}>
      <ProvedorDeTela tela="pedidos">
        <DetalhesPedido />
      </ProvedorDeTela>
    </Provedores>,
  )
  const detalhes = within(
    await screen.findByRole("dialog", { name: `Pedido #${pedido.numero}` }, { timeout: 8000 }),
  )
  return within(detalhes.getByRole("region", { name: /^Pesagem/ }))
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ ...useSegmentoAtual.getInitialState(), segmento: "acougue" }, true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

afterEach(() => {
  vi.useRealTimers()
})

async function digitarOsPesos(pesagem: ReturnType<typeof within>, pedido: Pedido) {
  const usuario = userEvent.setup()
  for (const item of pedido.itens.filter((i) => i.pesoGramas)) {
    const campo = pesagem.getByRole("textbox", { name: `Peso de ${item.nome}` })
    await usuario.clear(campo)
    await usuario.type(campo, String((item.pesoGramas as number) * item.quantidade))
  }
  return usuario
}

describe("Pesagem com permissões", () => {
  test("quem só vê não registra a pesagem e vê o cadeado", async () => {
    verComoPerfil(somenteVer(), "acougue")
    const pedido = await paraPesar()
    const pesagem = await abrir(pedido)
    await digitarOsPesos(pesagem, pedido)

    const botao = pesagem.getByRole("button", { name: "Registrar pesagem" })
    expect(botao).toBeDisabled()
    expect(botao.querySelector("[data-cadeado]")).toBeInTheDocument()
  })

  test("o tooltip explica que falta a permissão de editar", async () => {
    verComoPerfil(somenteVer(), "acougue")
    const usuario = userEvent.setup()
    const pesagem = await abrir(await paraPesar())

    await usuario.hover(
      pesagem.getByRole("button", { name: "Registrar pesagem" }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("com o perfil completo, registra a pesagem como sempre", async () => {
    verComoPerfil(permissoesCompletas(), "acougue")
    const pedido = await paraPesar()
    const pesagem = await abrir(pedido)
    const usuario = await digitarOsPesos(pesagem, pedido)

    await usuario.click(pesagem.getByRole("button", { name: "Registrar pesagem" }))

    expect(await screen.findByText("Pesagem registrada.")).toBeInTheDocument()
  })

  test("o Dono registra a pesagem como sempre", async () => {
    const pedido = await paraPesar()
    const pesagem = await abrir(pedido)
    await digitarOsPesos(pesagem, pedido)

    expect(pesagem.getByRole("button", { name: "Registrar pesagem" })).toBeEnabled()
  })
})
