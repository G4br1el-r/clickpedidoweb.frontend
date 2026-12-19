import { expect, test } from "@playwright/test"
import {
  abrirCardapio,
  caixa,
  esperarAnimacoes,
  esperarParado,
  verificarAcessibilidade,
  verificarSemRolagemHorizontal,
} from "./apoio"

test.describe("cabeçalho e barra", () => {
  test("a foto da loja fica ao fundo do topo, com o nome por cima e a régua logo abaixo", async ({
    page,
  }) => {
    await abrirCardapio(page)
    const foto = await caixa(page.getByTestId("foto-da-loja"))
    const nome = await caixa(page.getByRole("heading", { level: 1 }))
    const painel = await caixa(page.getByTestId("painel-loja"))
    expect(nome.y, "o nome fica dentro da foto").toBeGreaterThanOrEqual(foto.y)
    expect(nome.y + nome.height, "o nome fica dentro da foto").toBeLessThanOrEqual(
      foto.y + foto.height,
    )
    expect(painel.y, "a régua vem depois da foto").toBeGreaterThanOrEqual(foto.y + foto.height - 1)
    await verificarSemRolagemHorizontal(page)
  })

  test("grudada: marca e ações na primeira linha, categorias na segunda, de ponta a ponta", async ({
    page,
    viewport,
  }) => {
    const largura = viewport?.width ?? 0
    test.skip(largura < 768, "duas linhas só do tablet em diante")
    await abrirCardapio(page)
    await page.evaluate(() => window.scrollTo(0, 900))
    const barra = page.getByTestId("barra-navegacao")
    await expect(barra).toHaveAttribute("data-grudada", "true")
    await page.waitForTimeout(600)

    const sacola = await caixa(page.getByTestId("icone-sacola-fixo"))
    const chips = await caixa(barra.locator('[aria-current="true"]').locator(".."))
    const busca = await caixa(barra.getByRole("searchbox", { name: "Buscar no cardápio" }))

    const larguraMaxima = largura >= 1024 ? 1480 : 1120
    const borda = Math.max(0, (largura - larguraMaxima) / 2) + 24
    const folgaDireita = largura - (sacola.x + sacola.width)
    expect(Math.abs(folgaDireita - borda), "sacola na borda direita").toBeLessThanOrEqual(2)

    expect(chips.y, "categorias numa linha abaixo das ações").toBeGreaterThanOrEqual(
      busca.y + busca.height - 1,
    )
    expect(chips.x, "categorias começam na borda esquerda").toBeLessThanOrEqual(borda)

    if (largura >= 1280) {
      const marca = await caixa(barra.getByText("Casa da Pizza"))
      expect(Math.abs(marca.x - borda), "marca na borda esquerda").toBeLessThanOrEqual(48)
      expect(marca.y + marca.height, "marca acima das categorias").toBeLessThanOrEqual(chips.y + 1)
    } else {
      await expect(
        barra.getByText("Casa da Pizza"),
        "sem espaço, a marca sai da barra",
      ).toBeHidden()
    }
  })

  test("os três pontinhos abrem as opções (no celular estreito já ficam no topo, na barra grudada em telas maiores)", async ({
    page,
  }) => {
    await abrirCardapio(page)
    const estreito = (page.viewportSize()?.width ?? 0) < 420
    await expect(page.getByRole("button", { name: "Mais opções" })).toHaveCount(estreito ? 1 : 0)
    await page.evaluate(() => window.scrollTo(0, 900))
    const mais = page.getByRole("button", { name: "Mais opções" }).last()
    await expect(mais).toBeVisible()
    await esperarParado(mais)
    await mais.click()
    const menu = page.getByRole("menu")
    await expect(menu.getByRole("menuitem", { name: "A loja" })).toBeVisible()
    await expect(menu.getByRole("menuitem", { name: "Compartilhar" })).toBeVisible()
    await verificarAcessibilidade(page, '[role="menu"]')
    await menu.getByRole("menuitem", { name: "A loja" }).click()
    await expect(page.getByRole("dialog").getByText("Terça a domingo")).toBeVisible()
  })

  test("grudada: a busca já fica no campo da barra, sem clicar, e filtra na hora", async ({
    page,
    viewport,
  }) => {
    test.skip((viewport?.width ?? 0) < 768, "no celular a busca mora na barra de baixo")
    await abrirCardapio(page)
    await page.evaluate(() => window.scrollTo(0, 900))
    const barra = page.getByTestId("barra-navegacao")
    await expect(barra).toHaveAttribute("data-grudada", "true")
    await esperarAnimacoes(page)

    const campo = barra.getByRole("searchbox", { name: "Buscar no cardápio" })
    await expect(campo, "o campo aparece sem precisar de clique").toBeVisible()
    await expect(barra.getByRole("button", { name: /busca/i })).toHaveCount(0)
    await expect(
      barra.locator('[aria-current="true"]'),
      "as categorias seguem à vista",
    ).toBeVisible()

    await campo.fill("cal")
    await expect(page.getByTestId("produto-calzone")).toBeVisible()
    await expect(page.getByTestId("produto-mussarela")).toHaveCount(0)
    await expect(
      barra.locator('[aria-current="true"]'),
      "buscar não esconde as categorias",
    ).toBeVisible()
  })

  test("Pedidos é um botão contornado sobre a foto", async ({ page }) => {
    await abrirCardapio(page)
    const pedidos = page.getByTestId("barra-topo").getByRole("link", { name: "Pedidos" })
    await expect(pedidos).toBeVisible()
    await expect(pedidos).toHaveCSS("border-top-width", "1px")
    await expect(pedidos).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  })

  test("botões de ícone mostram dica no hover e tudo que clica tem a mãozinha", async ({
    page,
    viewport,
  }) => {
    test.skip((viewport?.width ?? 0) < 1024, "hover de mouse, no computador")
    await abrirCardapio(page)
    await page.getByTestId("icone-sacola").hover()
    await expect(page.getByRole("tooltip", { name: "Sua sacola" })).toBeVisible()
    const cursores = await page.evaluate(() =>
      [
        document.querySelector("[data-testid=icone-sacola]"),
        document.querySelector("[data-testid=barra-navegacao] [aria-current]"),
        document.querySelector("[data-testid=barra-topo] a"),
      ].map((elemento) => (elemento ? getComputedStyle(elemento).cursor : "ausente")),
    )
    expect(cursores).toEqual(["pointer", "pointer", "pointer"])
  })

  test("ao grudar, a barra não empurra a lista: o espaço dela no fluxo não muda", async ({
    page,
  }) => {
    await abrirCardapio(page)
    const barra = page.getByTestId("barra-navegacao")
    const antes = await caixa(barra)
    await page.evaluate(() => window.scrollTo(0, 900))
    await expect(barra).toHaveAttribute("data-grudada", "true")
    await esperarAnimacoes(page)
    const depois = await caixa(barra)
    expect(depois.height, "a altura no fluxo não cresce ao grudar").toBe(antes.height)

    const barraVisual = await caixa(barra.getByTestId("barra-navegacao-visual"))
    const marcador = page.getByTestId("produto-calabresa")
    await expect(marcador).toBeAttached()
    expect(barraVisual.y, "a barra visível continua no topo").toBeLessThanOrEqual(1)
  })

  test("ao desgrudar, a marca e as ações saem sem criar rolagem lateral", async ({ page }) => {
    await abrirCardapio(page)
    await page.evaluate(() => window.scrollTo(0, 900))
    const barra = page.getByTestId("barra-navegacao")
    await expect(barra).toHaveAttribute("data-grudada", "true")
    await esperarAnimacoes(page)

    const maiorSobra = await page.evaluate(async () => {
      window.scrollTo({ top: 0, behavior: "instant" })
      let maior = 0
      for (let quadro = 0; quadro < 45; quadro += 1) {
        await new Promise(requestAnimationFrame)
        maior = Math.max(maior, document.documentElement.scrollWidth - window.innerWidth)
      }
      return maior
    })
    expect(maiorSobra, "a página não fica mais larga que a tela").toBeLessThanOrEqual(0)
  })
})
