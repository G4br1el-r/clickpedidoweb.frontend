import type { ComponentType } from "react"
import type { Selecoes } from "@/lib/produto"
import type { ItemSacola } from "@/lib/sacola"
import type { SegmentoId } from "@/lib/segmentos"
import type { GrupoOpcao, ItemOpcao, Produto } from "@/lib/tipos"
import {
  ArteEnvioAcougue,
  ArteEnvioAdega,
  ArteEnvioFarmacia,
  ArteEnvioLanchonete,
  ArteEnvioSalao,
} from "./artes-envio"
import {
  CarregadorAcougue,
  CarregadorAdega,
  CarregadorFarmacia,
  CarregadorLanchonete,
  CarregadorPizzaria,
  CarregadorSalao,
} from "./carregadores"
import { MENSAGENS_ENVIO_FARMACIA } from "./farmacia/preview-farmacia"
import { ArteEnvioPizza, MENSAGENS_ENVIO_PIZZA } from "./pizzaria/envio-pizza"
import { MiniaturaPizza, PreviewPizza } from "./pizzaria/preview-pizza"
import { PreviewFoto } from "./preview-foto"

type BlocosDoSegmento = {
  PreviewProduto: ComponentType<{
    produto: Produto
    selecoes: Selecoes
    grupoAtivo?: GrupoOpcao
    recolhida?: boolean
  }>

  MiniaturaOpcao?: ComponentType<{ grupo: GrupoOpcao; item: ItemOpcao }>

  ArteEnvio: ComponentType<{ etapa: number; itens: ItemSacola[] }>

  Carregador: ComponentType<{ className?: string }>

  mensagensEnvio?: string[]
}

export const registroSegmentos: Record<SegmentoId, BlocosDoSegmento> = {
  pizzaria: {
    PreviewProduto: PreviewPizza,
    MiniaturaOpcao: MiniaturaPizza,
    ArteEnvio: ArteEnvioPizza,
    Carregador: CarregadorPizzaria,
    mensagensEnvio: MENSAGENS_ENVIO_PIZZA,
  },
  farmacia: {
    PreviewProduto: PreviewFoto,
    ArteEnvio: ArteEnvioFarmacia,
    Carregador: CarregadorFarmacia,
    mensagensEnvio: MENSAGENS_ENVIO_FARMACIA,
  },
  adega: {
    PreviewProduto: PreviewFoto,
    ArteEnvio: ArteEnvioAdega,
    Carregador: CarregadorAdega,
    mensagensEnvio: [
      "Recebendo seu pedido",
      "Separando as bebidas",
      "Gelando tudo",
      "Saindo gelado!",
    ],
  },
  acougue: {
    PreviewProduto: PreviewFoto,
    ArteEnvio: ArteEnvioAcougue,
    Carregador: CarregadorAcougue,
    mensagensEnvio: [
      "Recebendo seu pedido",
      "Separando os cortes",
      "Cortando e pesando",
      "Embalado a vácuo!",
    ],
  },
  salao: {
    PreviewProduto: PreviewFoto,
    ArteEnvio: ArteEnvioSalao,
    Carregador: CarregadorSalao,
    mensagensEnvio: [
      "Recebendo seu agendamento",
      "Conferindo a agenda",
      "Reservando seu horário",
      "Horário confirmado!",
    ],
  },
  lanchonete: {
    PreviewProduto: PreviewFoto,
    ArteEnvio: ArteEnvioLanchonete,
    Carregador: CarregadorLanchonete,
    mensagensEnvio: [
      "Recebendo seu pedido",
      "Esquentando a chapa",
      "Montando seu lanche",
      "Saindo quentinho!",
    ],
  },
}
