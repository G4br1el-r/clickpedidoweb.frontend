import { beforeEach, describe, expect, it } from "vitest"
import { FUNCIONARIOS_DEMO, ROLES_DEMO } from "@/lib/mock/equipe"
import { useEquipe } from "./equipe"
import type { Role } from "./tipos"
import { ID_DO_ROLE_DONO, MENSAGENS_DA_TRAVA } from "./trava"

const CHAVE = "clickpedido-admin-equipe"
const DONA = "pizzaria-dono"

const role = (id: string, permissoes: Role["permissoes"] = {}): Role => ({
  id,
  nome: id,
  descricao: "",
  protegido: false,
  permissoes,
})

beforeEach(() => {
  useEquipe.setState(useEquipe.getInitialState(), true)
})

describe("useEquipe", () => {
  it("começa com os roles e funcionários de demonstração", () => {
    expect(useEquipe.getState().roles).toEqual(ROLES_DEMO)
    expect(useEquipe.getState().funcionarios).toEqual(FUNCIONARIOS_DEMO)
  })

  it("salvarRole cria um role novo e normaliza as permissões", () => {
    const erro = useEquipe
      .getState()
      .salvarRole(role("financeiro", { "aba:financeiro": ["editar", "ver"] }), DONA)

    expect(erro).toBeNull()
    const salvo = useEquipe.getState().roles.find((item) => item.id === "financeiro")
    expect(salvo?.permissoes).toEqual({ "aba:financeiro": ["ver"] })
  })

  it("salvarRole troca um role que já existe", () => {
    useEquipe
      .getState()
      .salvarRole({ ...role("caixa", { pdv: ["ver"] }), nome: "Caixa novo" }, DONA)

    const caixa = useEquipe.getState().roles.filter((item) => item.id === "caixa")
    expect(caixa).toHaveLength(1)
    expect(caixa[0]).toMatchObject({ nome: "Caixa novo", permissoes: { pdv: ["ver"] } })
  })

  it("o Dono não pode ser alterado", () => {
    const erro = useEquipe.getState().salvarRole(role(ID_DO_ROLE_DONO, { pdv: ["ver"] }), DONA)

    expect(erro).toBe(MENSAGENS_DA_TRAVA.donoIntocavel)
    expect(useEquipe.getState().roles).toEqual(ROLES_DEMO)
  })

  it("apagarRole tira o role e solta ele dos funcionários", () => {
    const erro = useEquipe.getState().apagarRole("caixa", DONA)

    expect(erro).toBeNull()
    expect(useEquipe.getState().roles.some((item) => item.id === "caixa")).toBe(false)
    for (const funcionario of useEquipe.getState().funcionarios) {
      expect(funcionario.rolesIds).not.toContain("caixa")
    }
  })

  it("o Dono não pode ser apagado", () => {
    expect(useEquipe.getState().apagarRole(ID_DO_ROLE_DONO, DONA)).toBe(
      MENSAGENS_DA_TRAVA.donoIntocavel,
    )
  })

  it("salvarFuncionario cria e troca por id", () => {
    const base = FUNCIONARIOS_DEMO.find((funcionario) => funcionario.id === "pizzaria-caixa")
    if (!base) throw new Error("A demonstração precisa ter o caixa da pizzaria")

    useEquipe.getState().salvarFuncionario({ ...base, nome: "Caixa Novo" }, DONA)
    useEquipe.getState().salvarFuncionario({ ...base, id: "pizzaria-extra", nome: "Extra" }, DONA)

    const lista = useEquipe.getState().funcionarios
    expect(lista.find((funcionario) => funcionario.id === "pizzaria-caixa")?.nome).toBe(
      "Caixa Novo",
    )
    expect(lista.some((funcionario) => funcionario.id === "pizzaria-extra")).toBe(true)
    expect(lista).toHaveLength(FUNCIONARIOS_DEMO.length + 1)
  })

  it("alternarFuncionario desativa e reativa", () => {
    expect(useEquipe.getState().alternarFuncionario("pizzaria-caixa", DONA)).toBeNull()
    expect(
      useEquipe.getState().funcionarios.find((item) => item.id === "pizzaria-caixa")?.ativo,
    ).toBe(false)

    useEquipe.getState().alternarFuncionario("pizzaria-caixa", DONA)
    expect(
      useEquipe.getState().funcionarios.find((item) => item.id === "pizzaria-caixa")?.ativo,
    ).toBe(true)
  })

  it("não deixa desativar quem sustenta a Equipe da loja", () => {
    const erro = useEquipe.getState().alternarFuncionario(DONA, "pizzaria-gerente")

    expect(erro).toBe(MENSAGENS_DA_TRAVA.semEquipe)
    expect(useEquipe.getState().funcionarios.find((item) => item.id === DONA)?.ativo).toBe(true)
  })

  it("alternar funcionário que não existe não muda nada", () => {
    expect(useEquipe.getState().alternarFuncionario("ninguem", DONA)).toBeNull()
    expect(useEquipe.getState().funcionarios).toEqual(FUNCIONARIOS_DEMO)
  })

  it("guarda no localStorage e recupera ao reidratar", async () => {
    useEquipe.getState().salvarRole(role("financeiro", { "aba:financeiro": ["ver"] }), DONA)
    const salvo = localStorage.getItem(CHAVE)
    useEquipe.setState(useEquipe.getInitialState(), true)
    localStorage.setItem(CHAVE, salvo ?? "")

    await useEquipe.persist.rehydrate()

    expect(useEquipe.getState().roles.some((item) => item.id === "financeiro")).toBe(true)
  })

  it("valor guardado inválido volta à demonstração", async () => {
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ state: { roles: [{ id: 1 }], funcionarios: "x" }, version: 1 }),
    )

    await useEquipe.persist.rehydrate()

    expect(useEquipe.getState().roles).toEqual(ROLES_DEMO)
    expect(useEquipe.getState().funcionarios).toEqual(FUNCIONARIOS_DEMO)
  })

  it("marca como hidratado depois de reidratar", async () => {
    expect(useEquipe.getState().hidratado).toBe(false)

    await useEquipe.persist.rehydrate()

    expect(useEquipe.getState().hidratado).toBe(true)
  })

  it("restaurar volta ao estado de antes e passa pela mesma trava", () => {
    const antes = {
      roles: useEquipe.getState().roles,
      funcionarios: useEquipe.getState().funcionarios,
    }
    useEquipe.getState().apagarRole("caixa", DONA)

    const erro = useEquipe.getState().restaurar(antes, DONA)

    expect(erro).toBeNull()
    expect(useEquipe.getState().roles).toEqual(ROLES_DEMO)
    expect(useEquipe.getState().funcionarios).toEqual(FUNCIONARIOS_DEMO)
  })

  it("restaurar recusa um estado que tira o Dono do ar", () => {
    const semDono = {
      roles: ROLES_DEMO.filter((item) => item.id !== ID_DO_ROLE_DONO),
      funcionarios: FUNCIONARIOS_DEMO,
    }

    expect(useEquipe.getState().restaurar(semDono, DONA)).toBe(MENSAGENS_DA_TRAVA.donoIntocavel)
    expect(useEquipe.getState().roles).toEqual(ROLES_DEMO)
  })
})
