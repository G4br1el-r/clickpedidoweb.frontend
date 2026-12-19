import "fake-indexeddb/auto"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { clear } from "idb-keyval"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { reiniciarServidores } from "@/lib/admin/dados/consultas"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaFiliais } from "./pagina-filiais"

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <PaginaFiliais />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

const linha = (nome: string) => within(screen.getByRole("row", { name: new RegExp(nome) }))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 10, 13, 20, 30))
  await clear()
  reiniciarServidores()
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useRegistroDeFiliais.setState({ hidratado: true })
  useEquipe.setState({ hidratado: true })
  useUsuarioAtual.setState({ hidratado: true })
  useSegmentoAtual.setState({ hidratado: true })
  useFilialAtual.setState({ hidratado: true })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("PaginaFiliais: carregamento", () => {
  test("antes de ler a loja salva, mostra o esqueleto e nenhuma filial", () => {
    useSegmentoAtual.setState({ segmento: "farmacia", hidratado: false })
    renderizar()

    expect(screen.getByRole("status", { name: "Carregando as filiais" })).toBeInTheDocument()
    expect(screen.queryByRole("row", { name: /Burger House/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("table", { name: "Filiais" })).not.toBeInTheDocument()
  })

  test("com tudo lido, a lista aparece no lugar do esqueleto", () => {
    renderizar()

    expect(screen.queryByRole("status", { name: "Carregando as filiais" })).not.toBeInTheDocument()
    expect(screen.getByRole("table", { name: "Filiais" })).toBeInTheDocument()
  })
})

describe("PaginaFiliais: lista", () => {
  test("mostra as filiais da loja, com o segmento e o modo de cada uma", () => {
    renderizar()

    expect(screen.getByRole("heading", { level: 1, name: "Filiais" })).toBeInTheDocument()
    expect(screen.getByText("3 filiais")).toBeInTheDocument()
    expect(linha("Centro").getByText("Pizzaria")).toBeInTheDocument()
    expect(linha("Burger House").getByText("Lanchonete")).toBeInTheDocument()
    expect(linha("Burger House").getByText("Negócio próprio")).toBeInTheDocument()
    expect(linha("Zona Sul").queryByText("Negócio próprio")).not.toBeInTheDocument()
  })

  test("não mostra as filiais de outra loja", () => {
    useSegmentoAtual.setState({ segmento: "adega" })
    renderizar()

    expect(screen.getByText("2 filiais")).toBeInTheDocument()
    expect(screen.queryByRole("row", { name: /Burger House/ })).not.toBeInTheDocument()
    expect(screen.getByRole("row", { name: /Vila Carmem/ })).toBeInTheDocument()
  })

  test("ver o painel da filial escolhe ela no seletor do topo", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(linha("Zona Sul").getByRole("button", { name: "Ver painel da Zona Sul" }))

    expect(useFilialAtual.getState().escolha).toBe("pizzaria-zona-sul")
  })
})

describe("PaginaFiliais: ativar e desativar", () => {
  test("desativar uma filial a marca como inativa", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(linha("Zona Sul").getByRole("switch", { name: "Zona Sul ativa" }))

    expect(
      useRegistroDeFiliais.getState().filiais.find((filial) => filial.id === "pizzaria-zona-sul")
        ?.ativa,
    ).toBe(false)
    expect(linha("Zona Sul").getByText("Inativa")).not.toHaveAttribute("aria-hidden")
    expect(
      screen.getByRole("row", { name: /Zona Sul/ }).querySelector("[data-slot=badge]"),
    ).toBeNull()
  })

  test("desativar avisa e o Desfazer reativa a filial", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(linha("Zona Sul").getByRole("switch", { name: "Zona Sul ativa" }))
    expect(await screen.findByText("Zona Sul desativada.")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    expect(
      useRegistroDeFiliais.getState().filiais.find((filial) => filial.id === "pizzaria-zona-sul")
        ?.ativa,
    ).toBe(true)
  })

  test("a última filial ativa não pode ser desativada", async () => {
    useRegistroDeFiliais
      .getState()
      .usar(
        FILIAIS_DEMO.map((filial) =>
          filial.id === "pizzaria-centro"
            ? filial
            : { ...filial, ativa: filial.lojaId !== "pizzaria" },
        ),
      )
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(linha("Centro").getByRole("switch", { name: "Centro ativa" }))

    const aviso = await screen.findByText("A loja precisa ter ao menos uma filial ativa.")
    expect(aviso).toHaveAttribute("aria-live", "polite")
    expect(linha("Centro").getByRole("switch", { name: "Centro ativa" })).toBeChecked()
    expect(
      useRegistroDeFiliais.getState().filiais.find((filial) => filial.id === "pizzaria-centro")
        ?.ativa,
    ).toBe(true)
  })
})

describe("PaginaFiliais: nova filial", () => {
  async function preencher(usuario: ReturnType<typeof userEvent.setup>, nome: string) {
    await usuario.type(screen.getByRole("textbox", { name: "Nome da filial" }), nome)
    await usuario.type(screen.getByRole("textbox", { name: "Endereço" }), "Rua das Palmeiras, 50")
    await usuario.type(screen.getByRole("textbox", { name: "Telefone" }), "12991112233")
    await usuario.type(screen.getByRole("textbox", { name: "Taxa padrão de entrega" }), "7")
  }

  test("sem preencher, mostra o que falta", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Nova filial" }))
    await usuario.click(screen.getByRole("button", { name: "Salvar filial" }))

    expect(await screen.findByText("Informe o nome da filial.")).toBeInTheDocument()
    expect(screen.getByText("Informe o endereço da filial.")).toBeInTheDocument()
    expect(screen.getByText("Informe o telefone com DDD.")).toBeInTheDocument()
  })

  test("uma variação nova entra na lista da loja", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Nova filial" }))
    await preencher(usuario, "Zona Norte")
    await usuario.click(screen.getByRole("button", { name: "Salvar filial" }))

    expect(
      await screen.findByRole("row", { name: /Zona Norte/ }, { timeout: 8000 }),
    ).toBeInTheDocument()
    expect(screen.getByText("4 filiais")).toBeInTheDocument()
    expect(
      useRegistroDeFiliais.getState().filiais.find((filial) => filial.id === "pizzaria-zona-norte"),
    ).toMatchObject({ modo: "variacao", segmento: "pizzaria", ativa: true })
  }, 20_000)

  test("negócio próprio deixa escolher o segmento", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Nova filial" }))
    expect(screen.queryByRole("combobox", { name: "Segmento" })).not.toBeInTheDocument()
    await usuario.click(screen.getByRole("radio", { name: /Negócio próprio/ }))
    await usuario.click(screen.getByRole("combobox", { name: "Segmento" }))
    await usuario.click(screen.getByRole("option", { name: "Lanchonete" }))
    await preencher(usuario, "Pastelaria Central")
    await usuario.click(screen.getByRole("button", { name: "Salvar filial" }))

    await waitFor(
      () =>
        expect(
          useRegistroDeFiliais
            .getState()
            .filiais.find((filial) => filial.id === "pizzaria-pastelaria-central"),
        ).toMatchObject({ modo: "proprio", segmento: "lanchonete" }),
      { timeout: 8000 },
    )
  }, 20_000)
})

describe("PaginaFiliais: fechar sem salvar", () => {
  test("a filial com campos mudados pergunta antes de fechar pelo Esc", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole("button", { name: "Nova filial" }))
    const janela = within(screen.getByRole("dialog", { name: "Nova filial" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome da filial" }), "Zona Leste")

    await usuario.keyboard("{Escape}")
    await usuario.click(screen.getByRole("button", { name: "Descartar" }))

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Nova filial" })).not.toBeInTheDocument(),
    )
  })
})

describe("PaginaFiliais: editar", () => {
  test("abre com os dados da filial e salva a mudança, sem deixar trocar o modo", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(linha("Zona Sul").getByRole("button", { name: "Editar Zona Sul" }))
    const janela = within(await screen.findByRole("dialog", { name: "Editar filial" }))
    expect(
      await janela.findByRole("textbox", { name: "Nome da filial" }, { timeout: 8000 }),
    ).toHaveValue("Zona Sul")
    expect(janela.queryByRole("radio", { name: /Negócio próprio/ })).not.toBeInTheDocument()

    const nome = janela.getByRole("textbox", { name: "Nome da filial" })
    await usuario.clear(nome)
    await usuario.type(nome, "Zona Sul Nova")
    await usuario.click(janela.getByRole("button", { name: "Salvar filial" }))

    expect(
      await screen.findByRole("row", { name: /Zona Sul Nova/ }, { timeout: 8000 }),
    ).toBeInTheDocument()
  }, 20_000)
})
