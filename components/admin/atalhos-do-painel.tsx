"use client"

import {
  MonitorIcon,
  MoonIcon,
  PackageIcon,
  PackagePlusIcon,
  ReceiptIcon,
  SunIcon,
} from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { useEffect, useMemo, useRef, useState } from "react"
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
import { buscarNaPaleta, type ResultadoDaPaleta } from "@/lib/admin/busca-da-paleta"
import { pontuarComando } from "@/lib/admin/comandos"
import { usePedidos } from "@/lib/admin/dados/consultas"
import { useProdutos } from "@/lib/admin/dados/consultas-cardapio"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useModulosPermitidos } from "@/lib/admin/modulos-permitidos"
import { usePaleta } from "@/lib/admin/paleta"
import { AJUDA_DA_LISTA_DE_PEDIDOS } from "@/lib/admin/regras/teclado-da-lista"
import { useTeclasDaPaleta } from "@/lib/admin/use-teclas-da-paleta"
import { type GrupoDeContexto, useGruposDeContexto } from "./opcoes-de-contexto"

const PREFIXO_DO_PDV = "/admin/pdv"
const TECLA_DA_PALETA = "k"
const SELETOR_DE_BUSCA = '[data-busca-do-painel], input[type="search"], [role="searchbox"]'
const SEM_ESPERA = null
const SELETOR_DE_FORA_DO_ALCANCE = "[inert], [hidden], [aria-hidden='true']"

function buscaVisivel(): HTMLElement | null {
  const candidatos = document.querySelectorAll<HTMLElement>(SELETOR_DE_BUSCA)
  return (
    Array.from(candidatos).find(
      (campo) => !campo.hasAttribute("disabled") && !campo.closest(SELETOR_DE_FORA_DO_ALCANCE),
    ) ?? null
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

const SEM_DADOS: never[] = []

function useBuscaDeDados(aberta: boolean, busca: string) {
  const { pode } = useAcesso()
  const verPedidos = pode("pedidos", "ver")
  const verCardapio = pode("cardapio", "ver")
  const { data: pedidos } = usePedidos(undefined, { ativo: aberta && verPedidos })
  const { data: produtos } = useProdutos({ ativo: aberta && verCardapio })
  const achados = useMemo(
    () =>
      buscarNaPaleta(busca, {
        pedidos: verPedidos ? (pedidos ?? SEM_DADOS) : SEM_DADOS,
        produtos: verCardapio ? (produtos ?? SEM_DADOS) : SEM_DADOS,
      }),
    [busca, pedidos, produtos, verPedidos, verCardapio],
  )
  const { escopo } = useEscopoDoAdmin()
  const nomeDaFilial = useMemo(() => {
    const nomes = new Map(escopo.emEscopo.map((filial) => [filial.id, filial.nome]))
    const varias = escopo.emEscopo.length > 1
    return (filialId?: string) => (varias && filialId ? nomes.get(filialId) : undefined)
  }, [escopo.emEscopo])
  return { ...achados, nomeDaFilial, criarProduto: pode("cardapio", "criar") }
}

function GrupoDeDados({
  titulo,
  itens,
  icone: Icone,
  nomeDaFilial,
  ir,
}: {
  titulo: string
  itens: readonly ResultadoDaPaleta[]
  icone: typeof PackageIcon
  nomeDaFilial: (filialId?: string) => string | undefined
  ir: (href: string) => void
}) {
  if (itens.length === 0) return null
  return (
    <CommandGroup heading={titulo} forceMount>
      {itens.map(({ id, titulo: rotulo, href, filialId }) => {
        const filial = nomeDaFilial(filialId)
        return (
          <CommandItem
            key={`${filialId ?? ""}-${id}`}
            value={`${titulo} ${filialId ?? ""} ${id} ${rotulo}`}
            forceMount
            onSelect={() => ir(href)}
          >
            <Icone />
            <span>{rotulo}</span>
            {filial && <span className="text-xs text-muted-foreground">{filial}</span>}
          </CommandItem>
        )
      })}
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
  const [busca, setBusca] = useState("")
  const dados = useBuscaDeDados(aberta, busca)
  const fechar = () => definirPaleta(false)
  const mudarAbertura = (abrir: boolean) => {
    if (!abrir) setBusca("")
    definirPaleta(abrir)
  }
  const grupos = [filial, segmento, usuario].filter(
    (grupo): grupo is GrupoDeContexto => grupo !== null,
  )

  const ir = (href: string) => {
    roteador.push(href)
    mudarAbertura(false)
  }

  return (
    <CommandDialog
      open={aberta}
      onOpenChange={mudarAbertura}
      title="Paleta de comandos"
      description="Ache pedidos e produtos, vá para uma tela, troque o contexto ou o tema."
    >
      <Command filter={pontuarComando}>
        <CommandInput
          placeholder="Buscar pedido, produto ou tela"
          value={busca}
          onValueChange={setBusca}
        />
        <CommandList>
          {dados.pedidos.length + dados.produtos.length === 0 && (
            <CommandEmpty>Nada encontrado.</CommandEmpty>
          )}
          <GrupoDeDados
            titulo="Pedidos"
            itens={dados.pedidos}
            icone={ReceiptIcon}
            nomeDaFilial={dados.nomeDaFilial}
            ir={ir}
          />
          <GrupoDeDados
            titulo="Produtos"
            itens={dados.produtos}
            icone={PackageIcon}
            nomeDaFilial={dados.nomeDaFilial}
            ir={ir}
          />
          {dados.criarProduto && (
            <CommandGroup heading="Ações">
              <CommandItem
                value="Novo produto"
                keywords={["criar produto", "cadastrar produto"]}
                onSelect={() => ir("/admin/cardapio?produto=novo")}
              >
                <PackagePlusIcon />
                <span>Novo produto</span>
              </CommandItem>
            </CommandGroup>
          )}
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

const CAMINHO_DE_PEDIDOS = "/admin/pedidos"

const ATALHOS_GERAIS: readonly { teclas: string; descricao: string }[] = [
  { teclas: "/", descricao: "Ir para a busca da tela" },
  { teclas: "?", descricao: "Mostrar esta lista" },
]

function AjudaDeAtalhos() {
  const aberta = usePaleta((estado) => estado.ajudaAberta)
  const definirAjuda = usePaleta((estado) => estado.definirAjuda)
  const modulos = useModulosPermitidos()
  const teclasDaPaleta = useTeclasDaPaleta()
  const naListaDePedidos = usePathname().startsWith(CAMINHO_DE_PEDIDOS)
  const gerais = [
    { teclas: teclasDaPaleta, descricao: "Abrir a paleta de comandos" },
    ...ATALHOS_GERAIS,
  ]

  return (
    <Dialog open={aberta} onOpenChange={definirAjuda}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Atalhos do teclado</DialogTitle>
          <DialogDescription>Não valem dentro de campos de texto nem no PDV.</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col divide-y divide-border/60 text-sm">
          {gerais.map(({ teclas, descricao }) => (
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
        {naListaDePedidos && (
          <section aria-labelledby="atalhos-da-lista" className="flex flex-col gap-1">
            <h3 id="atalhos-da-lista" className="text-sm font-medium">
              Na lista de pedidos
            </h3>
            <dl className="flex flex-col divide-y divide-border/60 text-sm">
              {AJUDA_DA_LISTA_DE_PEDIDOS.map(({ teclas, descricao }) => (
                <div key={teclas} className="flex items-center justify-between gap-3 py-2">
                  <dt>{descricao}</dt>
                  <dd>
                    <kbd className="rounded-sm border border-border px-1.5 py-0.5 text-xs">
                      {teclas}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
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
