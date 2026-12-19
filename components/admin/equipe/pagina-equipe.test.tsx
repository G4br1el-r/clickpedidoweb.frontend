import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { beforeEach, describe, expect, test } from "vitest"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { MENSAGENS_DA_TRAVA } from "@/lib/acesso/trava"
import { verComoPerfil } from "@/lib/acesso/usuario-de-teste"
import { ProvedorDeTela } from "@/lib/admin/acesso"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { ROLES_DEMO } from "@/lib/mock/equipe"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"
import { PaginaEquipe } from "./pagina-equipe"

function renderizar(endereco = "") {
  return render(
    <NuqsTestingAdapter searchParams={endereco} hasMemory>
      <TooltipProvider>
        <ProvedorDeTela tela="equipe">
          <PaginaEquipe />
        </ProvedorDeTela>
        <Toaster />
      </TooltipProvider>
    </NuqsTestingAdapter>,
  )
}

const linha = (nome: string) => within(screen.getByRole("row", { name: new RegExp(nome) }))

beforeEach(() => {
  useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useFilialAtual.setState(useFilialAtual.getInitialState(), true)
  useRegistroDeFiliais.setState({ hidratado: true })
  useEquipe.setState({ hidratado: true })
  useUsuarioAtual.setState({ hidratado: true })
  useSegmentoAtual.setState({ hidratado: true })
  useFilialAtual.setState({ hidratado: true })
})

describe("PaginaEquipe: funcionários", () => {
  test("lista a equipe da loja com os perfis e as filiais de cada um", () => {
    renderizar()

    expect(screen.getByRole("heading", { level: 1, name: "Equipe e acessos" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Funcionários" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    expect(linha("Marcos Duarte").getByText("Dono")).toBeInTheDocument()
    expect(linha("Marcos Duarte").getByText("Todas as filiais")).toBeInTheDocument()
    expect(linha("Rafael Ribeiro").getByText("Caixa")).toBeInTheDocument()
    expect(linha("Rafael Ribeiro").getByText("Centro")).toBeInTheDocument()
    expect(linha("Camila Pires").getByText("Zona Sul")).toBeInTheDocument()
    expect(linha("Juliana Pereira").getByText("Caixa, Entregador")).toBeInTheDocument()
  })

  test("a busca e a folha de filtros cortam a lista de funcionários", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.type(screen.getByRole("searchbox", { name: "Buscar funcionário" }), "camila")
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1)
    await usuario.clear(screen.getByRole("searchbox", { name: "Buscar funcionário" }))

    await usuario.click(screen.getByRole("button", { name: "Filtros" }))
    await usuario.click(screen.getByRole("checkbox", { name: /^Entregador, \d+$/ }))
    await usuario.click(screen.getByRole("button", { name: /^Ver \d+ funcionários?$/ }))

    expect(screen.getByRole("row", { name: /Juliana Pereira/ })).toBeInTheDocument()
    expect(screen.queryByRole("row", { name: /Rafael Ribeiro/ })).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Tirar o filtro Perfil: Entregador" }),
    ).toBeInTheDocument()
  })

  test("a aba fica no endereço", () => {
    renderizar("?aba=perfis")
    expect(screen.getByRole("tab", { name: "Perfis de acesso" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  })

  test("só mostra os funcionários da loja escolhida", () => {
    useSegmentoAtual.setState({ segmento: "adega" })
    renderizar()

    expect(screen.queryByRole("row", { name: /Rafael Ribeiro/ })).not.toBeInTheDocument()
    expect(screen.getAllByRole("row")).toHaveLength(7)
  })

  test("novo funcionário sem preencher mostra o que falta", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Novo funcionário" }))
    await usuario.click(screen.getByRole("button", { name: "Salvar funcionário" }))

    expect(await screen.findByText("Informe o nome do funcionário.")).toBeInTheDocument()
    expect(screen.getByText("Informe o telefone com DDD.")).toBeInTheDocument()
    expect(screen.getByText("Informe um e-mail válido.")).toBeInTheDocument()
    expect(screen.getByText("Escolha ao menos um perfil.")).toBeInTheDocument()
    expect(screen.getByText("Escolha ao menos uma filial ou marque todas.")).toBeInTheDocument()
  })

  test("cria um funcionário com dois perfis e uma filial", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Novo funcionário" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo funcionário" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome" }), "Ana Souza")
    await usuario.type(janela.getByRole("textbox", { name: "Telefone" }), "12991112233")
    await usuario.type(janela.getByRole("textbox", { name: "E-mail" }), "ana@loja.com")
    await usuario.click(janela.getByRole("checkbox", { name: "Caixa" }))
    await usuario.click(janela.getByRole("checkbox", { name: "Cozinha" }))
    await usuario.click(janela.getByRole("checkbox", { name: "Zona Sul" }))
    await usuario.click(janela.getByRole("button", { name: "Salvar funcionário" }))

    const nova = await screen.findByRole("row", { name: /Ana Souza/ })
    expect(within(nova).getByText("Caixa, Cozinha")).toBeInTheDocument()
    expect(within(nova).getByText("Zona Sul")).toBeInTheDocument()
    expect(
      useEquipe.getState().funcionarios.find((f) => f.id === "pizzaria-ana-souza"),
    ).toMatchObject({
      rolesIds: ["caixa", "cozinha"],
      filiaisIds: ["pizzaria-zona-sul"],
      todasAsFiliais: false,
      telefone: "12991112233",
    })
  })

  test("todas as filiais, inclusive as futuras, dispensa escolher uma por uma", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(screen.getByRole("button", { name: "Novo funcionário" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo funcionário" }))
    await usuario.click(
      janela.getByRole("checkbox", { name: "Todas as filiais, inclusive as futuras" }),
    )

    expect(janela.getByRole("checkbox", { name: "Centro" })).toBeDisabled()
  })

  test("editar abre com os dados e salva a mudança", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(
      linha("Rafael Ribeiro").getByRole("button", { name: "Editar Rafael Ribeiro" }),
    )
    const janela = within(screen.getByRole("dialog", { name: "Editar funcionário" }))
    expect(janela.getByRole("textbox", { name: "Nome" })).toHaveValue("Rafael Ribeiro")
    expect(janela.getByRole("checkbox", { name: "Caixa" })).toBeChecked()
    const nome = janela.getByRole("textbox", { name: "Nome" })
    await usuario.clear(nome)
    await usuario.type(nome, "Rafael Souza")
    await usuario.click(janela.getByRole("button", { name: "Salvar funcionário" }))

    expect(await screen.findByRole("row", { name: /Rafael Souza/ })).toBeInTheDocument()
    expect(useEquipe.getState().funcionarios.find((f) => f.id === "pizzaria-caixa")?.nome).toBe(
      "Rafael Souza",
    )
  })

  test("desativar um funcionário o marca como inativo", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(
      linha("Rafael Ribeiro").getByRole("switch", { name: "Rafael Ribeiro ativo" }),
    )

    expect(useEquipe.getState().funcionarios.find((f) => f.id === "pizzaria-caixa")?.ativo).toBe(
      false,
    )
  })

  test("não deixa desativar quem sustenta a Equipe da loja", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(linha("Marcos Duarte").getByRole("switch", { name: "Marcos Duarte ativo" }))

    expect(await screen.findByText(MENSAGENS_DA_TRAVA.semEquipe)).toBeInTheDocument()
    expect(screen.getByText(MENSAGENS_DA_TRAVA.semEquipe)).toHaveAttribute("aria-live", "polite")
    expect(useEquipe.getState().funcionarios.find((f) => f.id === "pizzaria-dono")?.ativo).toBe(
      true,
    )
  })
})

describe("PaginaEquipe: filtro sem resultado", () => {
  test("a busca que não acha funcionário avisa, e Limpar filtros traz a lista de volta", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.type(screen.getByRole("searchbox", { name: "Buscar funcionário" }), "zzz")

    expect(await screen.findByText("Nenhum funcionário com esses filtros")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Limpar filtros" }))

    expect(screen.getByRole("searchbox", { name: "Buscar funcionário" })).toHaveValue("")
    expect(screen.getAllByRole("row").length).toBeGreaterThan(1)
  })
})

describe("PaginaEquipe: cabeçalho e abas", () => {
  test("o resumo conta funcionários e perfis de acesso", () => {
    renderizar()

    expect(screen.getByText("6 funcionários · 6 perfis de acesso")).toBeInTheDocument()
  })

  test("a ação principal fica no cabeçalho e acompanha a aba", async () => {
    const usuario = userEvent.setup()
    renderizar()
    expect(screen.getByRole("button", { name: "Novo funcionário" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Novo perfil" })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole("tab", { name: "Perfis de acesso" }))

    expect(screen.getByRole("button", { name: "Novo perfil" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Novo funcionário" })).not.toBeInTheDocument()
  })

  test("as abas são as mesmas do resto do painel, em linha", () => {
    renderizar()

    expect(screen.getByRole("tablist")).toHaveAttribute("data-variant", "line")
    expect(screen.queryByText("Roles")).not.toBeInTheDocument()
  })
})

describe("PaginaEquipe: desfazer", () => {
  test("desativar um funcionário avisa e o Desfazer reativa", async () => {
    const usuario = userEvent.setup()
    renderizar()

    await usuario.click(
      linha("Rafael Ribeiro").getByRole("switch", { name: "Rafael Ribeiro ativo" }),
    )
    expect(await screen.findByText("Rafael Ribeiro desativado.")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    expect(useEquipe.getState().funcionarios.find((f) => f.id === "pizzaria-caixa")?.ativo).toBe(
      true,
    )
  })

  test("excluir um perfil avisa e o Desfazer devolve o perfil a quem tinha", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole("tab", { name: "Perfis de acesso" }))

    await usuario.click(screen.getByRole("button", { name: "Excluir perfil Caixa" }))
    await usuario.click(await screen.findByRole("button", { name: "Excluir perfil" }))
    expect(await screen.findByText("Perfil excluído.")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    expect(useEquipe.getState().roles.map((role) => role.id)).toEqual(
      ROLES_DEMO.map((role) => role.id),
    )
    expect(
      useEquipe.getState().funcionarios.find((f) => f.id === "pizzaria-caixa")?.rolesIds,
    ).toContain("caixa")
  })

  test("salvar um perfil avisa e o Desfazer volta às permissões de antes", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole("tab", { name: "Perfis de acesso" }))

    await usuario.click(screen.getByRole("button", { name: "Editar perfil Caixa" }))
    const janela = within(await screen.findByRole("dialog", { name: "Editar perfil" }))
    await usuario.click(janela.getByRole("checkbox", { name: "Cardápio: ver" }))
    await usuario.click(janela.getByRole("button", { name: "Salvar perfil" }))
    expect(await screen.findByText("Perfil atualizado.")).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }))

    expect(useEquipe.getState().roles.find((role) => role.id === "caixa")).toEqual(
      ROLES_DEMO.find((role) => role.id === "caixa"),
    )
  })
})

describe("PaginaEquipe: perfis de acesso", () => {
  async function abrirPerfis() {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole("tab", { name: "Perfis de acesso" }))
    return usuario
  }

  test("lista os seis perfis, com quantas pessoas usam cada um", async () => {
    await abrirPerfis()

    const tabela = screen.getByRole("table", { name: "Perfis de acesso" })
    for (const nome of ["Dono", "Gerente", "Caixa", "Cozinha", "Garçom", "Entregador"]) {
      expect(within(tabela).getByRole("row", { name: new RegExp(nome) })).toBeInTheDocument()
    }
    expect(
      within(screen.getByRole("row", { name: /Caixa/ })).getByText("2 pessoas"),
    ).toBeInTheDocument()
    const dono = within(screen.getByRole("row", { name: /Dono/ }))
    expect(dono.getByText("Protegido")).toBeInTheDocument()
    expect(screen.getByRole("row", { name: /Dono/ }).querySelector("[data-slot=badge]")).toBeNull()
  })

  test("novo perfil sem liberar nenhuma tela mostra o aviso", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Novo perfil" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo perfil" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome do perfil" }), "Ver financeiro")
    await usuario.click(janela.getByRole("button", { name: "Salvar perfil" }))

    expect(await screen.findByText("Libere ao menos uma tela.")).toBeInTheDocument()
  })

  test("cria um perfil liberando uma aba e depois dá para usar em funcionário", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Novo perfil" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo perfil" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome do perfil" }), "Ver financeiro")
    await usuario.click(janela.getByRole("checkbox", { name: "Financeiro: ver" }))
    await usuario.click(janela.getByRole("button", { name: "Salvar perfil" }))

    expect(await screen.findByRole("row", { name: /Ver financeiro/ })).toBeInTheDocument()
    expect(useEquipe.getState().roles.find((role) => role.id === "ver-financeiro")).toMatchObject({
      protegido: false,
      permissoes: { "aba:financeiro": ["ver"] },
    })
  })

  test("copiar de outro perfil traz as permissões dele", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Novo perfil" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo perfil" }))
    await usuario.click(janela.getByRole("combobox", { name: "Copiar de outro perfil" }))
    await usuario.click(screen.getByRole("option", { name: "Cozinha" }))

    expect(janela.getByRole("checkbox", { name: "Cozinha: editar" })).toBeChecked()
    expect(janela.getByRole("checkbox", { name: "Fila de pedidos: editar" })).toBeChecked()
    expect(janela.getByRole("checkbox", { name: "Cardápio: ver" })).not.toBeChecked()
  })

  test("marcar tudo e limpar", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Novo perfil" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo perfil" }))
    await usuario.click(janela.getByRole("button", { name: "Marcar tudo" }))
    expect(janela.getByRole("checkbox", { name: "Cardápio: excluir" })).toBeChecked()

    await usuario.click(janela.getByRole("button", { name: "Limpar" }))
    expect(janela.getByRole("checkbox", { name: "Cardápio: ver" })).not.toBeChecked()
  })

  test("editar um perfil salva as novas permissões", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Editar perfil Caixa" }))
    const janela = within(await screen.findByRole("dialog", { name: "Editar perfil" }))
    await usuario.click(janela.getByRole("checkbox", { name: "Cardápio: ver" }))
    await usuario.click(janela.getByRole("button", { name: "Salvar perfil" }))

    await screen.findByRole("table", { name: "Perfis de acesso" })
    expect(
      useEquipe.getState().roles.find((role) => role.id === "caixa")?.permissoes.cardapio,
    ).toEqual(["ver"])
  })

  test("o Dono abre só para ver, sem salvar e sem excluir", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Ver perfil Dono" }))
    const janela = within(await screen.findByRole("dialog", { name: "Perfil Dono" }))

    expect(janela.getByRole("checkbox", { name: "Cardápio: excluir" })).toBeDisabled()
    expect(janela.queryByRole("button", { name: "Salvar perfil" })).not.toBeInTheDocument()
  })

  test("excluir pede confirmação e solta o perfil dos funcionários", async () => {
    const usuario = await abrirPerfis()

    await usuario.click(screen.getByRole("button", { name: "Excluir perfil Caixa" }))
    await usuario.click(await screen.findByRole("button", { name: "Excluir perfil" }))

    expect(useEquipe.getState().roles.some((role) => role.id === "caixa")).toBe(false)
    expect(useEquipe.getState().funcionarios.every((f) => !f.rolesIds.includes("caixa"))).toBe(true)
  })

  test("o Dono não pode ser excluído", async () => {
    await abrirPerfis()

    expect(screen.getByRole("button", { name: "Excluir perfil Dono" })).toBeDisabled()
  })
})

describe("PaginaEquipe: fechar sem salvar", () => {
  test("o funcionário com campos mudados pergunta antes de fechar pelo Esc", async () => {
    const usuario = userEvent.setup()
    renderizar()
    await usuario.click(screen.getByRole("button", { name: "Novo funcionário" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo funcionário" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome" }), "Ana")

    await usuario.keyboard("{Escape}")
    expect(screen.getByRole("alertdialog", { name: "Descartar as mudanças?" })).toBeInTheDocument()
    await usuario.click(screen.getByRole("button", { name: "Descartar" }))

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Novo funcionário" })).not.toBeInTheDocument(),
    )
  })

  test("o perfil com campos mudados pergunta antes de fechar pelo Cancelar", async () => {
    const usuario = userEvent.setup()
    renderizar("?aba=perfis")
    await usuario.click(screen.getByRole("button", { name: "Novo perfil" }))
    const janela = within(screen.getByRole("dialog", { name: "Novo perfil" }))
    await usuario.type(janela.getByRole("textbox", { name: "Nome do perfil" }), "Estoquista")

    await usuario.click(janela.getByRole("button", { name: "Cancelar" }))
    await usuario.click(screen.getByRole("button", { name: "Continuar editando" }))

    expect(janela.getByRole("textbox", { name: "Nome do perfil" })).toHaveValue("Estoquista")
  })
})

describe("PaginaEquipe: permissões de quem usa", () => {
  test("quem só vê a Equipe não consegue criar nem editar", () => {
    verComoPerfil({ equipe: ["ver"] })
    renderizar()

    expect(screen.getByRole("button", { name: "Novo funcionário" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Editar Rafael Ribeiro" })).toBeDisabled()
    expect(screen.getByRole("switch", { name: "Rafael Ribeiro ativo" })).toBeDisabled()
  })
})
