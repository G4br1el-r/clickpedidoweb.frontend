import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useEquipe } from "@/lib/acesso/equipe"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useUsuarioAtual } from "@/lib/admin/usuario-atual"
import { BlocoUsuario } from "./bloco-usuario"

vi.mock("sonner", () => ({ toast: vi.fn() }))

function renderizar(aberta: boolean) {
  return render(
    <TooltipProvider>
      <SidebarProvider defaultOpen={aberta}>
        <BlocoUsuario />
      </SidebarProvider>
    </TooltipProvider>,
  )
}

beforeEach(() => {
  useSegmentoAtual.setState(useSegmentoAtual.getInitialState(), true)
  useEquipe.setState(useEquipe.getInitialState(), true)
  useUsuarioAtual.setState(useUsuarioAtual.getInitialState(), true)
  vi.mocked(toast).mockClear()
})

describe("BlocoUsuario", () => {
  test("barra aberta: avatar com as iniciais, nome, perfil e o botão de sair", () => {
    renderizar(true)

    expect(screen.getByText("Marcos Duarte")).toBeInTheDocument()
    expect(screen.getByText("Dono")).toBeInTheDocument()
    expect(screen.getByText("MD")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument()
  })

  test("com foto no cadastro, mostra a foto", async () => {
    useEquipe.setState({
      funcionarios: useEquipe
        .getState()
        .funcionarios.map((pessoa) =>
          pessoa.id === "pizzaria-dono" ? { ...pessoa, foto: "/foto-do-dono.png" } : pessoa,
        ),
    })
    renderizar(true)

    expect(await screen.findByRole("img", { name: "Marcos Duarte" })).toHaveAttribute(
      "src",
      expect.stringContaining("foto-do-dono"),
    )
  })

  test("sair limpa o funcionário escolhido e avisa", async () => {
    useUsuarioAtual.getState().escolher("qualquer")
    renderizar(true)

    await userEvent.click(screen.getByRole("button", { name: "Sair" }))

    expect(useUsuarioAtual.getState().funcionarioId).toBeNull()
    expect(toast).toHaveBeenCalledWith("Você saiu.")
  })

  test("barra recolhida: só o avatar; ao clicar, abre o pop-up com o nome e o sair", async () => {
    renderizar(false)

    expect(screen.queryByText("Marcos Duarte")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Sair" })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Conta de Marcos Duarte" }))

    expect(await screen.findByText("Marcos Duarte")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("menuitem", { name: "Sair" }))
    expect(toast).toHaveBeenCalledWith("Você saiu.")
  })
})
