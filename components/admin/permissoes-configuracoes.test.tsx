import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { somenteVer, verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { useConfig } from "@/lib/admin/config"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { BarraAcoes } from "./barra-acoes"
import { PaginaSecao, VisaoGeral } from "./pagina-secao"
import { usePrevia } from "./previa/estado"
import { SacolaAdmin } from "./sacola-admin"

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/configuracoes" }))

function renderizar(conteudo: React.ReactNode) {
  return render(
    <TooltipProvider>
      {conteudo}
      <Toaster />
    </TooltipProvider>,
  )
}

const comEdicaoEm = (...secoes: string[]) => {
  const permissoes = somenteVer()
  for (const secao of secoes) permissoes[`config:${secao}`] = ["ver", "editar"]
  return permissoes
}

beforeEach(() => {
  useConfig.setState({ ...useConfig.getInitialState(), hidratada: true }, true)
  usePrevia.setState(usePrevia.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
})

describe("Seções de Configurações com permissões", () => {
  test("só ver: texto, chave e imagem da Identidade ficam desabilitados", () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="identidade" />)

    expect(screen.getByRole("textbox", { name: "Nome da loja" })).toBeDisabled()
    expect(screen.getByRole("switch", { name: /Mostrar a logo no topo/ })).toBeDisabled()
    expect(screen.getAllByRole("button", { name: "Enviar imagem" })[0]).toBeDisabled()
  })

  test("só ver: o Restaurar do bloco fica desabilitado, com cadeado e tooltip", async () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="identidade" />)

    const restaurar = screen.getAllByRole("button", { name: "Restaurar" })[0]
    expect(restaurar).toBeDisabled()
    expect(restaurar.querySelector("[data-cadeado]")).toBeInTheDocument()
    await userEvent.hover(restaurar.parentElement as HTMLElement)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("só ver: cores, paleta, cantos e botões ficam desabilitados", () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="cores" />)

    expect(screen.getByRole("radio", { name: "Oliva" })).toBeDisabled()
    for (const controle of screen.getAllByRole("slider")) {
      expect(controle).toHaveAttribute("data-disabled")
    }
    expect(screen.getByRole("radio", { name: "Tema claro" })).toBeDisabled()
    for (const campo of screen.getAllByRole("textbox")) expect(campo).toBeDisabled()
  })

  test("só ver: a velocidade das animações fica desabilitada", () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="animacoes" />)

    expect(screen.getByRole("button", { name: "Mais calma" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Mais rápida" })).toBeDisabled()
    for (const controle of screen.getAllByRole("slider")) {
      expect(controle).toHaveAttribute("data-disabled")
    }
  })

  test("só ver: as formas de pagamento ficam desabilitadas", () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="finalizar" />)

    expect(screen.getByRole("switch", { name: /Pix/ })).toBeDisabled()
    expect(screen.getByRole("switch", { name: /CPF na nota/ })).toBeDisabled()
  })

  test("só ver: o wireframe da página inicial fica desabilitado", () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="inicio" />)

    const bloco = screen.getByTestId("bloco-promocional")
    expect(within(bloco).getByRole("switch", { name: /Mostrar/ })).toBeDisabled()
    expect(within(bloco).getByRole("button", { name: /^Mover/ })).toBeDisabled()
    expect(screen.getByRole("radio", { name: "Banner" })).toBeDisabled()
  })

  test("só ver: o tooltip de um campo explica o bloqueio", async () => {
    verComoPerfil(somenteVer())
    renderizar(<PaginaSecao id="finalizar" />)

    await userEvent.hover(
      screen.getByRole("switch", { name: /CPF na nota/ }).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("editar só em uma seção: ela libera e as outras continuam bloqueadas", () => {
    verComoPerfil(comEdicaoEm("identidade"))
    const { unmount } = renderizar(<PaginaSecao id="identidade" />)
    expect(screen.getByRole("textbox", { name: "Nome da loja" })).toBeEnabled()
    expect(screen.getAllByRole("button", { name: "Restaurar" })[0]).toBeEnabled()
    unmount()

    renderizar(<PaginaSecao id="finalizar" />)
    expect(screen.getByRole("switch", { name: /Pix/ })).toBeDisabled()
  })

  test("o Dono continua com tudo liberado", () => {
    renderizar(<PaginaSecao id="identidade" />)

    expect(screen.getByRole("textbox", { name: "Nome da loja" })).toBeEnabled()
    expect(screen.getAllByRole("button", { name: "Enviar imagem" })[0]).toBeEnabled()
    expect(screen.getAllByRole("button", { name: "Restaurar" })[0]).toBeEnabled()
  })
})

describe("Ações globais de Configurações com permissões", () => {
  const mudarAlgo = () =>
    act(() => useConfig.getState().atualizar("identidade", { nome: "Bella Napoli" }))

  test("sem editar nenhuma seção: aplicar, descartar e voltar ao original ficam bloqueados", async () => {
    verComoPerfil(somenteVer())
    renderizar(<BarraAcoes />)
    mudarAlgo()

    const aplicar = await screen.findByRole("button", { name: "Aplicar no site" })
    expect(aplicar).toBeDisabled()
    expect(aplicar.querySelector("[data-cadeado]")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Descartar" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Voltar ao original" })).toBeDisabled()
  })

  test("sem editar nenhuma seção: o tooltip do Aplicar no site explica o bloqueio", async () => {
    verComoPerfil(somenteVer())
    renderizar(<BarraAcoes />)
    mudarAlgo()

    await userEvent.hover(
      (await screen.findByRole("button", { name: "Aplicar no site" })).parentElement as HTMLElement,
    )

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sem permissão para editar")
  })

  test("editando ao menos uma seção, a barra funciona como antes", async () => {
    verComoPerfil(comEdicaoEm("cores"))
    renderizar(<BarraAcoes />)
    mudarAlgo()

    expect(await screen.findByRole("button", { name: "Aplicar no site" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Descartar" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Voltar ao original" })).toBeEnabled()
  })

  test("o Dono continua com a barra liberada", async () => {
    renderizar(<BarraAcoes />)
    mudarAlgo()

    expect(await screen.findByRole("button", { name: "Aplicar no site" })).toBeEnabled()
  })

  test("sem editar nenhuma seção: a sacola não deixa contratar, aplicar sem Pro nem tirar item", () => {
    verComoPerfil(somenteVer())
    renderizar(<SacolaAdmin />)
    act(() => {
      useConfig.getState().atualizar("cards", { variante: "imersivo" })
      useConfig.getState().abrirSacola(true, true)
    })

    expect(screen.getByRole("button", { name: "Contratar e aplicar no site" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Aplicar sem os recursos Pro" })).toBeDisabled()
    expect(screen.getByRole("button", { name: /^Tirar .* da sacola$/ })).toBeDisabled()
  })

  test("editando ao menos uma seção, a sacola funciona como antes", () => {
    verComoPerfil(comEdicaoEm("cards"))
    renderizar(<SacolaAdmin />)
    act(() => {
      useConfig.getState().atualizar("cards", { variante: "imersivo" })
      useConfig.getState().abrirSacola(true, true)
    })

    expect(screen.getByRole("button", { name: "Contratar e aplicar no site" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Aplicar sem os recursos Pro" })).toBeEnabled()
  })

  test("sem editar nenhuma seção: Restaurar do grupo fica bloqueado", () => {
    verComoPerfil(somenteVer())
    act(() => useConfig.getState().atualizar("identidade", { nome: "Bella Napoli" }))
    renderizar(<VisaoGeral />)

    expect(screen.getByRole("button", { name: /^Restaurar / })).toBeDisabled()
  })

  test("o Dono restaura o grupo normalmente", () => {
    act(() => useConfig.getState().atualizar("identidade", { nome: "Bella Napoli" }))
    renderizar(<VisaoGeral />)

    expect(screen.getByRole("button", { name: /^Restaurar / })).toBeEnabled()
  })
})
