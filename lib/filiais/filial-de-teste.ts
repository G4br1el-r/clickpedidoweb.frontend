import type { Filial } from "./tipos"

export function filialDeTeste(id: string, mudancas: Partial<Filial> = {}): Filial {
  return {
    id,
    lojaId: "pizzaria",
    nome: id,
    modo: "variacao",
    segmento: "pizzaria",
    ativa: true,
    ordem: 1,
    endereco: "Rua das Flores, 100",
    telefone: "(12) 99999-0000",
    produtosOcultos: [],
    ...mudancas,
  }
}
