import { expect, type Page, test } from "@playwright/test"
import { escolherUsuarioDoPainel } from "./apoio"

const AGORA = new Date("2026-11-13T20:30:00-03:00")
const ESPERA_DOS_DADOS = 30_000
const LARGURA_DA_LATERAL_FIXA_PX = 1024

test.use({
  timezoneId: "America/Sao_Paulo",
  storageState: { cookies: [], origins: [] },
})

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000)
  await page.clock.setFixedTime(AGORA)
  await page.emulateMedia({ reducedMotion: "reduce" })
})

async function verComo(page: Page, nome: string) {
  await escolherUsuarioDoPainel(page, nome)
  await expect(page.getByText(`Agora vendo como ${nome}`)).toBeVisible()
}

test("o Dono vê a Equipe, os funcionários e os perfis de acesso da loja", async ({ page }) => {
  await page.goto("/admin/equipe")

  await expect(page.getByRole("heading", { level: 1, name: "Equipe e acessos" })).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })
  const funcionarios = page.getByRole("table", { name: "Funcionários" })
  await expect(funcionarios.getByRole("row", { name: /Marcos Duarte/ })).toContainText("Dono")
  await expect(funcionarios.getByRole("row", { name: /Rafael Ribeiro/ })).toContainText("Centro")

  await page.getByRole("tab", { name: "Perfis de acesso" }).click()
  const perfis = page.getByRole("table", { name: "Perfis de acesso" })
  for (const nome of ["Dono", "Gerente", "Caixa", "Cozinha", "Garçom", "Entregador"]) {
    await expect(perfis.getByRole("row", { name: new RegExp(nome) })).toBeVisible()
  }
})

test("ver como o Caixa mostra só PDV e Pedidos, e a Equipe fica sem acesso", async ({ page }) => {
  await page.goto("/admin/equipe")
  await expect(page.getByRole("heading", { level: 1, name: "Equipe e acessos" })).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })

  await verComo(page, "Rafael Ribeiro")

  const larguraDaTela = page.viewportSize()?.width ?? 0
  if (larguraDaTela < LARGURA_DA_LATERAL_FIXA_PX) {
    await page.getByRole("button", { name: "Toggle Sidebar" }).first().click()
  }
  const menu = page.locator("[data-slot=sidebar]").last()
  await expect(menu.getByRole("link", { name: "PDV" })).toBeVisible()
  await expect(menu.getByRole("link", { name: "Pedidos" })).toBeVisible()
  await expect(menu.getByRole("link", { name: "Cardápio" })).toHaveCount(0)
  if (larguraDaTela < LARGURA_DA_LATERAL_FIXA_PX) await page.keyboard.press("Escape")
  await expect(page.getByText("Sem acesso a Equipe e acessos")).toBeVisible()
  await expect(page.getByRole("link", { name: "Ir para PDV" })).toBeVisible()
  await expect(page.getByRole("button", { name: /^Filial:/ })).toHaveCount(0)
})

test("a Cozinha só enxerga a filial dela", async ({ page }) => {
  await page.goto("/admin/cozinha")
  await expect(
    page
      .getByRole("button", { name: "Demonstração" })
      .or(page.getByRole("button", { name: /^Contexto do painel/ }))
      .first(),
  ).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })

  await verComo(page, "Camila Pires")

  await expect(page.getByRole("heading", { level: 1, name: "Cozinha" })).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })
  await expect(page.getByRole("button", { name: /^Filial:/ })).toHaveCount(0)
})

test("cria um perfil só de ver o cardápio, atribui a uma pessoa e o botão fica travado", async ({
  page,
}) => {
  await page.goto("/admin/equipe")
  await expect(page.getByRole("heading", { level: 1, name: "Equipe e acessos" })).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })

  await page.getByRole("tab", { name: "Perfis de acesso" }).click()
  await page.getByRole("button", { name: "Novo perfil" }).click()
  const janelaDoPerfil = page.getByRole("dialog", { name: "Novo perfil" })
  await janelaDoPerfil.getByRole("textbox", { name: "Nome do perfil" }).fill("Somente cardápio")
  await janelaDoPerfil.getByRole("checkbox", { name: "Cardápio: ver" }).click()
  await janelaDoPerfil.getByRole("button", { name: "Salvar perfil" }).click()
  await expect(page.getByRole("row", { name: /Somente cardápio/ })).toBeVisible()

  await page.getByRole("tab", { name: "Funcionários" }).click()
  await page.getByRole("button", { name: "Novo funcionário" }).click()
  const janela = page.getByRole("dialog", { name: "Novo funcionário" })
  await janela.getByRole("textbox", { name: "Nome" }).fill("Ana Souza")
  await janela.getByRole("textbox", { name: "Telefone" }).fill("12991112233")
  await janela.getByRole("textbox", { name: "E-mail" }).fill("ana@loja.com")
  await janela.getByRole("checkbox", { name: "Somente cardápio" }).click()
  await janela.getByRole("checkbox", { name: "Todas as filiais, inclusive as futuras" }).click()
  await janela.getByRole("button", { name: "Salvar funcionário" }).click()
  await expect(page.getByRole("row", { name: /Ana Souza/ })).toBeVisible()

  await verComo(page, "Ana Souza")
  await page.goto("/admin/cardapio")

  await expect(page.getByRole("heading", { level: 1, name: "Cardápio" })).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })
  await expect(page.getByRole("button", { name: "Novo produto" })).toBeDisabled()
})

test("o Dono não consegue se desativar quando só ele cuida da Equipe", async ({ page }) => {
  await page.goto("/admin/equipe")
  await expect(page.getByRole("heading", { level: 1, name: "Equipe e acessos" })).toBeVisible({
    timeout: ESPERA_DOS_DADOS,
  })

  await page.getByRole("switch", { name: "Marcos Duarte ativo" }).click()

  await expect(
    page.getByText("A loja precisa ter ao menos um funcionário ativo com acesso à Equipe."),
  ).toBeVisible()
  await expect(page.getByRole("switch", { name: "Marcos Duarte ativo" })).toBeChecked()
})
