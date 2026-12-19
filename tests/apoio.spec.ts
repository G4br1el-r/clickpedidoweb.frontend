import { expect, test } from "@playwright/test"
import { esperarAnimacoes } from "./apoio"

const DURACAO_DA_ANIMACAO_MS = 200
const INICIO_AGENDADO_NO_FUTURO_MS = 10_000
const LIMITE_PARA_TERMINAR_MS = 2000
const ATRASO_ATE_A_ANIMACAO_APARECER_MS = 300
const DURACAO_DA_ANIMACAO_EM_CURSO_MS = 600

test("animação com início agendado no futuro toca agora e termina no estado final", async ({
  page,
}) => {
  await page.setContent(`<span id="selo">3</span>`)
  await page.evaluate(
    ({ duracao, adiantamento }) => {
      const selo = document.getElementById("selo")
      if (!selo) throw new Error("Sem o selo na página")
      const animacao = selo.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: duracao,
        fill: "both",
      })
      animacao.startTime = Number(document.timeline.currentTime) + adiantamento
    },
    { duracao: DURACAO_DA_ANIMACAO_MS, adiantamento: INICIO_AGENDADO_NO_FUTURO_MS },
  )

  const inicio = Date.now()
  await esperarAnimacoes(page)

  expect(Date.now() - inicio).toBeLessThan(LIMITE_PARA_TERMINAR_MS)
  await expect(page.locator("#selo")).toHaveCSS("opacity", "1")
})

test("animação agendada no futuro que aparece durante a espera também é realinhada", async ({
  page,
}) => {
  await page.setContent(`<span id="fundo"></span><span id="selo">3</span>`)
  await page.evaluate(
    ({ duracao, emCurso, adiantamento, atraso }) => {
      document
        .getElementById("fundo")
        ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: emCurso, fill: "both" })
      setTimeout(() => {
        const animacao = document
          .getElementById("selo")
          ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duracao, fill: "both" })
        if (animacao) animacao.startTime = Number(document.timeline.currentTime) + adiantamento
      }, atraso)
    },
    {
      duracao: DURACAO_DA_ANIMACAO_MS,
      emCurso: DURACAO_DA_ANIMACAO_EM_CURSO_MS,
      adiantamento: INICIO_AGENDADO_NO_FUTURO_MS,
      atraso: ATRASO_ATE_A_ANIMACAO_APARECER_MS,
    },
  )

  const inicio = Date.now()
  await esperarAnimacoes(page)

  expect(Date.now() - inicio).toBeLessThan(LIMITE_PARA_TERMINAR_MS)
  await expect(page.locator("#selo")).toHaveCSS("opacity", "1")
})

test("animação comum ainda é esperada até o fim", async ({ page }) => {
  await page.setContent(`<span id="selo">3</span>`)
  await page.evaluate((duracao) => {
    document
      .getElementById("selo")
      ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duracao, fill: "both" })
  }, DURACAO_DA_ANIMACAO_MS)

  await esperarAnimacoes(page)

  await expect(page.locator("#selo")).toHaveCSS("opacity", "1")
  expect(
    await page.evaluate(() => document.getAnimations().every((a) => a.playState === "finished")),
  ).toBe(true)
})
