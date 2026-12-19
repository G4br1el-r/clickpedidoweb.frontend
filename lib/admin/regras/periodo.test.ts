import { describe, expect, test } from "vitest"
import {
  chegaAteHoje,
  cliqueNoCalendario,
  normalizarPeriodo,
  parametrosDoPeriodo,
  periodoAnterior,
  periodoDoAtalho,
  rotuloDoPeriodo,
} from "./periodo"

const AGORA = new Date(2026, 10, 13, 20, 30)
const dia = (data: Date) => data.toLocaleDateString("pt-BR")

describe("periodoDoAtalho", () => {
  test("cada atalho vira um intervalo de dias que termina hoje", () => {
    const casos = {
      hoje: ["13/11/2026", "13/11/2026"],
      ontem: ["12/11/2026", "12/11/2026"],
      "7d": ["07/11/2026", "13/11/2026"],
      "15d": ["30/10/2026", "13/11/2026"],
      "30d": ["15/10/2026", "13/11/2026"],
      mes: ["01/11/2026", "13/11/2026"],
    } as const
    for (const [atalho, [de, ate]] of Object.entries(casos)) {
      const periodo = periodoDoAtalho(atalho as keyof typeof casos, AGORA)
      expect([dia(periodo.de), dia(periodo.ate)]).toEqual([de, ate])
    }
  })
})

describe("periodoAnterior", () => {
  test("tem o mesmo tamanho e termina na véspera", () => {
    const anterior = periodoAnterior(periodoDoAtalho("7d", AGORA))
    expect([dia(anterior.de), dia(anterior.ate)]).toEqual(["31/10/2026", "06/11/2026"])
  })
})

describe("normalizarPeriodo", () => {
  test("sem datas, são os últimos 7 dias", () => {
    const periodo = normalizarPeriodo({}, AGORA)
    expect([dia(periodo.de), dia(periodo.ate)]).toEqual(["07/11/2026", "13/11/2026"])
    expect(periodo.atalho).toBe("7d")
  })

  test("lê as datas do endereço e reconhece o atalho", () => {
    const periodo = normalizarPeriodo({ de: "2026-11-01", ate: "2026-11-13" }, AGORA)
    expect([dia(periodo.de), dia(periodo.ate)]).toEqual(["01/11/2026", "13/11/2026"])
    expect(periodo.atalho).toBe("mes")

    const livre = normalizarPeriodo({ de: "2026-11-02", ate: "2026-11-05" }, AGORA)
    expect(livre.atalho).toBeUndefined()
  })

  test("datas inválidas ou invertidas voltam aos últimos 7 dias", () => {
    for (const datas of [
      { de: "ontem", ate: "2026-11-13" },
      { de: "2026-11-10", ate: "2026-11-02" },
    ]) {
      expect(dia(normalizarPeriodo(datas, AGORA).de)).toBe("07/11/2026")
    }
  })

  test("não passa de hoje nem de 90 dias", () => {
    const futuro = normalizarPeriodo({ de: "2026-11-10", ate: "2026-12-25" }, AGORA)
    expect(dia(futuro.ate)).toBe("13/11/2026")

    const longo = normalizarPeriodo({ de: "2026-01-01", ate: "2026-11-13" }, AGORA)
    expect([dia(longo.de), dia(longo.ate)]).toEqual(["16/08/2026", "13/11/2026"])
  })
})

describe("rotuloDoPeriodo", () => {
  test("atalho vira o nome por extenso", () => {
    expect(rotuloDoPeriodo(normalizarPeriodo({}, AGORA))).toBe("Últimos 7 dias")
    expect(rotuloDoPeriodo({ ...periodoDoAtalho("hoje", AGORA), atalho: "hoje" })).toBe("Hoje")
    expect(rotuloDoPeriodo({ ...periodoDoAtalho("30d", AGORA), atalho: "30d" })).toBe(
      "Últimos 30 dias",
    )
    expect(rotuloDoPeriodo({ ...periodoDoAtalho("mes", AGORA), atalho: "mes" })).toBe("Este mês")
  })

  test("datas escolhidas no calendário viram o intervalo", () => {
    expect(rotuloDoPeriodo(normalizarPeriodo({ de: "2026-11-02", ate: "2026-11-09" }, AGORA))).toBe(
      "02/11 a 09/11",
    )
  })

  test("um dia só mostra só a data", () => {
    expect(rotuloDoPeriodo(normalizarPeriodo({ de: "2026-11-05", ate: "2026-11-05" }, AGORA))).toBe(
      "05/11",
    )
  })
})

describe("cliqueNoCalendario", () => {
  const primeiro = new Date(2026, 11, 5)
  const segundo = new Date(2026, 11, 1)

  test("sem começo marcado, o clique marca o começo", () => {
    expect(cliqueNoCalendario(null, primeiro)).toEqual({ inicio: primeiro })
  })

  test("com o começo marcado, o clique fecha o período, em qualquer ordem", () => {
    expect(cliqueNoCalendario(primeiro, segundo)).toEqual({ de: segundo, ate: primeiro })
    expect(cliqueNoCalendario(segundo, primeiro)).toEqual({ de: segundo, ate: primeiro })
  })

  test("o mesmo dia duas vezes vira um dia só", () => {
    expect(cliqueNoCalendario(primeiro, new Date(2026, 11, 5, 15))).toEqual({
      de: primeiro,
      ate: primeiro,
    })
  })
})

describe("parametrosDoPeriodo", () => {
  test("monta o de e o ate do endereço de Pedidos", () => {
    expect(
      parametrosDoPeriodo({ de: new Date(2026, 10, 2), ate: new Date(2026, 10, 13, 23) }),
    ).toBe("de=2026-11-02&ate=2026-11-13")
  })
})

describe("chegaAteHoje", () => {
  const AGORA = new Date(2026, 10, 13, 20, 30)

  test("o período que termina hoje está ao vivo", () => {
    expect(chegaAteHoje({ de: new Date(2026, 10, 7), ate: new Date(2026, 10, 13) }, AGORA)).toBe(
      true,
    )
  })

  test("o período que terminou ontem ou antes não muda mais", () => {
    expect(
      chegaAteHoje({ de: new Date(2026, 10, 1), ate: new Date(2026, 10, 12, 23, 59) }, AGORA),
    ).toBe(false)
  })
})
