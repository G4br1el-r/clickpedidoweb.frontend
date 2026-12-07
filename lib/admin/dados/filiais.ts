import type { z } from "zod"
import { novaFilial } from "@/lib/filiais/nova-filial"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import type { Filial } from "@/lib/filiais/tipos"
import type { esquemaFilial } from "../regras/esquema-filial"
import type { SegmentoPainelId } from "../segmentos-painel"
import { servidorDa } from "./servidores"

export type DadosDaFilial = Omit<z.output<typeof esquemaFilial>, "segmento" | "modo"> & {
  modo: Filial["modo"]
  segmento: SegmentoPainelId
}

export async function gravarFilial(
  lojaId: SegmentoPainelId,
  dados: DadosDaFilial,
  existente?: Filial,
): Promise<Filial> {
  const registro = useRegistroDeFiliais.getState()
  const filial: Filial = existente
    ? { ...existente, nome: dados.nome.trim(), endereco: dados.endereco, telefone: dados.telefone }
    : novaFilial({ ...dados, lojaId }, registro.filiais)

  registro.salvar(filial)

  const servidor = servidorDa(filial)
  const loja = await servidor.loja()
  await servidor.salvarLoja({
    ...loja,
    ...(filial.modo === "proprio" ? { nome: filial.nome } : {}),
    endereco: filial.endereco,
    telefone: filial.telefone,
    whatsapp: filial.telefone,
    taxaEntregaPadrao: dados.taxaEntregaPadrao,
  })
  return filial
}
