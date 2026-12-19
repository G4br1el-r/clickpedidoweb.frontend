"use client"

import { PlusIcon } from "lucide-react"
import { parseAsStringLiteral, useQueryState } from "nuqs"
import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useEquipe } from "@/lib/acesso/equipe"
import type { Funcionario, Role } from "@/lib/acesso/tipos"
import { useEscopoCarregado } from "@/lib/admin/escopo-carregado"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { BotaoAcao } from "../acao-protegida"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoLista } from "../esqueletos"
import { AbaFuncionarios } from "./funcionarios-da-equipe"
import { AbaPerfis } from "./perfis-de-acesso"

const ABAS_DA_EQUIPE = ["funcionarios", "perfis"] as const
type AbaDaEquipe = (typeof ABAS_DA_EQUIPE)[number]

export function PaginaEquipe() {
  const pronto = useEscopoCarregado()
  const lojaId = useSegmentoAtual((estado) => estado.segmento)
  const funcionarios = useEquipe((estado) => estado.funcionarios)
  const roles = useEquipe((estado) => estado.roles)
  const [aba, setAba] = useQueryState(
    "aba",
    parseAsStringLiteral(ABAS_DA_EQUIPE).withDefault("funcionarios"),
  )
  const [funcionarioEmEdicao, editarFuncionario] = useState<Funcionario | "novo" | null>(null)
  const [perfilEmEdicao, editarPerfil] = useState<Role | "novo" | null>(null)
  const total = funcionarios.filter((funcionario) => funcionario.lojaId === lojaId).length
  const resumo = `${total} ${total === 1 ? "funcionário" : "funcionários"} · ${roles.length} ${roles.length === 1 ? "perfil de acesso" : "perfis de acesso"}`

  return (
    <div className="flex w-full max-w-5xl flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Equipe e acessos"
        vivo
        resumo={pronto ? resumo : undefined}
        acoes={
          pronto && (
            <BotaoAcao
              acao="criar"
              type="button"
              size="sm"
              className="max-md:h-11"
              onClick={() =>
                aba === "funcionarios" ? editarFuncionario("novo") : editarPerfil("novo")
              }
            >
              <PlusIcon data-icon="inline-start" />
              {aba === "funcionarios" ? "Novo funcionário" : "Novo perfil"}
            </BotaoAcao>
          )
        }
      />
      <Tabs
        value={aba}
        onValueChange={(valor) => setAba(valor === "funcionarios" ? null : (valor as AbaDaEquipe))}
        className="gap-4"
      >
        <TabsList variant="line" className="justify-start max-md:h-11!">
          <TabsTrigger value="funcionarios" className="flex-none px-3">
            Funcionários
          </TabsTrigger>
          <TabsTrigger value="perfis" className="flex-none px-3">
            Perfis de acesso
          </TabsTrigger>
        </TabsList>
        {pronto ? (
          <>
            <TabsContent value="funcionarios">
              <AbaFuncionarios editando={funcionarioEmEdicao} aoEditar={editarFuncionario} />
            </TabsContent>
            <TabsContent value="perfis">
              <AbaPerfis editando={perfilEmEdicao} aoEditar={editarPerfil} />
            </TabsContent>
          </>
        ) : (
          <EsqueletoLista linhas={6} rotulo="Carregando a equipe" />
        )}
      </Tabs>
    </div>
  )
}
