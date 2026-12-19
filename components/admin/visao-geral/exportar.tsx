"use client"

import { CheckIcon, DownloadIcon } from "lucide-react"
import { createContext, type ReactNode, useContext, useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { type ColunaCsv, gerarCsv, nomeDoCsv } from "@/lib/admin/regras/dashboard/csv"
import type { Periodo } from "@/lib/admin/regras/periodo"

type Aba = { loja: string; aba: string; periodo: Periodo; imprimindo: boolean }

const ContextoDaAba = createContext<Aba | null>(null)

const CONFIRMACAO_MS = 1600

export function ProvedorDaAba({
  loja,
  aba,
  periodo,
  imprimindo = false,
  children,
}: Omit<Aba, "imprimindo"> & { imprimindo?: boolean; children: ReactNode }) {
  return (
    <ContextoDaAba.Provider value={{ loja, aba, periodo, imprimindo }}>
      {children}
    </ContextoDaAba.Provider>
  )
}

export const useImprimindo = () => useContext(ContextoDaAba)?.imprimindo ?? false

function baixar(nome: string, conteudo: string) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = endereco
  link.download = nome
  link.click()
  URL.revokeObjectURL(endereco)
}

export function useBaixarCsv() {
  const aba = useContext(ContextoDaAba)
  if (!aba) return null
  return <T,>(colunas: ColunaCsv<T>[], linhas: T[], tabela?: string) => {
    const nome = nomeDoCsv({
      loja: aba.loja,
      aba: aba.aba,
      ...(tabela ? { tabela } : {}),
      periodo: aba.periodo,
    })
    baixar(nome, gerarCsv(colunas, linhas))
    toast.success(`CSV baixado · ${nome}`)
  }
}

export function BaixarCsv<T>({
  tabela,
  colunas,
  linhas,
  comNomeDaTabela = false,
}: {
  tabela: string
  colunas: ColunaCsv<T>[]
  linhas: T[]
  comNomeDaTabela?: boolean
}) {
  const baixarCsv = useBaixarCsv()
  const [baixado, setBaixado] = useState(false)

  useEffect(() => {
    if (!baixado) return
    const espera = setTimeout(() => setBaixado(false), CONFIRMACAO_MS)
    return () => clearTimeout(espera)
  }, [baixado])

  if (!baixarCsv) return null
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-h-11 min-w-24 justify-center print:hidden md:min-h-0"
        aria-label={`Baixar CSV: ${tabela}`}
        onClick={() => {
          baixarCsv(colunas, linhas, comNomeDaTabela ? tabela : undefined)
          setBaixado(true)
        }}
      >
        {baixado ? (
          <CheckIcon data-icon="inline-start" className="text-(--tom-pronto)" />
        ) : (
          <DownloadIcon data-icon="inline-start" />
        )}
        {baixado ? "Baixado" : "CSV"}
      </Button>
      {baixado && (
        <span role="status" className="sr-only">
          CSV baixado: {tabela}
        </span>
      )}
    </>
  )
}
