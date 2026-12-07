import { z } from "zod"
import { telefone, texto } from "./esquema-loja"

const LIMITE_DO_NOME = 60

export const esquemaFuncionario = z
  .object({
    nome: texto(LIMITE_DO_NOME).min(1, { error: "Informe o nome do funcionário." }),
    telefone: telefone("Informe o telefone com DDD."),
    email: z
      .string()
      .trim()
      .pipe(z.email({ error: "Informe um e-mail válido." })),
    rolesIds: z.array(z.string()).min(1, { error: "Escolha ao menos um perfil." }),
    todasAsFiliais: z.boolean(),
    filiaisIds: z.array(z.string()),
    ativo: z.boolean(),
  })
  .superRefine((funcionario, contexto) => {
    if (!funcionario.todasAsFiliais && funcionario.filiaisIds.length === 0) {
      contexto.addIssue({
        code: "custom",
        path: ["filiaisIds"],
        message: "Escolha ao menos uma filial ou marque todas.",
      })
    }
  })

export type FormularioFuncionario = z.input<typeof esquemaFuncionario>
