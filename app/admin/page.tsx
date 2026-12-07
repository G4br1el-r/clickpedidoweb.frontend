import { Suspense } from "react"
import { CabecalhoAdmin } from "@/components/admin/cabecalho-admin"
import { CarregandoModulo, PaginaModulo } from "@/components/admin/pagina-modulo"

export default function AdminPage() {
  return (
    <>
      <CabecalhoAdmin trilha={[{ titulo: "Visão geral" }]} />
      <Suspense fallback={<CarregandoModulo />}>
        <PaginaModulo id="visao-geral" />
      </Suspense>
    </>
  )
}
