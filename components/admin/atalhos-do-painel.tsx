"use client"

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { useEffect, useMemo, useRef } from "react"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAcesso, useSecoesPermitidas } from "@/lib/admin/acesso"
import { ehCampoDeTexto, interpretarTecla } from "@/lib/admin/atalhos"
import { modulosDaPaleta, pontuarComando } from "@/lib/admin/comandos"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { usePaleta } from "@/lib/admin/paleta"
import { segmentosEmEscopo } from "@/lib/filiais/segmentos"
import { type GrupoDeContexto, useGruposDeContexto } from "./opcoes-de-contexto"

const PREFIXO_DO_PDV = "/admin/pdv"
const TECLA_DA_PALETA = "k"
const SELETOR_DE_BUSCA = '[data-busca-do-painel], input[type="search"], [role="searchbox"]'
const SEM_ESPERA = null

function buscaVisivel(): HTMLElement | null {
  const candidatos = document.querySelectorAll<HTMLElement>(SELETOR_DE_BUSCA)
  return Array.from(candidatos).find((campo) => !campo.hasAttribute("disabled")) ?? null
}

function useModulosPermitidos() {
  const { escopo } = useEscopoDoAdmin()
  const { pode } = useAcesso()
  return useMemo(
    () => modulosDaPaleta(segmentosEmEscopo(escopo), (id) => pode(id, "ver")),
    [escopo, pode],
  )
}

function GrupoDaPaleta({ grupo, fechar }: { grupo: GrupoDeContexto; fechar: () => void }) {
  return (
    <CommandGroup heading={grupo.titulo}>
      {grupo.opcoes.map(({ valor, rotulo, detalhe, icone: Icone }) => (
        <CommandItem
          key={valor}
          value={`${rotulo} (${grupo.titulo})`}
          keywords={[detalhe]}
          data-checked={valor === grupo.valor}
          onSelect={() => {
            grupo.escolher(valor)
            fechar()
          }}
        >
          {Icone && <Icone />}
          <span>{rotulo}</span>
          <span className="text-xs text-muted-foreground">{detalhe}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}

function PaletaDeComandos() {
  const aberta = usePaleta((estado) => estado.aberta)
  const definirPaleta = usePaleta((estado) => estado.definirPaleta)
  const roteador = useRouter()
  const { setTheme } = useTheme()
  const modulos = useModulosPermitidos()
  const secoes = useSecoesPermitidas()
  const { filial, segmento, usuario } = useGruposDeContexto()
  const fechar = () => definirPaleta(false)
  const grupos = [filial, segmento, usuario].filter(
    (grupo): grupo is GrupoDeContexto => grupo !== null,
  )

  const ir = (href: string) => {
    roteador.push(href)
    fechar()
  }

  return (
    <CommandDialog
      open={aberta}
      onOpenChange={definirPaleta}
      title="Paleta de comandos"
      description="Vá para uma tela, troque o contexto ou o tema."
    >
      <Command filter={pontuarComando}>
        <CommandInput placeholder="Ir para, trocar filial, segmento ou tema" />
        <CommandList>
          <CommandEmpty>Nada encontrado.</CommandEmpty>
          <CommandGroup heading="Ir para">
            {modulos.map(({ id, titulo, href, atalho }) => (
              <CommandItem key={id} value={titulo} keywords={["ir para"]} onSelect={() => ir(href)}>
                <span>{titulo}</span>
                {atalho && <CommandShortcut>g {atalho}</CommandShortcut>}
              </CommandItem>
            ))}
            {secoes.length > 0 && (
              <CommandItem
                value="Todas as opções de personalizar"
                onSelect={() => ir("/admin/configuracoes")}
              >
                <span>Personalizar loja: todas as opções</span>
              </CommandItem>
            )}
          </CommandGroup>
          {secoes.length > 0 && (
            <CommandGroup heading="Personalizar loja">
              {secoes.map(({ id, titulo }) => (
                <CommandItem
                  key={id}
                  value={`${titulo} (personalizar)`}
                  onSelect={() => ir(`/admin/configuracoes/${id}`)}
                >
                  <span>{titulo}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {grupos.map((grupo) => (
            <GrupoDaPaleta key={grupo.titulo} grupo={grupo} fechar={fechar} />
          ))}
          <CommandGroup heading="Tema">
            <CommandItem
              value="Tema claro"
              onSelect={() => {
                setTheme("light")
                fechar()
              }}
            >
              <SunIcon />
              <span>Tema claro</span>
            </CommandItem>
            <CommandItem
              value="Tema escuro"
              onSelect={() => {
                setTheme("dark")
                fechar()
              }}
            >
              <MoonIcon />
              <span>Tema escuro</span>
            </CommandItem>
            <CommandItem
              value="Tema do sistema"
              onSelect={() => {
                setTheme("system")
                fechar()
              }}
            >
              <MonitorIcon />
              <span>Tema do sistema</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

const ATALHOS_GERAIS: readonly { teclas: string; descricao: string }[] = [
  { teclas: "Ctrl K", descricao: "Abrir a paleta de comandos" },
  { teclas: "/", descricao: "Ir para a busca da tela" },
  { teclas: "?", descricao: "Mostrar esta lista" },
]

function AjudaDeAtalhos() {
  const aberta = usePaleta((estado) => estado.ajudaAberta)
  const definirAjuda = usePaleta((estado) => estado.definirAjuda)
  const modulos = useModulosPermitidos()

  return (
    <Dialog open={aberta} onOpenChange={definirAjuda}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Atalhos do teclado</DialogTitle>
          <DialogDescription>Não valem dentro de campos de texto nem no PDV.</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col divide-y divide-border/60 text-sm">
          {ATALHOS_GERAIS.map(({ teclas, descricao }) => (
            <div key={teclas} className="flex items-center justify-between gap-3 py-2">
              <dt>{descricao}</dt>
              <dd>
                <kbd className="rounded-sm border border-border px-1.5 py-0.5 text-xs">
                  {teclas}
                </kbd>
              </dd>
            </div>
          ))}
          {modulos
            .filter((modulo) => modulo.atalho)
            .map(({ id, titulo, atalho }) => (
              <div key={id} className="flex items-center justify-between gap-3 py-2">
                <dt>{titulo}</dt>
                <dd>
                  <kbd className="rounded-sm border border-border px-1.5 py-0.5 text-xs">
                    g {atalho}
                  </kbd>
                </dd>
              </div>
            ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}

export function AtalhosDoPainel() {
  const caminho = usePathname()
  const roteador = useRouter()
  const modulos = useModulosPermitidos()
  const aguardando = useRef<number | null>(SEM_ESPERA)
  const noPdv = caminho.startsWith(PREFIXO_DO_PDV)

  useEffect(() => {
    if (noPdv) return
    const aoTeclar = (evento: KeyboardEvent) => {
      const comModificador = evento.ctrlKey || evento.metaKey || evento.altKey
      if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === TECLA_DA_PALETA) {
        evento.preventDefault()
        const { aberta, definirPaleta } = usePaleta.getState()
        definirPaleta(!aberta)
        return
      }
      const resultado = interpretarTecla({
        tecla: evento.key,
        agora: Date.now(),
        aguardandoDesde: aguardando.current,
        emCampo: ehCampoDeTexto(evento.target),
        comModificador,
      })
      aguardando.current = resultado.tipo === "aguardar" ? resultado.aguardandoDesde : SEM_ESPERA
      if (resultado.tipo === "ir") {
        const alvo = modulos.find((modulo) => modulo.id === resultado.modulo)
        if (alvo) roteador.push(alvo.href)
      }
      if (resultado.tipo === "ajuda") usePaleta.getState().definirAjuda(true)
      if (resultado.tipo === "busca") {
        const busca = buscaVisivel()
        if (busca) {
          evento.preventDefault()
          busca.focus()
        }
      }
    }
    window.addEventListener("keydown", aoTeclar)
    return () => window.removeEventListener("keydown", aoTeclar)
  }, [noPdv, modulos, roteador])

  return (
    <>
      <PaletaDeComandos />
      <AjudaDeAtalhos />
    </>
  )
}
