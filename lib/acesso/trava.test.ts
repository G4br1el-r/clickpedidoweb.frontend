import { describe, expect, it } from "vitest"
import { permissoesCompletas } from "./permissoes"
import type { Funcionario, Role } from "./tipos"
import { ID_DO_ROLE_DONO, MENSAGENS_DA_TRAVA, validarMudanca } from "./trava"

const DONO: Role = {
  id: ID_DO_ROLE_DONO,
  nome: "Dono",
  descricao: "",
  protegido: true,
  permissoes: permissoesCompletas(),
}
const GERENTE: Role = {
  id: "gerente",
  nome: "Gerente",
  descricao: "",
  protegido: false,
  permissoes: permissoesCompletas(["equipe"]),
}
const EQUIPE: Role = {
  id: "equipe",
  nome: "Equipe",
  descricao: "",
  protegido: false,
  permissoes: { equipe: ["ver", "editar"] },
}

const pessoa = (
  id: string,
  rolesIds: string[],
  mudancas: Partial<Funcionario> = {},
): Funcionario => ({
  id,
  lojaId: "pizzaria",
  nome: id,
  telefone: "",
  email: "",
  rolesIds,
  filiaisIds: [],
  todasAsFiliais: true,
  ativo: true,
  ...mudancas,
})

const antes = {
  roles: [DONO, GERENTE, EQUIPE],
  funcionarios: [pessoa("dona", [ID_DO_ROLE_DONO]), pessoa("gerente", ["gerente"])],
}

describe("validarMudanca", () => {
  it("uma mudança que respeita tudo passa", () => {
    const depois = {
      ...antes,
      funcionarios: [...antes.funcionarios, pessoa("novo", ["gerente"])],
    }

    expect(validarMudanca(antes, depois, "dona")).toBeNull()
  })

  it("o Dono não pode ser alterado", () => {
    const depois = {
      ...antes,
      roles: antes.roles.map((role) =>
        role.id === ID_DO_ROLE_DONO ? { ...role, permissoes: { pedidos: ["ver" as const] } } : role,
      ),
    }

    expect(validarMudanca(antes, depois, "dona")).toBe(MENSAGENS_DA_TRAVA.donoIntocavel)
  })

  it("o Dono não pode ser apagado", () => {
    const depois = { ...antes, roles: antes.roles.filter((role) => role.id !== ID_DO_ROLE_DONO) }

    expect(validarMudanca(antes, depois, "dona")).toBe(MENSAGENS_DA_TRAVA.donoIntocavel)
  })

  it("a loja precisa de pelo menos um funcionário ativo com acesso à Equipe", () => {
    const depois = {
      ...antes,
      funcionarios: antes.funcionarios.map((f) => (f.id === "dona" ? { ...f, ativo: false } : f)),
    }

    expect(validarMudanca(antes, depois, "gerente")).toBe(MENSAGENS_DA_TRAVA.semEquipe)
  })

  it("outro funcionário com Equipe sustenta a loja", () => {
    const comEquipe = { ...antes, funcionarios: [...antes.funcionarios, pessoa("rh", ["equipe"])] }
    const depois = {
      ...comEquipe,
      funcionarios: comEquipe.funcionarios.map((f) =>
        f.id === "dona" ? { ...f, ativo: false } : f,
      ),
    }

    expect(validarMudanca(comEquipe, depois, "rh")).toBeNull()
  })

  it("quem edita a Equipe não pode tirar o próprio acesso", () => {
    const comEquipe = { ...antes, funcionarios: [...antes.funcionarios, pessoa("rh", ["equipe"])] }
    const depois = {
      ...comEquipe,
      funcionarios: comEquipe.funcionarios.map((f) => (f.id === "rh" ? { ...f, rolesIds: [] } : f)),
    }

    expect(validarMudanca(comEquipe, depois, "rh")).toBe(MENSAGENS_DA_TRAVA.proprioAcesso)
  })

  it("apagar um role que o usuário usa para a Equipe também é recusado", () => {
    const comEquipe = { ...antes, funcionarios: [...antes.funcionarios, pessoa("rh", ["equipe"])] }
    const depois = { ...comEquipe, roles: comEquipe.roles.filter((role) => role.id !== "equipe") }

    expect(validarMudanca(comEquipe, depois, "rh")).toBe(MENSAGENS_DA_TRAVA.proprioAcesso)
  })

  it("quem não tinha acesso à Equipe não é barrado por isso", () => {
    const depois = {
      ...antes,
      funcionarios: antes.funcionarios.map((f) =>
        f.id === "gerente" ? { ...f, rolesIds: [] } : f,
      ),
    }

    expect(validarMudanca(antes, depois, "gerente")).toBeNull()
  })

  it("cada loja precisa do seu próprio funcionário com Equipe", () => {
    const duasLojas = {
      ...antes,
      funcionarios: [
        ...antes.funcionarios,
        pessoa("dono-adega", [ID_DO_ROLE_DONO], { lojaId: "adega" }),
      ],
    }
    const depois = {
      ...duasLojas,
      funcionarios: duasLojas.funcionarios.map((f) =>
        f.id === "dono-adega" ? { ...f, ativo: false } : f,
      ),
    }

    expect(validarMudanca(duasLojas, depois, "dona")).toBe(MENSAGENS_DA_TRAVA.semEquipe)
  })
})
