import { expect, type Page, test } from "@playwright/test"
import { esperarAnimacoes } from "./apoio"

/** Sexta, 13/11/2026, 20:30: os pedidos de demonstração saem sempre iguais. */
const AGORA = new Date("2026-11-13T20:30:00-03:00")
const LARGURA_DO_COMPUTADOR = 1920
const ALTURA_PARA_A_SECAO_INTEIRA = 2400

test.use({ timezoneId: "America/Sao_Paulo" })

/**
 * O painel rola só o miolo, então a página nunca passa da janela e o `fullPage` sozinho corta o
 * que fica abaixo da dobra. A janela cresce até caber o miolo inteiro e volta depois da foto.
 */
async function fotoDoPainelInteiro(page: Page, nome: string) {
  const janela = page.viewportSize()
  if (!janela) throw new Error("Sem tamanho de janela para a foto do painel")
  const altura = await page
    .locator("[data-slot=sidebar-inset]")
    .evaluate((miolo) => miolo.scrollHeight + window.innerHeight - miolo.clientHeight)
  await page.setViewportSize({ width: janela.width, height: Math.max(janela.height, altura) })
  await esperarAnimacoes(page)
  await expect(page).toHaveScreenshot(nome, { fullPage: true })
  await page.setViewportSize(janela)
}

/** Cada teste começa com o painel de fábrica. */
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(AGORA)
  await page.addInitScript(() => {
    localStorage.removeItem("clickpedido-admin")
    localStorage.removeItem("clickpedido-admin-segmento")
    localStorage.removeItem("clickpedido-admin-metas")
    localStorage.setItem(
      "clickpedido-admin-exibicao-de-pedidos",
      JSON.stringify({ state: { segundosDosProntos: 0 }, version: 1 }),
    )
  })
})

for (const tema of ["light", "dark"] as const) {
  test(`painel farmácia: receitas (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.addInitScript(() =>
      localStorage.setItem(
        "clickpedido-admin-segmento",
        JSON.stringify({ state: { segmento: "farmacia" }, version: 1 }),
      ),
    )
    await page.goto("/admin/receitas")
    await expect(page.getByRole("article").first()).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-farmacia-receitas-${tema}.png`)
  })

  test(`painel farmácia: lotes e validade (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.addInitScript(() =>
      localStorage.setItem(
        "clickpedido-admin-segmento",
        JSON.stringify({ state: { segmento: "farmacia" }, version: 1 }),
      ),
    )
    await page.goto("/admin/validade")
    await expect(page.getByRole("table", { name: "Lotes" })).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-farmacia-validade-${tema}.png`)
  })

  test(`painel: visão geral (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin")
    await expect(page.getByRole("region", { name: "Hoje" })).toBeVisible({ timeout: 15_000 })
    await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible()
    // A foto esconde o cursor dos campos com um estilo; antes da hidratação, o React o vê como diferença.
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-visao-geral-${tema}.png`)
  })

  for (const aba of [
    "vendas",
    "produtos",
    "clientes",
    "operacao",
    "entrega",
    "financeiro",
  ] as const) {
    test(`painel: visão geral, aba ${aba} (${tema})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
      await page.goto(`/admin?aba=${aba}`)
      const bloco = {
        vendas: "Canais de venda",
        produtos: "Mais vendidos",
        clientes: "Melhores clientes",
        operacao: "Cancelamentos por motivo",
        entrega: "Por motoboy",
        financeiro: "Formas de pagamento",
      }[aba]
      await expect(page.getByRole("region", { name: bloco })).toBeVisible({ timeout: 15_000 })
      await page.waitForLoadState("networkidle")
      await esperarAnimacoes(page)
      await fotoDoPainelInteiro(page, `painel-visao-geral-${aba}-${tema}.png`)
    })
  }

  // A aba de cada segmento: Agenda no salão, Farmácia e Pesagem no açougue.
  for (const [segmento, aba, bloco] of [
    ["salao", "agenda", "Serviços mais agendados"],
    ["farmacia", "farmacia", "Saldo dos controlados"],
    ["acougue", "pesagem", "Retiradas por dia"],
  ] as const) {
    test(`painel: visão geral, aba ${aba} (${tema})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
      await page.addInitScript((escolhido) => {
        localStorage.setItem(
          "clickpedido-admin-segmento",
          JSON.stringify({ state: { segmento: escolhido }, version: 1 }),
        )
      }, segmento)
      await page.goto(`/admin?aba=${aba}`)
      await expect(page.getByRole("region", { name: bloco })).toBeVisible({ timeout: 15_000 })
      await page.waitForLoadState("networkidle")
      await esperarAnimacoes(page)
      await fotoDoPainelInteiro(page, `painel-visao-geral-${aba}-${tema}.png`)
    })
  }

  test(`painel: visão geral, abas com a página rolada (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin?aba=vendas")
    const mapa = page.getByRole("region", { name: "Quando a loja vende" })
    await expect(mapa).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await mapa.scrollIntoViewIfNeeded()
    await esperarAnimacoes(page)
    // Só a tela visível: no celular, a barra de abas fica presa embaixo do cabeçalho.
    await expect(page).toHaveScreenshot(`painel-visao-geral-abas-rolada-${tema}.png`)
  })

  test(`painel: pedidos (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/pedidos")
    await expect(page.getByRole("table")).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-pedidos-${tema}.png`)
  })

  test(`painel: detalhes do pedido pago em andamento (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/pedidos?status=em-preparo")
    await expect(page.getByRole("table")).toBeVisible({ timeout: 15_000 })
    await page
      .getByRole("button", { name: /^Abrir o pedido #/ })
      .first()
      .click()
    const detalhes = page.getByRole("dialog")
    await detalhes.getByRole("button", { name: "Marcar como pago" }).click()
    await expect(detalhes.getByRole("button", { name: "Marcar como pago" })).toBeHidden()
    await page.addStyleTag({ content: "[data-sonner-toaster] { display: none !important; }" })
    await page.mouse.move(0, 0)
    await expect(detalhes.getByRole("button", { name: "Cancelar pedido" })).toBeVisible()
    await esperarAnimacoes(page)
    await expect(detalhes).toHaveScreenshot(`painel-pedido-detalhes-${tema}.png`)
  })

  test(`painel: menu do lote de pedidos (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/pedidos?status=em-preparo")
    await expect(page.getByRole("table")).toBeVisible({ timeout: 15_000 })
    await page
      .getByRole("checkbox", { name: /^Selecionar o pedido #/ })
      .first()
      .click()
    await page.getByRole("button", { name: "Mais ações do lote" }).click()
    const menu = page.getByRole("menu")
    await expect(menu.getByRole("menuitem", { name: "Baixar CSV da seleção" })).toBeVisible()
    await esperarAnimacoes(page)
    await expect(menu).toHaveScreenshot(`painel-pedidos-menu-do-lote-${tema}.png`)
  })

  test(`painel: fila (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/fila")
    await expect(page.locator("article").first()).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-fila-${tema}.png`)
  })

  test(`painel: PDV (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/pdv")
    await expect(page.getByRole("button", { name: /^Adicionar / }).first()).toBeVisible({
      timeout: 15_000,
    })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-pdv-${tema}.png`)
  })

  test(`painel: PDV com itens na caixa (${tema})`, async ({ page }, info) => {
    test.skip((info.project.use.viewport?.width ?? 0) < 1024, "No celular a caixa abre pela barra")
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/pdv")
    // Um produto sem opções (preço do cardápio, só leitura) e um avulso (preço digitado).
    await page
      .getByRole("button", { name: /^Adicionar .*\d$/ })
      .first()
      .click({ timeout: 15_000 })
    await page.getByRole("button", { name: "Lançar item avulso" }).click()
    await page.getByLabel("Item avulso", { exact: true }).fill("Água")
    await page.getByLabel("Valor", { exact: true }).fill("5")
    await page.getByRole("button", { name: "Incluir item avulso" }).click()
    const venda = page.getByRole("region", { name: "Venda", exact: true })
    await expect(venda.getByRole("listitem", { name: "Água" })).toBeVisible()
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await expect(venda).toHaveScreenshot(`painel-pdv-caixa-${tema}.png`)
  })

  test(`painel: cozinha (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/cozinha")
    await expect(page.locator("article").first()).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-cozinha-${tema}.png`)
  })

  test(`painel: mesas e comanda (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/mesas")
    const ocupada = page.getByRole("button", { name: /^Mesa \d+$/ }).filter({ hasText: "Ocupada" })
    await expect(ocupada.first()).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-mesas-${tema}.png`)

    await ocupada.first().click()
    await expect(page.getByRole("list", { name: "Itens da comanda" })).toBeVisible()
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-comanda-${tema}.png`)
  })

  test(`painel: garçom (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/garcom")
    await expect(page.getByRole("button", { name: /^Adicionar / }).first()).toBeVisible({
      timeout: 15_000,
    })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-garcom-${tema}.png`)
  })

  test(`painel: agendamentos do salão (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.addInitScript(() => {
      localStorage.setItem(
        "clickpedido-admin-segmento",
        JSON.stringify({ state: { segmento: "salao" }, version: 1 }),
      )
    })
    // Terça, o dia mais cheio da demonstração.
    await page.goto("/admin/agendamentos?dia=2026-11-17")
    const dia = page.getByRole("region", { name: "Agenda do dia" })
    await expect(dia.getByRole("button").filter({ hasText: " · " }).first()).toBeVisible({
      timeout: 15_000,
    })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-agenda-${tema}.png`)

    await page.getByRole("button", { name: "Novo agendamento" }).click()
    const janela = page.getByRole("dialog", { name: "Novo agendamento" })
    await janela.getByRole("checkbox").first().click()
    // Sábado, 14, ainda tem horários livres.
    await janela.getByRole("button", { name: /^sábado, 14 de novembro/ }).click()
    await expect(janela.getByRole("radiogroup", { name: "Horário" })).toBeVisible()
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-novo-agendamento-${tema}.png`)
  })

  test(`painel: motoboys, bairros e configurações (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/motoboys")
    await expect(page.getByRole("row").nth(1)).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-motoboys-${tema}.png`)

    await page.goto("/admin/bairros")
    await expect(page.getByRole("table", { name: "Bairros" })).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-bairros-${tema}.png`)

    await page.goto("/admin/loja")
    await expect(page.getByRole("textbox", { name: "Nome da loja" })).toBeVisible({
      timeout: 15_000,
    })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-loja-${tema}.png`)
  })

  test(`painel: estoque e contagem (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/estoque")
    await expect(page.getByRole("table", { name: "Estoque" })).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-estoque-${tema}.png`)

    const primeira = page.getByRole("table", { name: "Estoque" }).getByRole("row").nth(1)
    // A régua fica acima da tabela: em tela baixa, a linha chega rolando a página para baixo.
    await primeira.scrollIntoViewIfNeeded()
    // No celular, a situação e as ações cabem na linha, sem rolagem lateral.
    await expect(primeira.getByText("Zerado").filter({ visible: true })).toBeInViewport()
    await expect(primeira.getByRole("button", { name: /^Ações de / })).toBeInViewport()
    await primeira.getByRole("button", { name: /^Ações de / }).click()
    await page.getByRole("menuitem", { name: "Contagem" }).click()
    const janela = page.getByRole("dialog", { name: /^Contagem de / })
    await janela.getByLabel("Quantidade contada").fill("12")
    await esperarAnimacoes(page)
    await expect(janela).toHaveScreenshot(`painel-estoque-contagem-${tema}.png`)
  })

  test(`painel: pesagem do açougue (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.addInitScript(() => {
      localStorage.setItem(
        "clickpedido-admin-segmento",
        JSON.stringify({ state: { segmento: "acougue" }, version: 1 }),
      )
    })
    await page.goto("/admin/pedidos?pagamento=pagar-apos-pesagem&status=recebido,em-preparo,pronto")
    await page.getByRole("table").getByRole("row").nth(1).click({ timeout: 15_000 })
    const pesagem = page.getByRole("region", { name: "Pesagem" })
    await expect(pesagem.getByRole("textbox").first()).toBeVisible()
    await pesagem.getByRole("textbox").first().fill("620")
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-pesagem-${tema}.png`)
  })

  test(`painel: combo da adega no formulário (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.addInitScript(() => {
      localStorage.setItem(
        "clickpedido-admin-segmento",
        JSON.stringify({ state: { segmento: "adega" }, version: 1 }),
      )
    })
    await page.goto("/admin/cardapio?produto=prod-master-black-combo-2-gelo")
    const formulario = page.getByRole("dialog")
    await expect(formulario.getByText("Ligada a GELO DE COCO")).toBeVisible({ timeout: 15_000 })
    await formulario.getByText("Ligada a GELO DE COCO").scrollIntoViewIfNeeded()
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-combo-adega-${tema}.png`)
  })

  test(`painel: linhas do cardápio (${tema})`, async ({ page }) => {
    const largura = page.viewportSize()?.width ?? LARGURA_DO_COMPUTADOR
    await page.setViewportSize({ width: largura, height: ALTURA_PARA_A_SECAO_INTEIRA })
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/cardapio?categoria=cat-tradicionais")
    const secao = page.getByRole("region", { name: /^Tradicionais/ })
    const linhas = secao.getByRole("listitem")
    await expect(linhas.first()).toBeVisible({ timeout: 15_000 })
    await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" })
    await linhas.nth(0).getByRole("switch").nth(1).click()
    await linhas.nth(1).getByRole("switch").nth(0).click()
    await expect(linhas.nth(0).getByRole("switch").nth(1)).not.toBeChecked()
    await page.mouse.move(0, 0)
    await esperarAnimacoes(page)
    await expect(secao).toHaveScreenshot(`painel-cardapio-linhas-${tema}.png`)
  })

  test(`painel: cardápio e formulário (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/cardapio?categoria=cat-tradicionais")
    await expect(
      page
        .getByRole("listitem")
        .filter({ has: page.getByRole("button", { name: "Editar" }) })
        .first(),
    ).toBeVisible({
      timeout: 15_000,
    })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-cardapio-${tema}.png`)

    await page.getByRole("button", { name: "Editar" }).first().click()
    const formulario = page.getByRole("dialog")
    await expect(formulario.getByRole("button", { name: "Salvar produto" })).toBeVisible()
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-produto-${tema}.png`)
  })

  test(`painel: editor de aparência (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/configuracoes")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole("link", { name: /Identidade/ }).first()).toBeVisible()
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await fotoDoPainelInteiro(page, `painel-configuracoes-${tema}.png`)

    await page.goto("/admin/configuracoes/identidade")
    await expect(page.getByRole("textbox", { name: "Nome da loja" })).toBeVisible({
      timeout: 15_000,
    })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await expect(page).toHaveScreenshot(`painel-configuracoes-identidade-${tema}.png`)
  })

  test(`painel: busca de configurações na barra lateral (${tema})`, async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 1024, "no celular a barra lateral fica num painel à parte")
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" })
    await page.goto("/admin/configuracoes")
    const busca = page.getByRole("textbox", { name: "Buscar configuração" })
    await expect(busca).toBeVisible({ timeout: 15_000 })
    await page.waitForLoadState("networkidle")
    await esperarAnimacoes(page)
    await busca.focus()
    const grupo = page.locator('[data-sidebar="group"]').filter({ has: busca })
    await expect(grupo).toHaveScreenshot(`painel-busca-configuracoes-${tema}.png`)
  })
}
