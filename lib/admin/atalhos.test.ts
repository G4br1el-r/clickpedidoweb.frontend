import { describe, expect, test } from "vitest"
import {
  ATALHOS_DE_IR,
  ehCampoDeTexto,
  ehSobreposto,
  interpretarTecla,
  moduloDoAtalho,
  teclasDaPaleta,
} from "./atalhos"

const SEM_ESPERA = null
const AGORA = 10_000
const DENTRO_DA_JANELA = 500
const FORA_DA_JANELA = 5_000

const base = { agora: AGORA, aguardandoDesde: SEM_ESPERA, emCampo: false, comModificador: false }

describe("ehSobreposto", () => {
  test("o que está dentro de janela, menu ou lista aberta conta como sobreposto", () => {
    const janela = document.createElement("div")
    janela.setAttribute("role", "dialog")
    const botao = document.createElement("button")
    janela.append(botao)
    expect(ehSobreposto(botao)).toBe(true)
    expect(ehSobreposto(document.createElement("button"))).toBe(false)
    expect(ehSobreposto(null)).toBe(false)
  })
})

describe("ehCampoDeTexto", () => {
  test("campos de digitação e áreas editáveis contam como campo", () => {
    expect(ehCampoDeTexto(document.createElement("input"))).toBe(true)
    expect(ehCampoDeTexto(document.createElement("textarea"))).toBe(true)
    expect(ehCampoDeTexto(document.createElement("select"))).toBe(true)
    const editavel = document.createElement("div")
    Object.defineProperty(editavel, "isContentEditable", { value: true })
    expect(ehCampoDeTexto(editavel)).toBe(true)
  })

  test("botões e nulo não contam", () => {
    expect(ehCampoDeTexto(document.createElement("button"))).toBe(false)
    expect(ehCampoDeTexto(null)).toBe(false)
  })
})

describe("interpretarTecla", () => {
  test("g sozinho passa a aguardar a letra seguinte", () => {
    expect(interpretarTecla({ ...base, tecla: "g" })).toEqual({
      tipo: "aguardar",
      aguardandoDesde: AGORA,
    })
  })

  test("g seguido de f vai para a fila", () => {
    expect(
      interpretarTecla({ ...base, tecla: "f", aguardandoDesde: AGORA - DENTRO_DA_JANELA }),
    ).toEqual({ tipo: "ir", modulo: "fila" })
  })

  test("letra sem g antes não faz nada", () => {
    expect(interpretarTecla({ ...base, tecla: "f" })).toEqual({ tipo: "nenhuma" })
  })

  test("a espera expira", () => {
    expect(
      interpretarTecla({ ...base, tecla: "f", aguardandoDesde: AGORA - FORA_DA_JANELA }),
    ).toEqual({ tipo: "nenhuma" })
  })

  test("dentro de um campo de texto nada dispara", () => {
    expect(interpretarTecla({ ...base, tecla: "g", emCampo: true })).toEqual({ tipo: "nenhuma" })
    expect(interpretarTecla({ ...base, tecla: "?", emCampo: true })).toEqual({ tipo: "nenhuma" })
    expect(interpretarTecla({ ...base, tecla: "/", emCampo: true })).toEqual({ tipo: "nenhuma" })
  })

  test("com Ctrl, Cmd ou Alt nada dispara", () => {
    expect(interpretarTecla({ ...base, tecla: "g", comModificador: true })).toEqual({
      tipo: "nenhuma",
    })
  })

  test("? abre a ajuda e / foca a busca", () => {
    expect(interpretarTecla({ ...base, tecla: "?" })).toEqual({ tipo: "ajuda" })
    expect(interpretarTecla({ ...base, tecla: "/" })).toEqual({ tipo: "busca" })
  })

  test("letra desconhecida depois do g cancela a espera", () => {
    expect(
      interpretarTecla({ ...base, tecla: "z", aguardandoDesde: AGORA - DENTRO_DA_JANELA }),
    ).toEqual({ tipo: "nenhuma" })
  })

  test("maiúscula vale como minúscula", () => {
    expect(interpretarTecla({ ...base, tecla: "G" })).toEqual({
      tipo: "aguardar",
      aguardandoDesde: AGORA,
    })
  })
})

describe("atalhos de ir", () => {
  test("cada letra aponta para um módulo e não se repete", () => {
    const letras = Object.keys(ATALHOS_DE_IR)
    expect(new Set(letras).size).toBe(letras.length)
    expect(ATALHOS_DE_IR.v).toBe("visao-geral")
    expect(ATALHOS_DE_IR.p).toBe("pedidos")
  })

  test("o módulo conhece a própria letra", () => {
    expect(moduloDoAtalho("fila")).toBe("f")
    expect(moduloDoAtalho("equipe")).toBe("u")
  })
})

describe("teclasDaPaleta", () => {
  test("no Mac, ⌘ K", () => {
    expect(teclasDaPaleta("MacIntel")).toBe("⌘ K")
    expect(teclasDaPaleta("macOS")).toBe("⌘ K")
    expect(teclasDaPaleta("iPad")).toBe("⌘ K")
  })

  test("nos outros sistemas, ou sem saber, Ctrl K", () => {
    expect(teclasDaPaleta("Win32")).toBe("Ctrl K")
    expect(teclasDaPaleta("Linux x86_64")).toBe("Ctrl K")
    expect(teclasDaPaleta("")).toBe("Ctrl K")
  })
})
