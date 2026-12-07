import { zodResolver } from "@hookform/resolvers/zod"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormProvider, useForm } from "react-hook-form"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { type DadosCheckout, esquemaCheckout, valoresIniciais } from "@/lib/checkout"
import { useLojaAtual } from "@/lib/loja-atual"
import { PassoEntrega } from "./passo-entrega"

function Formulario({ valores }: { valores?: Partial<DadosCheckout> }) {
  const formulario = useForm<DadosCheckout>({
    resolver: zodResolver(esquemaCheckout),
    defaultValues: { ...valoresIniciais(null), ...valores },
    mode: "onTouched",
  })
  return (
    <FormProvider {...formulario}>
      <PassoEntrega />
    </FormProvider>
  )
}

function abrir(valores?: Partial<DadosCheckout>) {
  const usuario = userEvent.setup()
  render(<Formulario valores={valores} />)
  return usuario
}

const ENDERECO = {
  logradouro: "Rua das Flores",
  bairro: "Jardim Aquarius",
  localidade: "São José dos Campos",
  uf: "SP",
}

describe("PassoEntrega", () => {
  beforeEach(() => {
    useLojaAtual.setState(useLojaAtual.getInitialState(), true)
  })

  test("enquanto busca o CEP, espera com o carregador do nicho", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    )
    const usuario = abrir()

    await usuario.type(screen.getByLabelText("CEP"), "12245000")

    const busca = screen.getByText("Buscando endereço").parentElement as HTMLElement
    expect(within(busca).getByTestId("carregador-pizzaria")).toBeInTheDocument()
  })

  test("achado o CEP, completa a rua e mostra a taxa do bairro", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(ENDERECO))),
    )
    const usuario = abrir()

    await usuario.type(screen.getByLabelText("CEP"), "12245000")

    expect(await screen.findByText("Rua das Flores")).toBeInTheDocument()
    expect(screen.getByText("Endereço encontrado")).toBeInTheDocument()
    expect(screen.getByText(/Entrega para Jardim Aquarius/)).toHaveTextContent("R$ 8,00")
  })

  test("com o CEP achado, mostra o endereço num cartão e pede só o número", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(ENDERECO))),
    )
    const usuario = abrir()

    await usuario.type(screen.getByLabelText("CEP"), "12245000")

    const cartao = await screen.findByRole("group", { name: "Endereço encontrado pelo CEP" })
    expect(cartao).toHaveTextContent("Rua das Flores")
    expect(cartao).toHaveTextContent("Jardim Aquarius · São José dos Campos/SP")
    expect(screen.queryByLabelText("Rua")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Número")).toBeInTheDocument()

    await usuario.click(screen.getByRole("button", { name: "Trocar" }))

    expect(await screen.findByLabelText("Rua")).toHaveValue("Rua das Flores")
  })

  test("CEP que não existe: some o erro de 8 números e vira aviso de que não achou", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ erro: true }))),
    )
    const usuario = abrir()
    const cep = screen.getByLabelText("CEP")

    await usuario.click(cep)
    await usuario.tab()
    expect(await screen.findByText("Digite os 8 números do CEP")).toBeInTheDocument()

    await usuario.type(cep, "12245000")

    expect(await screen.findByText("Não achamos esse CEP, preencha abaixo")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByText("Digite os 8 números do CEP")).not.toBeInTheDocument(),
    )
  })

  test("o erro da rua some quando o CEP completa o endereço", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(ENDERECO))),
    )
    const usuario = abrir()

    await usuario.click(screen.getByRole("button", { name: "Não sei meu CEP" }))
    await usuario.click(screen.getByLabelText("Rua"))
    await usuario.tab()
    expect(await screen.findByText("Informe a rua")).toBeInTheDocument()

    await usuario.type(screen.getByLabelText("CEP"), "12245000")

    await waitFor(() => expect(screen.queryByText("Informe a rua")).not.toBeInTheDocument())
  })

  test("na retirada, mostra o balcão da loja e quando fica pronto", async () => {
    const usuario = abrir()

    await usuario.click(screen.getByRole("radio", { name: "Retirar no balcão" }))

    expect(await screen.findByText("Retirar em Casa da Pizza")).toBeInTheDocument()
    expect(screen.getByText(/Fica pronto em/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Abrir no mapa" })).toBeInTheDocument()
  })
})
