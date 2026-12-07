import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test } from "vitest"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { permissoesCompletas } from "@/lib/acesso/permissoes"
import { semAcoes, somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { useMetas } from "@/lib/admin/metas"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { BlocoMeta } from "./bloco-meta"

const SITUACAO = {
  mes: { meta: 30_000, realizado: 10_300, percentual: 34.33 },
  hoje: { meta: 1333.33, realizado: 300 },
  projecao: 25_000,
  emRisco: false,
  pedidos: null,
}

function renderizar(conteudo: React.ReactNode) {
  return render(
    <TooltipProvider>
      <ProvedorDeTela tela="visao-geral">{conteudo}</ProvedorDeTela>
    </TooltipProvider>,
  )
}

const temCadeado = (elemento: HTMLElement) => elemento.querySelector("[data-cadeado]") !== null

beforeEach(() => {
  localStorage.clear()
  useMetas.setState(useMetas.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("BlocoMeta: permissões", () => {
  test("só com ver, definir a meta fica travado com cadeado e motivo", async () => {
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    renderizar(<BlocoMeta chave="pizzaria" situacao={null} />)

    const definir = screen.getByRole("button", { name: "Definir meta" })
    expect(definir).toBeDisabled()
    expect(temCadeado(definir)).toBe(true)
    await usuario.hover(definir.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("só com ver, mudar e apagar a meta ficam travados", async () => {
    useMetas.getState().definir("pizzaria", { faturamento: 30_000, pedidos: null })
    verComoPerfil(somenteVer())
    const usuario = userEvent.setup()
    renderizar(<BlocoMeta chave="pizzaria" situacao={SITUACAO} />)

    const mudar = screen.getByRole("button", { name: "Mudar meta" })
    const apagar = screen.getByRole("button", { name: "Apagar meta" })
    expect(mudar).toBeDisabled()
    expect(temCadeado(mudar)).toBe(true)
    expect(apagar).toBeDisabled()
    expect(temCadeado(apagar)).toBe(true)

    await usuario.hover(apagar.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para excluir")
    expect(useMetas.getState().metas.pizzaria).toEqual({ faturamento: 30_000, pedidos: null })
  })

  test("com editar mas sem excluir, só apagar a meta fica travado", async () => {
    useMetas.getState().definir("pizzaria", { faturamento: 30_000, pedidos: null })
    verComoPerfil(semAcoes(permissoesCompletas(), "visao-geral", ["excluir"]))
    renderizar(<BlocoMeta chave="pizzaria" situacao={SITUACAO} />)

    expect(screen.getByRole("button", { name: "Mudar meta" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Apagar meta" })).toBeDisabled()
  })

  test("com o perfil completo, define, muda e apaga como sempre", async () => {
    verComoPerfil(permissoesCompletas())
    const usuario = userEvent.setup()
    renderizar(<BlocoMeta chave="pizzaria" situacao={SITUACAO} />)

    expect(screen.getByRole("button", { name: "Mudar meta" })).toBeEnabled()
    await usuario.click(screen.getByRole("button", { name: "Apagar meta" }))
    expect(useMetas.getState().metas.pizzaria).toBeUndefined()
    expect(document.querySelector("[data-cadeado]")).not.toBeInTheDocument()
  })

  test("o Dono, que é o padrão, continua definindo a meta", () => {
    renderizar(<BlocoMeta chave="pizzaria" situacao={null} />)

    expect(
      within(screen.getByRole("region", { name: "Meta do mês" })).getByRole("button", {
        name: "Definir meta",
      }),
    ).toBeEnabled()
  })

  test("o consolidado continua sem mudar nem apagar, mesmo com permissão", () => {
    verComoPerfil(permissoesCompletas())
    renderizar(<BlocoMeta situacao={SITUACAO} somenteLeitura />)

    expect(screen.queryByRole("button", { name: "Mudar meta" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Apagar meta" })).not.toBeInTheDocument()
  })
})
