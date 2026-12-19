import type { Mesa, Pedido } from "../dados/tipos"
import { rotuloDoGrupo } from "./comandas"
import type { TomStatus } from "./status"

/**
 * Como a mesa se lê de relance no salão: livre (apagada), esperando a cozinha (a rodada
 * está nova ou em preparo) ou só ocupada. O tom é o mesmo do traço de status do painel.
 */
export function estadoDaMesa(
  mesa: Pick<Mesa, "status">,
  comanda: Pick<Pedido, "status"> | Pick<Pedido, "status">[] | undefined,
): { rotulo: string; tom: TomStatus } {
  if (mesa.status !== "ocupada") return { rotulo: "Livre", tom: "fim" }
  const comandas = Array.isArray(comanda) ? comanda : comanda ? [comanda] : []
  if (comandas.some(({ status }) => status === "recebido" || status === "em-preparo")) {
    return { rotulo: "Na cozinha", tom: "preparo" }
  }
  return { rotulo: "Ocupada", tom: "caminho" }
}

export type CartaoDeMesa = { principal: Mesa; membros: Mesa[] }

/** Mesas juntadas viram um cartão só, na mesa de menor número; as soltas seguem sozinhas. */
export function agruparMesas(mesas: Mesa[]): CartaoDeMesa[] {
  const grupos = new Map<string, Mesa[]>()
  for (const mesa of mesas) {
    const chave = mesa.grupoId
      ? `${mesa.filialId ?? ""}:${mesa.grupoId}`
      : `solta:${mesa.filialId ?? ""}:${mesa.id}`
    grupos.set(chave, [...(grupos.get(chave) ?? []), mesa])
  }
  return [...grupos.values()]
    .map((membros) => membros.toSorted((a, b) => a.numero - b.numero))
    .map((membros) => ({ principal: membros[0], membros }))
    .toSorted((a, b) => a.principal.numero - b.principal.numero)
}

/** "Mesa 4" ou, juntas, "Mesas 4+5+6". */
export const tituloDoCartao = ({ principal, membros }: CartaoDeMesa) =>
  membros.length > 1
    ? `Mesas ${rotuloDoGrupo(membros.map((mesa) => mesa.numero))}`
    : `Mesa ${principal.numero}`
