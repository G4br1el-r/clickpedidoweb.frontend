import { describe, expect, it } from "vitest"
import { filialDeTeste } from "@/lib/filiais/filial-de-teste"
import type { Funcionario } from "./tipos"
import { filiaisPermitidas } from "./vinculo"

const CENTRO = filialDeTeste("centro")
const ZONA_SUL = filialDeTeste("zona-sul", { ordem: 2 })
const BURGER = filialDeTeste("burger", { ordem: 3 })
const DA_LOJA = [CENTRO, ZONA_SUL, BURGER]

const funcionario = (mudancas: Partial<Funcionario> = {}): Funcionario => ({
  id: "f1",
  lojaId: "pizzaria",
  nome: "Ana",
  telefone: "",
  email: "",
  rolesIds: [],
  filiaisIds: [],
  todasAsFiliais: false,
  ativo: true,
  ...mudancas,
})

describe("filiaisPermitidas", () => {
  it("devolve só as filiais do vínculo, na ordem da loja", () => {
    const permitidas = filiaisPermitidas(funcionario({ filiaisIds: ["burger", "centro"] }), DA_LOJA)

    expect(permitidas.map((filial) => filial.id)).toEqual(["centro", "burger"])
  })

  it("com todas as filiais, inclui as que forem criadas depois", () => {
    const f = funcionario({ todasAsFiliais: true })
    const nova = filialDeTeste("norte", { ordem: 4 })

    expect(filiaisPermitidas(f, DA_LOJA)).toEqual(DA_LOJA)
    expect(filiaisPermitidas(f, [...DA_LOJA, nova])).toHaveLength(4)
  })

  it("ignora filial do vínculo que não existe mais", () => {
    expect(filiaisPermitidas(funcionario({ filiaisIds: ["apagada"] }), DA_LOJA)).toEqual([])
  })

  it("funcionário inativo não enxerga filial nenhuma", () => {
    expect(filiaisPermitidas(funcionario({ todasAsFiliais: true, ativo: false }), DA_LOJA)).toEqual(
      [],
    )
  })

  it("sem vínculo nenhum, não enxerga filial", () => {
    expect(filiaisPermitidas(funcionario(), DA_LOJA)).toEqual([])
  })
})
