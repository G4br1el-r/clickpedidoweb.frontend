import { describe, expect, test } from "vitest"
import type { Funcionario, Role } from "@/lib/acesso/tipos"
import type { Filial } from "@/lib/filiais/tipos"
import {
  camposDosFiltrosDaEquipe,
  filtrarFuncionarios,
  VISOES_PRONTAS_DA_EQUIPE,
} from "./filtro-equipe"

const funcionario = (nome: string, mudancas: Partial<Funcionario> = {}): Funcionario => ({
  id: nome,
  lojaId: "pizzaria",
  nome,
  telefone: "12991110000",
  email: `${nome.toLowerCase()}@loja.com`,
  rolesIds: ["caixa"],
  filiaisIds: ["centro"],
  todasAsFiliais: false,
  ativo: true,
  ...mudancas,
})

const role = (id: string, nome: string): Role => ({
  id,
  nome,
  descricao: "",
  protegido: false,
  permissoes: {},
})

const filial = (id: string, nome: string): Filial =>
  ({ id, nome, lojaId: "pizzaria", segmento: "pizzaria", ativa: true, ordem: 1 }) as Filial

const ROLES = [role("dono", "Dono"), role("caixa", "Caixa"), role("cozinha", "Cozinha")]
const FILIAIS = [filial("centro", "Centro"), filial("sul", "Zona Sul")]

const EQUIPE = [
  funcionario("Marcos", { rolesIds: ["dono"], todasAsFiliais: true, filiaisIds: [] }),
  funcionario("Júlia"),
  funcionario("Pedro", { rolesIds: ["caixa", "cozinha"], filiaisIds: ["sul"] }),
  funcionario("Ana", { rolesIds: ["cozinha"], ativo: false, telefone: "12988887777" }),
]

const nomes = (lista: Funcionario[]) => lista.map((item) => item.nome)

describe("filtrarFuncionarios", () => {
  test("busca no nome sem acento, no e-mail ou no telefone", () => {
    expect(nomes(filtrarFuncionarios(EQUIPE, { busca: "julia" }))).toEqual(["Júlia"])
    expect(nomes(filtrarFuncionarios(EQUIPE, { busca: "pedro@" }))).toEqual(["Pedro"])
    expect(nomes(filtrarFuncionarios(EQUIPE, { busca: "8888" }))).toEqual(["Ana"])
  })

  test("perfis somam: quem tem qualquer um dos escolhidos", () => {
    expect(nomes(filtrarFuncionarios(EQUIPE, { perfis: ["cozinha"] }))).toEqual(["Pedro", "Ana"])
  })

  test("a filial pega quem trabalha nela e quem vale para todas", () => {
    expect(nomes(filtrarFuncionarios(EQUIPE, { filiais: ["sul"] }))).toEqual(["Marcos", "Pedro"])
  })

  test("situação separa ativos e inativos", () => {
    expect(nomes(filtrarFuncionarios(EQUIPE, { situacoes: ["inativos"] }))).toEqual(["Ana"])
  })
})

describe("camposDosFiltrosDaEquipe", () => {
  test("situação, perfil e filial, cada um contando com os outros filtros", () => {
    const campos = camposDosFiltrosDaEquipe(EQUIPE, ROLES, FILIAIS, { situacoes: ["ativos"] })

    expect(campos).toEqual([
      {
        id: "situacao",
        titulo: "Situação",
        opcoes: [
          { valor: "ativos", rotulo: "Ativos", quantidade: 3 },
          { valor: "inativos", rotulo: "Inativos", quantidade: 1 },
        ],
      },
      {
        id: "perfil",
        titulo: "Perfil",
        opcoes: [
          { valor: "dono", rotulo: "Dono", quantidade: 1 },
          { valor: "caixa", rotulo: "Caixa", quantidade: 2 },
          { valor: "cozinha", rotulo: "Cozinha", quantidade: 1 },
        ],
      },
      {
        id: "filial",
        titulo: "Filial",
        opcoes: [
          { valor: "centro", rotulo: "Centro", quantidade: 2 },
          { valor: "sul", rotulo: "Zona Sul", quantidade: 2 },
        ],
      },
    ])
  })

  test("loja de uma filial só não mostra o campo de filial", () => {
    const campos = camposDosFiltrosDaEquipe(EQUIPE, ROLES, [FILIAIS[0]], {})
    expect(campos.map((campo) => campo.id)).toEqual(["situacao", "perfil"])
  })
})

describe("VISOES_PRONTAS_DA_EQUIPE", () => {
  test("os inativos, para revisar quem ainda tem acesso", () => {
    expect(VISOES_PRONTAS_DA_EQUIPE).toEqual([
      { id: "inativos", nome: "Inativos", valores: { situacao: ["inativos"] } },
    ])
  })
})
