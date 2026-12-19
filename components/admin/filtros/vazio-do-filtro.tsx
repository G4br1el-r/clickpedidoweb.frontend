import { SearchXIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export function VazioDoFiltro({
  titulo,
  descricao,
  aoLimpar,
}: {
  titulo: string
  descricao: string
  aoLimpar: () => void
}) {
  return (
    <Empty className="border border-border/70 py-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchXIcon />
        </EmptyMedia>
        <EmptyTitle>{titulo}</EmptyTitle>
        <EmptyDescription>{descricao}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button type="button" size="sm" variant="outline" onClick={aoLimpar}>
          Limpar filtros
        </Button>
      </EmptyContent>
    </Empty>
  )
}
