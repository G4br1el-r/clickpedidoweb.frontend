import { AmpliarFoto } from "@/components/ampliar-foto"
import { Foto } from "@/components/foto"
import type { Produto } from "@/lib/tipos"
import { cn } from "@/lib/utils"

export const MOLDURA_DA_FOTO = "aspect-[16/9] max-h-[30dvh] w-full"

export function FotoAmpliavel({ produto }: { produto: Produto }) {
  return (
    <AmpliarFoto
      src={produto.imagem}
      nome={produto.nome}
      descricao={produto.descricao}
      className={cn("block", MOLDURA_DA_FOTO)}
    >
      <Foto
        src={produto.imagem}
        alt=""
        sizes="(min-width: 768px) 560px, 100vw"
        className="size-full"
      />
    </AmpliarFoto>
  )
}
