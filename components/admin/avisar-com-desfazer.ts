import { toast } from "sonner"

export const DESFAZER_EM_MS = 6000

export function avisarComDesfazer(mensagem: string, desfazer: () => void, descricao?: string) {
  toast.success(mensagem, {
    duration: DESFAZER_EM_MS,
    description: descricao,
    action: { label: "Desfazer", onClick: desfazer },
  })
}
