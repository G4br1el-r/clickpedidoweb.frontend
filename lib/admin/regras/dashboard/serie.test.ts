import { describe, expect, test } from "vitest"
import type { DiaDaSerie } from "./resumo"
import { larguraMaximaDaBarra, legendaDoDia } from "./serie"

const dia = (hoje: boolean): DiaDaSerie => ({
  data: new Date(2026, 10, 13),
  faturamento: 200,
  pedidos: 5,
  hoje,
  pico: false,
})

describe("legendaDoDia", () => {
  const agora = new Date(2026, 10, 13, 20, 30)

  test("dia fechado mostra só o dia da semana e a data", () => {
    expect(legendaDoDia(dia(false), agora)).toBe("sexta-feira, 13/11")
  })

  test("hoje avisa que o dia ainda está aberto, até a hora atual", () => {
    expect(legendaDoDia(dia(true), agora)).toBe("sexta-feira, 13/11 · até 20:30")
  })
})

describe("larguraMaximaDaBarra", () => {
  test("poucos dias ganham barras mais largas que muitos dias", () => {
    expect(larguraMaximaDaBarra(7)).toBe(56)
    expect(larguraMaximaDaBarra(14)).toBe(40)
    expect(larguraMaximaDaBarra(30)).toBe(24)
  })
})
