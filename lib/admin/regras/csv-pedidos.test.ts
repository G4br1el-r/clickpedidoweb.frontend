import { describe, expect, test } from "vitest"
import { COLUNAS_DO_CSV_DE_PEDIDOS } from "./csv-pedidos"
import { gerarCsv } from "./dashboard/csv"
import { pedidoDeTeste } from "./pedidos-de-teste"

describe("COLUNAS_DO_CSV_DE_PEDIDOS", () => {
  test("cada pedido vira uma linha com número, data, hora, cliente, canal, status, pagamento e total", () => {
    const pedido = pedidoDeTeste(9, new Date(2026, 10, 13, 19, 5), 32.5, {
      cliente: { nome: "Ana; Souza", telefone: "12991234567" },
      tipo: "entrega",
      status: "concluido",
      pagamento: "pix",
    })

    expect(gerarCsv(COLUNAS_DO_CSV_DE_PEDIDOS, [pedido])).toBe(
      "﻿Nº;Data;Hora;Cliente;Telefone;Canal;Status;Pagamento;Total\r\n" +
        '9;13/11/2026;19:05;"Ana; Souza";12991234567;Entrega;Entregue;Pix;32,50\r\n',
    )
  })
})
