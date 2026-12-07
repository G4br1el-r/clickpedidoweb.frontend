import { expect, test } from "@playwright/test"
import { botaoDaFilialDoPainel, escolherFilialDoPainel, esperarAnimacoes } from "./apoio"

const AGORA = new Date("2026-11-13T20:30:00-03:00")
const ESPERA_DOS_DADOS = 30_000

test.use({
  timezoneId: "America/Sao_Paulo",
  storageState: { cookies: [], origins: [] },
})

test("vitrine: no primeiro acesso já abre na primeira filial, sem janela, e troca pelo topo", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.getByRole("dialog", { name: "Escolha a filial" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Filial: Centro" }).first()).toBeVisible()
  await expect(page.getByRole("heading", { level: 1, name: "Casa da Pizza" })).toBeVisible()

  await page.getByRole("button", { name: "Filial: Centro" }).first().click()
  await page.getByRole("menuitemradio", { name: /Burger House/ }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Burger House" })).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("data-loja", "burger-house")
  await expect(page.getByText("Filial trocada para Burger House")).toBeVisible()
  await esperarAnimacoes(page)

  await page.getByRole("button", { name: "Filial: Burger House" }).first().click()
  await page.getByRole("menuitemradio", { name: /Centro/ }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Casa da Pizza" })).toBeVisible()
  await expect(page.getByTestId("produto-calabresa")).toBeVisible()
})

test("vitrine: a filial escolhida continua depois de recarregar", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Filial: Centro" }).first().click()
  await page.getByRole("menuitemradio", { name: /Zona Sul/ }).click()
  await expect(page.getByRole("button", { name: "Filial: Zona Sul" }).first()).toBeVisible()

  await page.reload()

  await expect(page.getByRole("button", { name: "Filial: Zona Sul" }).first()).toBeVisible()
  await expect(page.getByRole("dialog", { name: "Escolha a filial" })).toHaveCount(0)
})

test.describe("painel", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(90_000)
    await page.clock.setFixedTime(AGORA)
    await page.emulateMedia({ reducedMotion: "reduce" })
  })

  test("o resumo consolidado compara as filiais e cada filial mostra só os números dela", async ({
    page,
  }) => {
    await page.goto("/admin")
    await expect(botaoDaFilialDoPainel(page, "Todas as filiais")).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })
    const porFilial = page.getByRole("region", { name: "Por filial" })
    await expect(porFilial).toBeVisible({ timeout: ESPERA_DOS_DADOS })
    const tabela = porFilial.getByRole("table", { name: "Por filial" })
    for (const nome of ["Centro", "Zona Sul", "Burger House"]) {
      await expect(tabela.getByRole("cell", { name: nome })).toBeVisible()
    }

    await escolherFilialDoPainel(page, "Todas as filiais", /Zona Sul/)

    await expect(botaoDaFilialDoPainel(page, "Zona Sul")).toBeVisible()
    await expect(page.getByRole("region", { name: "Por filial" })).toHaveCount(0)
    await expect(page.getByRole("region", { name: "Hoje" })).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })
  })

  test("o PDV pede uma filial e abre depois de escolher", async ({ page }) => {
    await page.goto("/admin/pdv")
    await expect(page.getByText("PDV funciona em uma filial por vez")).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })

    await page.getByRole("button", { name: "Zona Sul" }).click()

    await expect(page.getByText("PDV funciona em uma filial por vez")).toHaveCount(0)
    await expect(page.getByRole("heading", { level: 1, name: "PDV" })).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })
  })

  test("a fila consolidada identifica a filial de cada pedido", async ({ page }) => {
    await page.goto("/admin/fila")
    await expect(page.getByRole("heading", { level: 1, name: "Fila de pedidos" })).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })
    await expect(page.getByText("Burger House").first()).toBeVisible({ timeout: ESPERA_DOS_DADOS })
    await expect(page.getByText("Zona Sul").first()).toBeVisible()
  })

  test("a tela Filiais lista as filiais e cria uma nova", async ({ page }) => {
    await page.goto("/admin/filiais")
    await expect(page.getByRole("table", { name: "Filiais" })).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })
    await expect(page.getByRole("row", { name: /Burger House/ })).toContainText("Negócio próprio")

    await page.getByRole("button", { name: "Nova filial" }).click()
    const janela = page.getByRole("dialog", { name: "Nova filial" })
    await janela.getByRole("textbox", { name: "Nome da filial" }).fill("Zona Norte")
    await janela.getByRole("textbox", { name: "Endereço" }).fill("Rua das Palmeiras, 50")
    await janela.getByRole("textbox", { name: "Telefone" }).fill("12991112233")
    await janela.getByRole("textbox", { name: "Taxa padrão de entrega" }).fill("7")
    await janela.getByRole("button", { name: "Salvar filial" }).click()

    await expect(page.getByRole("row", { name: /Zona Norte/ })).toBeVisible({
      timeout: ESPERA_DOS_DADOS,
    })
    await escolherFilialDoPainel(page, "Todas as filiais", /Zona Norte/)
    await expect(botaoDaFilialDoPainel(page, "Zona Norte")).toBeVisible()
  })
})
