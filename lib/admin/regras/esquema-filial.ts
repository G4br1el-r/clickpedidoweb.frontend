import { z } from "zod"
import { ehSegmentoPainel, type SegmentoPainelId } from "../segmentos-painel"
import { dinheiro, telefone, texto } from "./esquema-loja"

const LIMITE_DO_NOME = 60
const LIMITE_DO_ENDERECO = 120

export const esquemaFilial = z.object({
  nome: texto(LIMITE_DO_NOME).min(1, { error: "Informe o nome da filial." }),
  modo: z.enum(["variacao", "proprio"]),
  segmento: z.custom<SegmentoPainelId>(ehSegmentoPainel, { error: "Escolha o segmento." }),
  endereco: texto(LIMITE_DO_ENDERECO).min(1, { error: "Informe o endereço da filial." }),
  telefone: telefone("Informe o telefone com DDD."),
  taxaEntregaPadrao: dinheiro("A taxa não pode ser negativa."),
})

export type FormularioFilial = z.input<typeof esquemaFilial>
