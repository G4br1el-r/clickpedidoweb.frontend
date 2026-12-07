import { permissoesCompletas } from "@/lib/acesso/permissoes"
import type { Funcionario, Role } from "@/lib/acesso/tipos"
import { ID_DO_ROLE_DONO } from "@/lib/acesso/trava"
import { SEGMENTOS_PAINEL, type SegmentoPainelId } from "@/lib/admin/segmentos-painel"
import { filiaisDaLoja } from "@/lib/filiais/segmentos"
import { FILIAIS_DEMO } from "@/lib/mock/filiais"

export const ROLES_DEMO: Role[] = [
  {
    id: ID_DO_ROLE_DONO,
    nome: "Dono",
    descricao: "Acesso total ao painel, a todas as filiais.",
    protegido: true,
    permissoes: permissoesCompletas(),
  },
  {
    id: "gerente",
    nome: "Gerente",
    descricao: "Tudo, menos a gestão da equipe.",
    protegido: false,
    permissoes: permissoesCompletas(["equipe"]),
  },
  {
    id: "caixa",
    nome: "Caixa",
    descricao: "Vende no PDV e acompanha os pedidos.",
    protegido: false,
    permissoes: { pdv: ["ver", "criar"], pedidos: ["ver", "editar"] },
  },
  {
    id: "cozinha",
    nome: "Cozinha",
    descricao: "Prepara os pedidos da fila.",
    protegido: false,
    permissoes: { cozinha: ["ver", "editar"], fila: ["ver", "editar"] },
  },
  {
    id: "garcom",
    nome: "Garçom",
    descricao: "Atende as mesas.",
    protegido: false,
    permissoes: {
      mesas: ["ver", "editar"],
      garcom: ["ver", "criar", "editar", "excluir"],
    },
  },
  {
    id: "entregador",
    nome: "Entregador",
    descricao: "Cuida dos motoboys e das taxas de entrega.",
    protegido: false,
    permissoes: { motoboys: ["ver", "editar"], bairros: ["ver"] },
  },
]

const PRIMEIROS_NOMES = [
  "Marcos",
  "Helena",
  "Rafael",
  "Camila",
  "Bruno",
  "Juliana",
  "Otávio",
  "Patrícia",
  "Eduardo",
  "Larissa",
  "Gustavo",
  "Beatriz",
]

const SOBRENOMES = [
  "Pereira",
  "Duarte",
  "Nogueira",
  "Ribeiro",
  "Teixeira",
  "Matos",
  "Brandão",
  "Lemos",
  "Faria",
  "Moura",
  "Pires",
  "Campos",
]

const NOMES_POR_RODADA = PRIMEIROS_NOMES.length
const PASSO_DO_SOBRENOME = 7

function nomeDoFuncionario(indice: number) {
  const primeiro = PRIMEIROS_NOMES[indice % NOMES_POR_RODADA]
  const rodada = Math.floor(indice / NOMES_POR_RODADA)
  return `${primeiro} ${SOBRENOMES[(rodada + indice * PASSO_DO_SOBRENOME) % SOBRENOMES.length]}`
}

const PRIMEIRO_TELEFONE = 12_991_000_000
const PASSO_DO_TELEFONE = 137

type ModeloDeFuncionario = {
  papel: string
  rolesIds: string[]
  daFilial?: "matriz" | "segunda"
}

const MODELOS: readonly ModeloDeFuncionario[] = [
  { papel: "dono", rolesIds: [ID_DO_ROLE_DONO] },
  { papel: "gerente", rolesIds: ["gerente"] },
  { papel: "caixa", rolesIds: ["caixa"], daFilial: "matriz" },
  { papel: "cozinha", rolesIds: ["cozinha"], daFilial: "segunda" },
  { papel: "garcom", rolesIds: ["garcom"], daFilial: "matriz" },
  { papel: "entregador", rolesIds: ["caixa", "entregador"], daFilial: "segunda" },
]

function email(nome: string, lojaId: SegmentoPainelId) {
  const usuario = nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, ".")
  return `${usuario}@${lojaId}.demo`
}

function funcionariosDaLoja(lojaId: SegmentoPainelId, posicaoDaLoja: number): Funcionario[] {
  const filiais = filiaisDaLoja(FILIAIS_DEMO, lojaId)
  const [matriz, segunda = matriz] = filiais
  return MODELOS.map((modelo, posicao) => {
    const nome = nomeDoFuncionario(posicaoDaLoja * MODELOS.length + posicao)
    const filial = modelo.daFilial === "segunda" ? segunda : matriz
    const todas = modelo.daFilial === undefined
    return {
      id: `${lojaId}-${modelo.papel}`,
      lojaId,
      nome,
      telefone: String(
        PRIMEIRO_TELEFONE + (posicaoDaLoja * MODELOS.length + posicao) * PASSO_DO_TELEFONE,
      ),
      email: email(nome, lojaId),
      rolesIds: modelo.rolesIds,
      filiaisIds: todas || !filial ? [] : [filial.id],
      todasAsFiliais: todas,
      ativo: true,
    }
  })
}

export const FUNCIONARIOS_DEMO: Funcionario[] = SEGMENTOS_PAINEL.flatMap((segmento, posicao) =>
  funcionariosDaLoja(segmento.id, posicao),
)
