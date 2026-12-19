import { describe, expect, test } from "vitest"
import { assinaturaDoAviso, avisosDaCentral } from "./avisos"
import type { Alerta } from "./dashboard/alertas"

const atrasados: Alerta = {
  id: "atrasados",
  texto: "2 pedidos atrasados",
  acao: { rotulo: "Abrir a fila", href: "/admin/fila" },
}
const estoque: Alerta = {
  id: "estoque-baixo",
  texto: "3 produtos com estoque baixo",
  acao: { rotulo: "Ver estoque", href: "/admin/estoque" },
}
const pendentes: Alerta = {
  id: "pagamento-pendente",
  texto: "1 pagamento online pendente há mais de 15 min",
  acao: { rotulo: "Ver pedidos", href: "/admin/pedidos?status=aguardando-pagamento" },
}
const meta: Alerta = {
  id: "meta-em-risco",
  texto: "A meta de hoje está em risco",
  acao: { rotulo: "Ver a meta", href: "#meta" },
}
const todas = ["/admin/fila", "/admin/estoque", "/admin/pedidos"]

describe("avisosDaCentral", () => {
  test("sem nada visto, todos os avisos são novos", () => {
    const { avisos, novos } = avisosDaCentral([atrasados, estoque], todas, [])
    expect(novos).toBe(2)
    expect(avisos.map((aviso) => aviso.novo)).toEqual([true, true])
  })

  test("o aviso visto deixa de contar, mas continua na lista", () => {
    const { avisos, novos } = avisosDaCentral([atrasados, estoque], todas, [
      assinaturaDoAviso(atrasados),
    ])
    expect(novos).toBe(1)
    expect(avisos.map((aviso) => [aviso.id, aviso.novo])).toEqual([
      ["atrasados", false],
      ["estoque-baixo", true],
    ])
  })

  test("se o número muda, o aviso volta a ser novo", () => {
    const antes = assinaturaDoAviso(atrasados)
    const { novos } = avisosDaCentral([{ ...atrasados, texto: "3 pedidos atrasados" }], todas, [
      antes,
    ])
    expect(novos).toBe(1)
  })

  test("só entra aviso de tela que a pessoa pode abrir, e a meta fica só na visão geral", () => {
    const { avisos } = avisosDaCentral(
      [atrasados, estoque, pendentes, meta],
      ["/admin/fila", "/admin/pedidos"],
      [],
    )
    expect(avisos.map((aviso) => aviso.id)).toEqual(["atrasados", "pagamento-pendente"])
  })

  test("os críticos vêm primeiro", () => {
    const zerado: Alerta = {
      ...estoque,
      id: "estoque-zerado",
      texto: "1 produto zerado no estoque",
    }
    const { avisos } = avisosDaCentral([pendentes, zerado, atrasados], todas, [])
    expect(avisos.map((aviso) => aviso.id)).toEqual([
      "atrasados",
      "estoque-zerado",
      "pagamento-pendente",
    ])
  })
})
