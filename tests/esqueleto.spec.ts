import { expect, test } from "@playwright/test"
import { abrirSoOEsqueleto, esperarAnimacoes } from "./apoio"

const LIMITE_DE_DESLOCAMENTO = 0.1

type EntradaDeDeslocamento = PerformanceEntry & { value: number; hadRecentInput: boolean }

test("o carregando do servidor não cita nenhuma loja", async ({ page }) => {
  await abrirSoOEsqueleto(page)

  const espera = page.getByRole("status", { name: "Carregando cardápio" })
  await expect(espera).toBeVisible()
  await expect(page.getByTestId("cabecalho-loja")).toHaveCount(0)
  await expect(espera).not.toContainText("Acendendo o forno")
  await expect(espera).not.toContainText("Casa da Pizza")
})

test("o cardápio entra no lugar do carregando sem deslocar a tela", async ({ page }) => {
  const soltarScripts = await abrirSoOEsqueleto(page)
  await page.evaluate(() => {
    const janela = window as unknown as { __deslocamento: number }
    janela.__deslocamento = 0
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries() as EntradaDeDeslocamento[]) {
        if (!entrada.hadRecentInput) janela.__deslocamento += entrada.value
      }
    }).observe({ type: "layout-shift", buffered: true })
  })

  await soltarScripts()
  await expect(page.getByTestId("cabecalho-loja")).toBeVisible()
  await expect(page.locator("section[id^=categoria-]").first()).toBeVisible()
  await esperarAnimacoes(page)

  const deslocamento = await page.evaluate(
    () => (window as unknown as { __deslocamento: number }).__deslocamento,
  )
  expect(deslocamento).toBeLessThanOrEqual(LIMITE_DE_DESLOCAMENTO)
})
