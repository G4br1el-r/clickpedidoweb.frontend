"use client"

import { ArrowUpRightIcon } from "lucide-react"
import Image from "next/image"
import type { ComponentProps } from "react"
import { buttonVariants } from "@/components/ui/button"
import { emReaisCurto } from "@/lib/formato"
import type { Banner, Produto } from "@/lib/tipos"
import { cn } from "@/lib/utils"

type BannersLojaProps = {
  banners: Banner[]
  produtoDoBanner: (banner: Banner) => Produto | undefined
  aoEscolher: (banner: Banner) => void
}

export const MOSAICO = {
  secao: "px-4 md:px-6",
  grade: "grid grid-cols-1 gap-2 md:grid-cols-2 md:items-stretch md:gap-8",
  celulaGrande: "",
  lista: "flex flex-col md:justify-center",
  peca: "relative isolate flex size-full overflow-hidden rounded-2xl",
  grande: "aspect-square sm:aspect-[16/9] md:aspect-auto md:min-h-[320px] lg:min-h-[380px]",
  linha: "relative flex min-h-24 items-center gap-4 border-b border-border/70 py-3 last:border-b-0",
  miniatura: "size-[72px] shrink-0 rounded-xl md:size-20",
} as const

function Peca({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        MOSAICO.peca,
        "group text-left outline-none transition-transform duration-150 ease-saida focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-[0.99]",
        className,
      )}
      {...props}
    />
  )
}

function BannerFoto({ banner, aoEscolher }: { banner: Banner; aoEscolher: () => void }) {
  return (
    <Peca
      onClick={aoEscolher}
      data-testid={`banner-${banner.id}`}
      className={cn(MOSAICO.grande, "@container bg-neutral-900 text-white")}
    >
      <Image
        src={banner.imagem}
        alt=""
        fill
        priority
        placeholder="blur"
        sizes="(min-width: 768px) 50vw, 100vw"
        className="object-cover transition-transform duration-300 ease-saida group-hover:scale-[1.03]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-black/0"
      />
      <span className="relative mt-auto flex flex-col items-start gap-2.5 p-5 md:gap-3 md:p-8">
        <span className="block max-w-[14ch] text-[28px] leading-[1.05] font-semibold tracking-[-0.025em] text-balance sm:text-4xl lg:@min-[22rem]:text-5xl">
          {banner.titulo}
        </span>
        <span className="block max-w-[38ch] text-sm text-white/80 md:text-base">
          {banner.texto}
        </span>
        {banner.chamada && (
          <span
            className={cn(
              buttonVariants({ size: "cta" }),
              "mt-1 h-11 bg-white font-medium text-neutral-900 group-hover:bg-white/90",
            )}
          >
            {banner.chamada}
          </span>
        )}
      </span>
    </Peca>
  )
}

function LinhaDestaque({
  banner,
  produto,
  aoEscolher,
}: {
  banner: Banner
  produto?: Produto
  aoEscolher: () => void
}) {
  const temOferta = Boolean(produto?.precoOriginal && produto.precoOriginal > produto.preco)
  return (
    <button
      type="button"
      onClick={aoEscolher}
      data-testid={`banner-${banner.id}`}
      className={cn(
        MOSAICO.linha,
        "group w-full text-left outline-none transition-transform duration-150 ease-saida focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-[0.99]",
      )}
    >
      <span aria-hidden="true" className={cn(MOSAICO.miniatura, "relative overflow-hidden")}>
        <Image
          src={banner.imagem}
          alt=""
          fill
          placeholder="blur"
          sizes="80px"
          className="object-cover transition-transform duration-300 ease-saida group-hover:scale-[1.03]"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="block text-[15px] leading-snug font-medium tracking-[-0.01em] text-balance">
          {banner.titulo}
        </span>
        {produto ? (
          <span className="flex items-baseline gap-2 tabular-nums">
            <span
              aria-hidden="true"
              className="h-3.5 w-[3px] self-center rounded-full bg-primary"
            />
            {temOferta && (
              <s className="text-[13px] text-muted-foreground">
                {emReaisCurto(produto.precoOriginal ?? 0)}
              </s>
            )}
            <span className="text-[15px] font-semibold tracking-[-0.01em]">
              {emReaisCurto(produto.preco)}
            </span>
          </span>
        ) : (
          <span className="line-clamp-2 text-[13px] leading-snug text-pretty text-muted-foreground">
            {banner.texto}
          </span>
        )}
      </span>
      <ArrowUpRightIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-saida group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />
    </button>
  )
}

export function BannersLoja({ banners, produtoDoBanner, aoEscolher }: BannersLojaProps) {
  const [grande, ...demais] = banners
  if (!grande) return null

  return (
    <section aria-label="Destaques da casa" data-testid="banners-loja" className={MOSAICO.secao}>
      <div className={MOSAICO.grade}>
        <div className={MOSAICO.celulaGrande}>
          <BannerFoto banner={grande} aoEscolher={() => aoEscolher(grande)} />
        </div>
        <div className={MOSAICO.lista}>
          {demais.map((banner) => (
            <LinhaDestaque
              key={banner.id}
              banner={banner}
              produto={produtoDoBanner(banner)}
              aoEscolher={() => aoEscolher(banner)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
