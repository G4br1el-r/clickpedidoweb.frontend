"use client"

import {
  ChevronRightIcon,
  LockIcon,
  PaletteIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
} from "lucide-react"
import { motion } from "motion/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { useAcesso, useSecoesPermitidas } from "@/lib/admin/acesso"
import { temMaisAbaixo } from "@/lib/admin/borda-de-rolagem"
import { useConfig } from "@/lib/admin/config"
import { GRUPOS, type GrupoSecoes, normalizar } from "@/lib/admin/secoes"
import { buscarModulo } from "@/lib/admin/segmentos-painel"
import { Cadeado, ComMotivoDeBloqueio } from "./acao-protegida"
import { BlocoUsuario } from "./bloco-usuario"
import { useBloqueioDeConfig } from "./bloqueio-de-config"
import { liberarPro } from "./campos"
import { MarcaLoja } from "./marca-loja"
import { estaEm, ItemDoMenu, MenuModulos, MODULO_DAS_CONFIGURACOES } from "./menu-modulos"

function CartaoPro() {
  const pro = useConfig((estado) => estado.pro)
  const hidratada = useConfig((estado) => estado.hidratada)
  const compradas = useConfig((estado) => estado.compradas)
  const definirPro = useConfig((estado) => estado.definirPro)
  const { bloqueado, motivo } = useBloqueioDeConfig()

  if (!hidratada) return null

  if (pro) {
    return (
      <div className="mt-auto flex items-center gap-2 border-t border-border/60 px-2 pt-3 group-data-[collapsible=icon]:hidden">
        <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-(--dourado)" />
        <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">Pro liberado</p>
        <AlertDialog>
          <ComMotivoDeBloqueio motivo={motivo}>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 shrink-0 px-2 text-xs"
                disabled={bloqueado}
              >
                {bloqueado ? <Cadeado /> : <LockIcon data-icon="inline-start" />}
                Bloquear de novo
              </Button>
            </AlertDialogTrigger>
          </ComMotivoDeBloqueio>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bloquear os recursos Pro?</AlertDialogTitle>
              <AlertDialogDescription>
                As opções pagas voltam a ter cadeado. As que você estiver usando vão para a sacola
                do painel, para contratar uma a uma.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Manter liberado</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  definirPro(false)
                  toast("Recursos Pro bloqueados", { icon: <LockIcon className="size-4" /> })
                }}
              >
                Bloquear
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    )
  }
  return (
    <div className="mt-auto flex items-center gap-2 border-t border-border/60 px-2 pt-3 group-data-[collapsible=icon]:hidden">
      <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-(--dourado)" />
      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
        Plano Pro ·{" "}
        {compradas.length > 0
          ? `${compradas.length} ${compradas.length === 1 ? "contratado" : "contratados"}`
          : "extras"}
      </p>
      <ComMotivoDeBloqueio motivo={motivo}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 shrink-0 px-2 text-xs"
          disabled={bloqueado}
          onClick={liberarPro}
          data-testid="liberar-todos"
        >
          {bloqueado && <Cadeado />}
          Liberar todos
        </Button>
      </ComMotivoDeBloqueio>
    </div>
  )
}

function ConteudoAnimado({
  id,
  aberto,
  children,
}: {
  id: string
  aberto: boolean
  children: ReactNode
}) {
  const [assentado, setAssentado] = useState(aberto)
  return (
    <motion.div
      id={id}
      style={{ overflow: aberto && assentado ? "visible" : "hidden" }}
      initial={false}
      animate={aberto ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      onAnimationStart={() => setAssentado(false)}
      onAnimationComplete={() => setAssentado(true)}
      inert={!aberto}
    >
      {children}
    </motion.div>
  )
}

function ItemGrupo({ grupo, caminho }: { grupo: GrupoSecoes; caminho: string }) {
  const permitidas = useSecoesPermitidas()
  const secoes = permitidas.filter((secao) => secao.grupo === grupo)
  const Icone = secoes[0]?.icone ?? SettingsIcon
  const ativo = secoes.some((secao) => caminho === `/admin/configuracoes/${secao.id}`)
  const [aberto, setAberto] = useState(ativo || grupo === "Telas")
  const id = useId()

  if (secoes.length === 0) return null

  return (
    <Collapsible open={aberto} onOpenChange={setAberto} asChild className="group/colapsavel">
      <SidebarMenuItem>
        <CollapsibleTrigger asChild aria-controls={id}>
          <SidebarMenuButton tooltip={grupo} isActive={ativo}>
            <Icone />
            <span>{grupo}</span>
            <ChevronRightIcon className="ml-auto transition-transform duration-300 ease-saida group-data-[state=open]/colapsavel:rotate-90" />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <ConteudoAnimado id={id} aberto={aberto}>
          <SidebarMenuSub>
            {secoes.map((secao) => (
              <SidebarMenuSubItem key={secao.id}>
                <SidebarMenuSubButton
                  asChild
                  isActive={caminho === `/admin/configuracoes/${secao.id}`}
                >
                  <Link href={`/admin/configuracoes/${secao.id}`}>
                    <span>{secao.titulo}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </ConteudoAnimado>
      </SidebarMenuItem>
    </Collapsible>
  )
}

export function BarraLateralAdmin() {
  const caminho = usePathname()
  const [busca, setBusca] = useState("")
  const [configAberto, setConfigAberto] = useState(() => caminho.startsWith("/admin/configuracoes"))
  const [rodapeComBorda, setRodapeComBorda] = useState(false)
  const conteudo = useRef<HTMLDivElement>(null)
  const idConfig = useId()
  const termo = normalizar(busca)
  const permitidas = useSecoesPermitidas()
  const { pode } = useAcesso()
  const moduloLoja = buscarModulo(MODULO_DAS_CONFIGURACOES)
  const encontradas = termo
    ? permitidas.filter((secao) =>
        normalizar(`${secao.titulo} ${secao.descricao} ${secao.termos}`).includes(termo),
      )
    : []

  const medirRolagem = useCallback(() => {
    if (conteudo.current) setRodapeComBorda(temMaisAbaixo(conteudo.current))
  }, [])

  useEffect(medirRolagem, [medirRolagem])

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <MarcaLoja />
      </SidebarHeader>

      <SidebarContent ref={conteudo} onScroll={medirRolagem}>
        <nav aria-label="Menu do painel" className="flex flex-col gap-2">
          <MenuModulos />

          {(permitidas.length > 0 || (moduloLoja && pode("loja", "ver"))) && (
            <SidebarGroup>
              <SidebarGroupLabel>Configurações</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {moduloLoja && pode("loja", "ver") && (
                    <ItemDoMenu modulo={moduloLoja} ativo={estaEm(caminho, moduloLoja.href)} />
                  )}
                  {permitidas.length > 0 && (
                    <Collapsible open={configAberto} onOpenChange={setConfigAberto} asChild>
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild aria-controls={idConfig}>
                          <SidebarMenuButton
                            tooltip="Personalizar loja"
                            isActive={caminho.startsWith("/admin/configuracoes")}
                          >
                            <PaletteIcon />
                            <span>Personalizar loja</span>
                            <ChevronRightIcon className="ml-auto transition-transform duration-300 ease-saida group-data-[state=open]/menu-item:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <ConteudoAnimado id={idConfig} aberto={configAberto}>
                          <div className="flex flex-col gap-2 pt-1">
                            <div className="relative group-data-[collapsible=icon]:hidden">
                              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                              <SidebarInput
                                value={busca}
                                onChange={(evento) => setBusca(evento.target.value)}
                                placeholder="Buscar configuração"
                                aria-label="Buscar configuração"
                                data-busca-do-painel=""
                                className="pl-8"
                              />
                            </div>
                            <SidebarMenu>
                              {termo ? (
                                encontradas.length > 0 ? (
                                  encontradas.map(({ id, titulo, icone: Icone }) => (
                                    <SidebarMenuItem key={id}>
                                      <SidebarMenuButton
                                        asChild
                                        isActive={caminho === `/admin/configuracoes/${id}`}
                                      >
                                        <Link
                                          href={`/admin/configuracoes/${id}`}
                                          onClick={() => setBusca("")}
                                        >
                                          <Icone />
                                          <span>{titulo}</span>
                                        </Link>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))
                                ) : (
                                  <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                    Nenhuma configuração com “{busca.trim()}”.
                                  </p>
                                )
                              ) : (
                                <>
                                  <SidebarMenuItem>
                                    <SidebarMenuButton
                                      asChild
                                      isActive={caminho === "/admin/configuracoes"}
                                      tooltip="Todas as opções"
                                    >
                                      <Link href="/admin/configuracoes">
                                        <SettingsIcon />
                                        <span>Todas as opções</span>
                                      </Link>
                                    </SidebarMenuButton>
                                  </SidebarMenuItem>
                                  {GRUPOS.map((grupo) => (
                                    <ItemGrupo key={grupo} grupo={grupo} caminho={caminho} />
                                  ))}
                                </>
                              )}
                            </SidebarMenu>
                          </div>
                        </ConteudoAnimado>
                      </SidebarMenuItem>
                    </Collapsible>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </nav>
        <CartaoPro />
      </SidebarContent>

      <SidebarFooter
        data-borda={rodapeComBorda}
        className="border-t border-transparent transition-colors duration-150 data-[borda=true]:border-border/70"
      >
        <BlocoUsuario />
        <p className="flex items-center gap-2 px-2 pb-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-(--tom-preparo)" />
          Protótipo · salvo neste navegador
        </p>
      </SidebarFooter>
    </Sidebar>
  )
}
