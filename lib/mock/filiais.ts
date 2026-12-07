import type { Filial } from "@/lib/filiais/tipos"

type FilialSeed = Pick<Filial, "id" | "lojaId" | "nome" | "endereco" | "telefone"> &
  Partial<Pick<Filial, "modo" | "segmento" | "produtosOcultos" | "modelo">>

function filial(seed: FilialSeed, ordem: number): Filial {
  return {
    modo: "variacao",
    segmento: seed.lojaId,
    produtosOcultos: [],
    ...seed,
    ativa: true,
    ordem,
  }
}

export const FILIAIS_DEMO: Filial[] = [
  filial(
    {
      id: "pizzaria-centro",
      lojaId: "pizzaria",
      nome: "Centro",
      endereco: "Av. da Tradição Italiana, 120, Centro",
      telefone: "(12) 99888-7766",
    },
    1,
  ),
  filial(
    {
      id: "pizzaria-zona-sul",
      lojaId: "pizzaria",
      nome: "Zona Sul",
      endereco: "Rua dos Sabiás, 455, Jardim Satélite",
      telefone: "(12) 99777-1203",
      produtosOcultos: ["prod-quatro-queijos", "prod-frango"],
    },
    2,
  ),
  filial(
    {
      id: "pizzaria-burger-house",
      lojaId: "pizzaria",
      nome: "Burger House",
      endereco: "Av. Cassiano Ricardo, 620 - Jardim Aquarius",
      telefone: "(12) 99655-4410",
      modo: "proprio",
      segmento: "lanchonete",
      modelo: "hamburgueria",
    },
    3,
  ),
  filial(
    {
      id: "adega-vila",
      lojaId: "adega",
      nome: "Vila Carmem",
      endereco: "Vila Carmem",
      telefone: "(12) 99707-3047",
    },
    1,
  ),
  filial(
    {
      id: "adega-centro",
      lojaId: "adega",
      nome: "Centro",
      endereco: "Rua XV de Novembro, 88, Centro",
      telefone: "(12) 99707-3050",
    },
    2,
  ),
  filial(
    {
      id: "acougue-centro",
      lojaId: "acougue",
      nome: "Centro",
      endereco: "Centro",
      telefone: "(12) 99999-9999",
    },
    1,
  ),
  filial(
    {
      id: "acougue-jardim",
      lojaId: "acougue",
      nome: "Jardim das Flores",
      endereco: "Rua das Acácias, 310, Jardim das Flores",
      telefone: "(12) 99999-9988",
    },
    2,
  ),
  filial(
    {
      id: "salao-centro",
      lojaId: "salao",
      nome: "Centro",
      endereco: "Rua Dr. Carlos de Campos, 120 - Centro, Cachoeira Paulista - SP",
      telefone: "(12) 99999-9999",
    },
    1,
  ),
  filial(
    {
      id: "salao-shopping",
      lojaId: "salao",
      nome: "Shopping",
      endereco: "Shopping Cachoeira, Loja 14, Cachoeira Paulista - SP",
      telefone: "(12) 99999-9977",
    },
    2,
  ),
  filial(
    {
      id: "lanchonete-vila-carmem",
      lojaId: "lanchonete",
      nome: "Vila Carmem",
      endereco: "Vila Carmem",
      telefone: "(12) 99707-3047",
    },
    1,
  ),
  filial(
    {
      id: "lanchonete-praca",
      lojaId: "lanchonete",
      nome: "Praça da Matriz",
      endereco: "Praça da Matriz, 35, Centro",
      telefone: "(12) 99707-3066",
    },
    2,
  ),
  filial(
    {
      id: "farmacia-matriz",
      lojaId: "farmacia",
      nome: "Matriz",
      endereco: "Avenida São João, 870 - Jardim Esplanada, São José dos Campos - SP",
      telefone: "(12) 98877-6655",
    },
    1,
  ),
]
