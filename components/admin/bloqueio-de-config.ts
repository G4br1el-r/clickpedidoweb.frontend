import { useEditaAlgumaConfig } from "@/lib/admin/acesso"

const MOTIVO_SEM_EDICAO_DE_CONFIG = "Sem permissão para editar"

export function useBloqueioDeConfig() {
  const edita = useEditaAlgumaConfig()
  return { bloqueado: !edita, motivo: edita ? null : MOTIVO_SEM_EDICAO_DE_CONFIG }
}
