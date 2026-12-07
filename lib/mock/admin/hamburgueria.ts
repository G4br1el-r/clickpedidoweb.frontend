import type {
  CatalogoLoja,
  Categoria,
  HorarioFuncionamento,
  Produto,
} from "@/lib/admin/dados/tipos"
import { clientesDemo } from "@/lib/mock/admin/clientes"
import {
  adicionaisLanche,
  type GrupoSeed,
  grupos,
  molhosLanche,
  pontoDaCarne,
} from "@/lib/mock/admin/lanchonete"

const DIAS_DA_SEMANA = 7
const ABRE = "18:00"
const FECHA = "23:30"
const PASTA_DE_FOTOS = "/mock/lanchonete"

const horarios: HorarioFuncionamento[] = Array.from({ length: DIAS_DA_SEMANA }, (_, dia) => ({
  dia,
  aberto: true,
  abre: ABRE,
  fecha: FECHA,
}))

const bebidaDoCombo: GrupoSeed = {
  nome: "Bebida do combo",
  minimo: 1,
  maximo: 1,
  gratisAte: 0,
  ordem: 4,
  itens: [
    ["Refrigerante Lata", 0, 1],
    ["Suco Natural 500 ml", 4, 2],
    ["Limonada Suíça", 3, 3],
  ],
}

const categorias: Categoria[] = [
  { id: "cat-bh-hamburgueres", nome: "Hambúrgueres", ordem: 1, ativa: true },
  { id: "cat-bh-porcoes", nome: "Porções", ordem: 2, ativa: true },
  { id: "cat-bh-combos", nome: "Combos", ordem: 3, ativa: true },
  { id: "cat-bh-bebidas", nome: "Bebidas", ordem: 4, ativa: true },
  { id: "cat-bh-sobremesas", nome: "Sobremesas", ordem: 5, ativa: true },
]

type ProdutoSeed = {
  chave: string
  categoriaId: string
  nome: string
  descricao: string
  preco: number
  foto: string
  ordem: number
  destaque?: boolean
  oferta?: boolean
  precoOriginal?: number
  grupos?: GrupoSeed[]
}

function produto(seed: ProdutoSeed): Produto {
  return {
    id: `prod-bh-${seed.chave}`,
    categoriaId: seed.categoriaId,
    nome: seed.nome,
    descricao: seed.descricao,
    preco: seed.preco,
    ...(seed.precoOriginal ? { precoOriginal: seed.precoOriginal } : {}),
    imagem: `${PASTA_DE_FOTOS}/${seed.foto}.jpg`,
    ativo: true,
    disponivel: true,
    destaque: seed.destaque ?? false,
    oferta: seed.oferta ?? false,
    ordem: seed.ordem,
    unidade: "un",
    grupos: grupos(`bh-${seed.chave}`, ...(seed.grupos ?? [])),
  }
}

const HAMBURGUERES = "cat-bh-hamburgueres"
const PORCOES = "cat-bh-porcoes"
const COMBOS = "cat-bh-combos"
const BEBIDAS = "cat-bh-bebidas"
const SOBREMESAS = "cat-bh-sobremesas"

const produtos: Produto[] = [
  produto({
    chave: "x-burger",
    categoriaId: HAMBURGUERES,
    nome: "X-Burger",
    descricao: "Blend de 150 g, queijo prato e maionese da casa no pão brioche.",
    preco: 24,
    foto: "x-burger",
    ordem: 1,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-salada",
    categoriaId: HAMBURGUERES,
    nome: "X-Salada",
    descricao: "Blend de 150 g, queijo, alface, tomate e maionese no pão brioche.",
    preco: 27,
    foto: "x-salada",
    ordem: 2,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-bacon",
    categoriaId: HAMBURGUERES,
    nome: "X-Bacon",
    descricao: "Blend de 150 g, queijo cheddar, bacon crocante e cebola caramelizada.",
    preco: 31,
    foto: "x-bacon",
    ordem: 3,
    destaque: true,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-egg",
    categoriaId: HAMBURGUERES,
    nome: "X-Egg",
    descricao: "Blend de 150 g, queijo, ovo, alface, tomate e maionese.",
    preco: 29,
    foto: "x-egg",
    ordem: 4,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-frango",
    categoriaId: HAMBURGUERES,
    nome: "X-Frango",
    descricao: "Filé de frango empanado, queijo, alface, tomate e maionese de alho.",
    preco: 28,
    foto: "x-frango",
    ordem: 5,
    grupos: [adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-calabresa",
    categoriaId: HAMBURGUERES,
    nome: "X-Calabresa",
    descricao: "Blend de 150 g, calabresa acebolada, queijo e maionese.",
    preco: 30,
    foto: "x-calabresa",
    ordem: 6,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "smash-duplo",
    categoriaId: HAMBURGUERES,
    nome: "Smash Duplo",
    descricao: "Dois smash de 80 g, queijo derretido, picles e molho especial.",
    preco: 36,
    foto: "smash-duplo",
    ordem: 7,
    destaque: true,
    grupos: [adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-mineiro",
    categoriaId: HAMBURGUERES,
    nome: "X-Mineiro",
    descricao:
      "Blend de 150 g, queijo minas na chapa, linguiça, couve crocante e maionese de alho.",
    preco: 34,
    foto: "x-mineiro",
    ordem: 8,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "x-tudo",
    categoriaId: HAMBURGUERES,
    nome: "X-Tudo",
    descricao: "Blend de 150 g, queijo, presunto, ovo, bacon, salada e batata palha.",
    preco: 38,
    foto: "x-tudo",
    ordem: 9,
    grupos: [pontoDaCarne, adicionaisLanche, molhosLanche],
  }),
  produto({
    chave: "batata-frita",
    categoriaId: PORCOES,
    nome: "Batata Frita",
    descricao: "Porção crocante para dividir, com sal e orégano.",
    preco: 22,
    foto: "batata-frita",
    ordem: 1,
  }),
  produto({
    chave: "fritas-cheddar-bacon",
    categoriaId: PORCOES,
    nome: "Fritas com Cheddar e Bacon",
    descricao: "Batata frita coberta de cheddar cremoso e bacon crocante.",
    preco: 32,
    foto: "fritas-com-cheddar-e-bacon",
    ordem: 2,
    destaque: true,
  }),
  produto({
    chave: "fritas-queijo",
    categoriaId: PORCOES,
    nome: "Fritas com Queijo",
    descricao: "Batata frita com queijo muçarela gratinado.",
    preco: 28,
    foto: "fritas-com-queijo",
    ordem: 3,
  }),
  produto({
    chave: "aneis-de-cebola",
    categoriaId: PORCOES,
    nome: "Anéis de Cebola",
    descricao: "Empanados e sequinhos, acompanham molho barbecue.",
    preco: 26,
    foto: "aneis-de-cebola",
    ordem: 4,
  }),
  produto({
    chave: "mandioca-frita",
    categoriaId: PORCOES,
    nome: "Mandioca Frita",
    descricao: "Mandioca macia por dentro e crocante por fora.",
    preco: 24,
    foto: "mandioca-frita",
    ordem: 5,
  }),
  produto({
    chave: "combo-x-burger",
    categoriaId: COMBOS,
    nome: "Combo X-Burger",
    descricao: "X-Burger, batata frita individual e bebida.",
    preco: 38,
    precoOriginal: 44,
    foto: "combo-x-burger",
    ordem: 1,
    oferta: true,
    grupos: [bebidaDoCombo],
  }),
  produto({
    chave: "combo-x-salada",
    categoriaId: COMBOS,
    nome: "Combo X-Salada",
    descricao: "X-Salada, batata frita individual e bebida.",
    preco: 41,
    precoOriginal: 47,
    foto: "combo-x-salada",
    ordem: 2,
    oferta: true,
    grupos: [bebidaDoCombo],
  }),
  produto({
    chave: "combo-x-tudo",
    categoriaId: COMBOS,
    nome: "Combo X-Tudo",
    descricao: "X-Tudo, fritas com cheddar e bebida.",
    preco: 52,
    precoOriginal: 61,
    foto: "combo-x-tudo",
    ordem: 3,
    oferta: true,
    grupos: [bebidaDoCombo],
  }),
  produto({
    chave: "refrigerante-lata",
    categoriaId: BEBIDAS,
    nome: "Refrigerante Lata",
    descricao: "Lata de 350 ml, gelada.",
    preco: 6,
    foto: "refrigerante-lata",
    ordem: 1,
  }),
  produto({
    chave: "suco-natural",
    categoriaId: BEBIDAS,
    nome: "Suco Natural 500 ml",
    descricao: "Feito na hora, sem conservantes.",
    preco: 12,
    foto: "suco-natural-500-ml",
    ordem: 2,
  }),
  produto({
    chave: "limonada-suica",
    categoriaId: BEBIDAS,
    nome: "Limonada Suíça",
    descricao: "Limão batido com leite condensado, bem gelada.",
    preco: 10,
    foto: "limonada-suica",
    ordem: 3,
  }),
  produto({
    chave: "agua-mineral",
    categoriaId: BEBIDAS,
    nome: "Água Mineral",
    descricao: "Garrafa de 500 ml, sem gás.",
    preco: 4,
    foto: "agua-mineral",
    ordem: 4,
  }),
  produto({
    chave: "pudim-de-leite",
    categoriaId: SOBREMESAS,
    nome: "Pudim de Leite",
    descricao: "Fatia generosa com calda de caramelo.",
    preco: 12,
    foto: "pudim-de-leite",
    ordem: 1,
  }),
]

export const catalogoHamburgueria: CatalogoLoja = {
  loja: {
    nome: "Burger House",
    slogan: "Hambúrguer artesanal e porções para dividir",
    telefone: "(12) 99655-4410",
    whatsapp: "12996554410",
    endereco: "Av. Cassiano Ricardo, 620 - Jardim Aquarius",
    textoHorario: "Todos os dias, das 18h às 23h30",
    controleAutomatico: true,
    aberta: true,
    mensagemFechada:
      "Estamos fechados no momento. Confira nosso horário de funcionamento e volte mais tarde!",
    horarios,
    aceitaEntrega: true,
    aceitaRetirada: true,
    taxaEntregaPadrao: 7,
    pedidoMinimo: 25,
    tempoEntrega: "35–50 min",
    tempoRetirada: "20–30 min",
    cidadesAtendidas: [],
    pagamentoOnlineConectado: true,
    taxasPagamento: { pixOnline: 0.99, cartaoOnline: 4.98, maquininha: 2.39 },
    pagamentos: {
      pix: true,
      "cartao-online": true,
      dinheiro: true,
      "cartao-na-entrega": true,
      "pagar-apos-pesagem": false,
    },
    impressaoAutomatica: false,
    cortarPapel: true,
    som: "alto",
    vitrines: {
      destaques: { titulo: "Destaques", ativo: true },
      ofertas: { titulo: "Ofertas", ativo: true },
    },
  },
  categorias,
  produtos,
  mesas: Array.from({ length: 6 }, (_, indice) => ({
    id: `mesa-${indice + 1}`,
    numero: indice + 1,
    nome: `Mesa ${String(indice + 1).padStart(2, "0")}`,
    status: "livre" as const,
  })),
  motoboys: [
    { id: "moto-1", nome: "Rafael Cardoso", telefone: "12997771122", ativo: true },
    { id: "moto-2", nome: "Thiago Mendes", telefone: "12998883344", ativo: true },
  ],
  bairros: [
    {
      id: "bairro-jardim-aquarius",
      cidade: "São José dos Campos",
      nome: "Jardim Aquarius",
      taxa: 6,
      ativo: true,
    },
    {
      id: "bairro-urbanova",
      cidade: "São José dos Campos",
      nome: "Urbanova",
      taxa: 8,
      ativo: true,
    },
    {
      id: "bairro-vila-ema",
      cidade: "São José dos Campos",
      nome: "Vila Ema",
      taxa: 9,
      ativo: true,
    },
    { id: "bairro-centro", cidade: "São José dos Campos", nome: "Centro", taxa: 10, ativo: true },
  ],
  clientes: clientesDemo,
}
