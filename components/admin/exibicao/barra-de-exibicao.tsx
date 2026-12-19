"use client"

import { LayoutGridIcon, TableIcon } from "lucide-react"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  useExibicaoDePedidos,
  useExibicaoDePedidosCarregada,
} from "@/lib/admin/exibicao-de-pedidos"
import {
  type ModoDeRolagem,
  OPCOES_DE_SEGUNDOS_DOS_PRONTOS,
  SEGUNDOS_PRONTO_NUNCA_SAI,
  type VisaoDosPedidos,
} from "@/lib/admin/regras/exibicao"
import { Interruptor } from "../interruptor"

const MODOS: { valor: ModoDeRolagem; rotulo: string }[] = [
  { valor: "rolar", rotulo: "Rolar" },
  { valor: "paginar", rotulo: "Paginar" },
  { valor: "junto", rotulo: "Tudo junto" },
]

/** Como a Fila e a Cozinha mostram os pedidos: cards ou tabela, rolar ou paginar, e quanto o pronto fica. */
export function BarraDeExibicao({ naTv }: { naTv: boolean }) {
  useExibicaoDePedidosCarregada()
  const visao = useExibicaoDePedidos((estado) => estado.visao)
  const modo = useExibicaoDePedidos((estado) => (naTv ? estado.modoDaTv : estado.modoDaTela))
  const segundos = useExibicaoDePedidos((estado) => estado.segundosDosProntos)
  const passarSozinho = useExibicaoDePedidos((estado) => estado.passarSozinho)
  const { escolherVisao, escolherModo, escolherSegundosDosProntos, passarSozinhoLigado } =
    useExibicaoDePedidos.getState()

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <ToggleGroup
        type="single"
        variant="segmento"
        size="sm"
        aria-label="Visualização"
        value={visao}
        onValueChange={(valor) => valor && escolherVisao(valor as VisaoDosPedidos)}
      >
        <ToggleGroupItem value="cards">
          <LayoutGridIcon data-icon="inline-start" />
          Cards
        </ToggleGroupItem>
        <ToggleGroupItem value="tabela">
          <TableIcon data-icon="inline-start" />
          Tabela
        </ToggleGroupItem>
      </ToggleGroup>
      <ToggleGroup
        type="single"
        variant="segmento"
        size="sm"
        aria-label="Rolagem"
        value={modo}
        onValueChange={(valor) => valor && escolherModo(naTv, valor as ModoDeRolagem)}
      >
        {MODOS.map(({ valor, rotulo }) => (
          <ToggleGroupItem key={valor} value={valor}>
            {rotulo}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {modo === "paginar" && (
        <div className="flex items-center gap-2">
          <Interruptor
            id={`passar-sozinho-${naTv ? "tv" : "tela"}`}
            aria-label="Passar sozinho"
            marcado={passarSozinho}
            aoMudar={(ligado) => {
              passarSozinhoLigado(ligado)
              return null
            }}
          />
          <Label htmlFor={`passar-sozinho-${naTv ? "tv" : "tela"}`} className="cursor-pointer">
            Passar sozinho
          </Label>
        </div>
      )}
      <div className="flex items-center gap-2">
        <span className="text-[13px] text-muted-foreground">Pronto sai em</span>
        <Select
          value={String(segundos)}
          onValueChange={(valor) => escolherSegundosDosProntos(Number(valor))}
        >
          <SelectTrigger size="sm" aria-label="Tempo dos prontos na tela" className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPCOES_DE_SEGUNDOS_DOS_PRONTOS.map((opcao) => (
              <SelectItem key={opcao} value={String(opcao)}>
                {opcao === SEGUNDOS_PRONTO_NUNCA_SAI ? "Nunca" : `${opcao} s`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
