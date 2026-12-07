import { FotoAmpliavel } from "@/components/produto/foto-ampliavel"
import type { Produto } from "@/lib/tipos"

export function PreviewFoto({ produto }: { produto: Produto }) {
  return <FotoAmpliavel produto={produto} />
}
