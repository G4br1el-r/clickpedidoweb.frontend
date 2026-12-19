import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { type ReactNode, useState } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useFarmacia } from "@/lib/admin/farmacia-estado"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { PaginaReceitas } from "./pagina-receitas"

function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  return (
    <NuqsTestingAdapter hasMemory>
      <QueryClientProvider client={cliente}>
        <TooltipProvider>
          <ProvedorDeTela tela="receitas">{children}</ProvedorDeTela>
        </TooltipProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

async function abrir() {
  const usuario = userEvent.setup()
  render(
    <Provedores>
      <PaginaReceitas />
    </Provedores>,
  )
  await screen.findByRole("article", { name: /Ana Paula Ferreira/ }, { timeout: 8000 })
  return usuario
}

const receitaDe = (paciente: string) =>
  within(screen.getByRole("article", { name: new RegExp(paciente) }))
const temCadeado = (elemento: HTMLElement) => elemento.querySelector("[data-cadeado]") !== null

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  localStorage.clear()
  reiniciarServidores()
  useSegmentoAtual.setState({ segmento: "farmacia", hidratado: true })
  useFarmacia.setState(useFarmacia.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Receitas: permissões", () => {
  test("só com ver, aprovar e recusar ficam travados com cadeado e motivo", async () => {
    verComoPerfil(somenteVer(), "farmacia")
    const usuario = await abrir()
    const ana = receitaDe("Ana Paula Ferreira")
    await usuario.click(ana.getByRole("checkbox", { name: "Via da receita retida na farmácia" }))

    const aprovar = ana.getByRole("button", { name: "Aprovar" })
    const recusar = ana.getByRole("button", { name: "Recusar" })
    expect(aprovar).toBeDisabled()
    expect(temCadeado(aprovar)).toBe(true)
    expect(recusar).toBeDisabled()
    expect(temCadeado(recusar)).toBe(true)

    await usuario.hover(recusar.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("só com ver, desfazer uma decisão fica travado", async () => {
    useFarmacia.getState().recusar("rec-1003", "Receita vencida")
    verComoPerfil(somenteVer(), "farmacia")
    const usuario = await abrir()
    await usuario.click(screen.getByRole("tab", { name: /Recusadas 1/ }))

    const desfazer = receitaDe("Camila Rocha Lima").getByRole("button", { name: "Desfazer" })
    expect(desfazer).toBeDisabled()
    expect(temCadeado(desfazer)).toBe(true)
  })

  test("só com ver, aprovar e recusar em lote ficam travados", async () => {
    verComoPerfil(somenteVer(), "farmacia")
    const usuario = await abrir()
    for (const nome of ["Ana Paula Ferreira", "Bruno Carvalho"]) {
      await usuario.click(screen.getByRole("checkbox", { name: `Selecionar a receita de ${nome}` }))
    }
    const barra = await screen.findByRole("region", { name: "Ações em lote" })
    await usuario.click(
      within(barra).getByRole("checkbox", { name: "Retive a via das 2 receitas que exigem" }),
    )

    const aprovar = within(barra).getByRole("button", { name: "Aprovar 2 receitas" })
    const recusar = within(barra).getByRole("button", { name: "Recusar 2 receitas" })
    expect(aprovar).toBeDisabled()
    expect(temCadeado(aprovar)).toBe(true)
    expect(recusar).toBeDisabled()
    expect(temCadeado(recusar)).toBe(true)
    expect(within(barra).getByRole("button", { name: "Limpar seleção" })).toBeEnabled()
  })

  test("com editar, aprovar, recusar, desfazer e o lote ficam liberados", async () => {
    useFarmacia.getState().recusar("rec-1003", "Receita vencida")
    verComoPerfil(permissoesCompletas(), "farmacia")
    const usuario = await abrir()
    const ana = receitaDe("Ana Paula Ferreira")
    await usuario.click(ana.getByRole("checkbox", { name: "Via da receita retida na farmácia" }))
    expect(ana.getByRole("button", { name: "Aprovar" })).toBeEnabled()
    expect(ana.getByRole("button", { name: "Recusar" })).toBeEnabled()

    await usuario.click(
      screen.getByRole("checkbox", { name: "Selecionar a receita de Bruno Carvalho" }),
    )
    const barra = await screen.findByRole("region", { name: "Ações em lote" })
    expect(within(barra).getByRole("button", { name: "Recusar 1 receita" })).toBeEnabled()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("tab", { name: /Recusadas 1/ }))
    expect(receitaDe("Camila Rocha Lima").getByRole("button", { name: "Desfazer" })).toBeEnabled()
  })

  test("o Dono, que é o padrão, continua aprovando e recusando", async () => {
    const usuario = await abrir()
    const ana = receitaDe("Ana Paula Ferreira")
    await usuario.click(ana.getByRole("checkbox", { name: "Via da receita retida na farmácia" }))

    expect(ana.getByRole("button", { name: "Aprovar" })).toBeEnabled()
    expect(ana.getByRole("button", { name: "Recusar" })).toBeEnabled()
  })
})
