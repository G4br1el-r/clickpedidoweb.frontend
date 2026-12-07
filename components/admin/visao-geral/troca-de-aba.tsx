"use client"

import type { ReactNode } from "react"
import { Sequencia } from "../secoes/sequencia"

export function TrocaDeAba({ chave, children }: { chave: string; children: ReactNode }) {
  return <Sequencia key={chave}>{children}</Sequencia>
}
