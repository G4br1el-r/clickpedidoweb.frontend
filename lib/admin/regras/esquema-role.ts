import { z } from "zod"
import { texto } from "./esquema-loja"

const LIMITE_DO_NOME = 40
const LIMITE_DA_DESCRICAO = 120

const acao = z.enum(["ver", "criar", "editar", "excluir"])

export const esquemaRole = z.object({
  nome: texto(LIMITE_DO_NOME).min(1, { error: "Informe o nome do perfil." }),
  descricao: texto(LIMITE_DA_DESCRICAO),
  permissoes: z
    .record(z.string(), z.array(acao))
    .refine((permissoes) => Object.values(permissoes).some((acoes) => acoes.length > 0), {
      error: "Libere ao menos uma tela.",
    }),
})

export type FormularioRole = z.input<typeof esquemaRole>
