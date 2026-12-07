import { describe, expect, it } from "vitest"
import { acaoDeCancelar } from "./acao-de-cancelar"

describe("acaoDeCancelar", () => {
  it("em telas que têm excluir, cancelar é excluir", () => {
    expect(acaoDeCancelar("pedidos")).toBe("excluir")
    expect(acaoDeCancelar("agendamentos")).toBe("excluir")
  })

  it("em telas sem excluir, cancelar é editar", () => {
    expect(acaoDeCancelar("fila")).toBe("editar")
    expect(acaoDeCancelar("cozinha")).toBe("editar")
  })

  it("fora de uma tela, cancelar é excluir", () => {
    expect(acaoDeCancelar(null)).toBe("excluir")
  })
})
