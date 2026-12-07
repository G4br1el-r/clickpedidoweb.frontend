"use client"

import { BikeIcon, CheckIcon, MapPinIcon, StoreIcon } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useRef, useState } from "react"
import { Controller, useFormContext, useWatch } from "react-hook-form"
import { PatternFormat } from "react-number-format"
import { toast } from "sonner"
import { registroSegmentos } from "@/components/segmentos/registro"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { RadioGroup } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  acharBairro,
  buscarCep,
  type DadosCheckout,
  rotuloDaRetirada,
  somenteDigitos,
} from "@/lib/checkout"
import { emReais } from "@/lib/formato"
import { useLoja } from "@/lib/loja-atual"
import { cn } from "@/lib/utils"
import { CabecalhoPasso } from "./cabecalho-passo"
import { Campo, ESTILO_CAMPO } from "./campo"
import { CartaoOpcao } from "./cartao-opcao"
import { CURVA_SAIDA } from "./movimento"
import { Revelar } from "./revelar"

type Busca = "parada" | "buscando" | "achou" | "nao-achou"

const ATRASO_FOCO_NUMERO_MS = 380
const ID_TOAST_CEP = "checkout-cep"
const CAMPOS_DO_ENDERECO = ["cep", "rua", "numero", "bairro"] as const

function BlocoEndereco() {
  const lojaEscolhida = useLoja()
  const { Carregador } = registroSegmentos[lojaEscolhida.segmento]
  const {
    register,
    control,
    setValue,
    getValues,
    clearErrors,
    trigger,
    formState: { errors },
  } = useFormContext<DadosCheckout>()
  const cep = useWatch({ control, name: "cep" })
  const bairro = useWatch({ control, name: "bairro" })
  const rua = useWatch({ control, name: "rua" })
  const cidade = useWatch({ control, name: "cidade" })
  const uf = useWatch({ control, name: "uf" })
  const [busca, setBusca] = useState<Busca>("parada")
  const [bairroForaDaArea, setBairroForaDaArea] = useState("")
  const [manual, setManual] = useState(() => Boolean(getValues("rua")))
  const ultimoBuscado = useRef(somenteDigitos(getValues("cep")))
  const refNumero = useRef<HTMLInputElement | null>(null)
  const digitos = somenteDigitos(cep)
  const [trocando, setTrocando] = useState(false)
  const cartao = busca === "achou" && !trocando && !manual && Boolean(rua)
  const completo = !cartao
  const mostrarCampos = manual || busca === "achou" || busca === "nao-achou"
  const taxa = lojaEscolhida.entrega.bairros.find(({ nome }) => nome === bairro)?.taxa

  useEffect(() => {
    if (digitos.length !== 8 || digitos === ultimoBuscado.current) return
    ultimoBuscado.current = digitos
    clearErrors("cep")
    setTrocando(false)
    const controle = new AbortController()
    setBusca("buscando")
    buscarCep(digitos, controle.signal)
      .then((endereco) => {
        if (!endereco) {
          setBusca("nao-achou")
          toast.info("Não achamos esse CEP", { id: ID_TOAST_CEP })
          return
        }
        setValue("rua", endereco.rua)
        setValue("cidade", endereco.cidade)
        setValue("uf", endereco.uf)
        const atendido = acharBairro(endereco.bairro)
        setValue("bairro", atendido?.nome ?? "")
        setBairroForaDaArea(atendido ? "" : endereco.bairro)
        clearErrors(["rua", "bairro", "cep"])
        if (atendido) void trigger(CAMPOS_DO_ENDERECO.filter((campo) => campo !== "numero"))
        setBusca("achou")
        setTimeout(() => refNumero.current?.focus({ preventScroll: false }), ATRASO_FOCO_NUMERO_MS)
      })
      .catch((erro: unknown) => {
        if (erro instanceof DOMException && erro.name === "AbortError") return
        setBusca("nao-achou")
        toast.info("Não achamos esse CEP", { id: ID_TOAST_CEP })
      })
    return () => controle.abort()
  }, [digitos, setValue, clearErrors, trigger])

  const { ref: refNumeroForm, ...numero } = register("numero")

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_1fr] sm:items-start">
        <Campo
          id="cep"
          rotulo="CEP"
          erro={errors.cep?.message}
          dica={
            busca === "nao-achou"
              ? "Não achamos esse CEP, preencha abaixo"
              : busca === "achou"
                ? undefined
                : "Digite o CEP que a gente completa o endereço."
          }
        >
          <Controller
            control={control}
            name="cep"
            render={({ field: { ref, onChange, ...campo } }) => (
              <InputGroup className="h-12 rounded-xl bg-background">
                <PatternFormat
                  {...campo}
                  getInputRef={ref}
                  onValueChange={({ formattedValue }) => onChange(formattedValue)}
                  format="#####-###"
                  customInput={InputGroupInput}
                  id="cep"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="00000-000"
                  aria-invalid={Boolean(errors.cep)}
                  aria-describedby={errors.cep ? "cep-erro" : undefined}
                  className="h-full pl-3.5 text-base md:text-base"
                />
                <InputGroupAddon align="inline-end" className="pr-3.5">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {busca === "buscando" ? (
                      <motion.span
                        key="buscando"
                        className="flex"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
                        transition={{ duration: 0.18, ease: CURVA_SAIDA }}
                      >
                        <Carregador className="size-6" />
                        <span className="sr-only">Buscando endereço</span>
                      </motion.span>
                    ) : busca === "achou" ? (
                      <motion.span
                        key="achou"
                        className="flex"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1 } }}
                        transition={{ duration: 0.22, ease: CURVA_SAIDA }}
                      >
                        <CheckIcon className="size-5 text-sucesso" strokeWidth={2.5} />
                        <span className="sr-only">Endereço encontrado</span>
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                </InputGroupAddon>
              </InputGroup>
            )}
          />
        </Campo>
        {!mostrarCampos && (
          <Button
            type="button"
            variant="ghost"
            className="-ml-3 h-11 w-fit rounded-full px-3 text-sm font-medium text-marca-texto underline decoration-marca-texto/40 underline-offset-4 hover:bg-transparent hover:decoration-marca-texto sm:mt-7 sm:ml-0"
            onClick={() => setManual(true)}
          >
            Não sei meu CEP
          </Button>
        )}
      </div>

      <Revelar aberto={mostrarCampos} className="-mx-1 px-1">
        <div className="flex max-w-lg flex-col gap-4 pt-1 pb-1">
          {cartao && (
            <fieldset
              aria-label="Endereço encontrado pelo CEP"
              className="flex min-w-0 items-center gap-3 rounded-xl border border-border px-3.5 py-3"
            >
              <MapPinIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{rua}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {[bairro, cidade && uf ? `${cidade}/${uf.toUpperCase()}` : cidade]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="h-11 shrink-0 rounded-full px-3 text-sm font-medium text-marca-texto hover:bg-muted"
                onClick={() => setTrocando(true)}
              >
                Trocar
              </Button>
            </fieldset>
          )}
          <div className="grid grid-cols-6 gap-4">
            {completo && (
              <Campo id="rua" rotulo="Rua" erro={errors.rua?.message} className="col-span-6">
                <Input
                  id="rua"
                  autoComplete="address-line1"
                  maxLength={120}
                  aria-invalid={Boolean(errors.rua)}
                  aria-describedby={errors.rua ? "rua-erro" : undefined}
                  className={ESTILO_CAMPO}
                  {...register("rua")}
                />
              </Campo>
            )}
            <Campo id="numero" rotulo="Número" erro={errors.numero?.message} className="col-span-2">
              <Input
                id="numero"
                inputMode="numeric"
                maxLength={20}
                aria-invalid={Boolean(errors.numero)}
                aria-describedby={errors.numero ? "numero-erro" : undefined}
                className={ESTILO_CAMPO}
                ref={(elemento) => {
                  refNumeroForm(elemento)
                  refNumero.current = elemento
                }}
                {...numero}
              />
            </Campo>
            <Campo id="complemento" rotulo="Complemento" opcional className="col-span-4">
              <Input
                id="complemento"
                autoComplete="address-line2"
                maxLength={60}
                placeholder="Apto, bloco, casa 2"
                className={ESTILO_CAMPO}
                {...register("complemento")}
              />
            </Campo>
            {(completo || !bairro) && (
              <Campo
                id="bairro"
                rotulo="Bairro"
                erro={errors.bairro?.message}
                dica={
                  bairroForaDaArea
                    ? `${bairroForaDaArea} não está na área de entrega. Escolha o bairro mais próximo ou retire na loja.`
                    : undefined
                }
                className="col-span-6 sm:col-span-3"
              >
                <Controller
                  control={control}
                  name="bairro"
                  render={({ field }) => (
                    <Select
                      value={field.value ?? ""}
                      onValueChange={(valor) => {
                        field.onChange(valor)
                        setBairroForaDaArea("")
                        clearErrors("bairro")
                      }}
                    >
                      <SelectTrigger
                        id="bairro"
                        ref={field.ref}
                        aria-invalid={Boolean(errors.bairro)}
                        aria-describedby={errors.bairro ? "bairro-erro" : undefined}
                        className="h-12! w-full rounded-xl bg-background px-3.5 text-base focus-visible:ring-ring"
                      >
                        <SelectValue placeholder="Escolha o bairro">{field.value}</SelectValue>
                      </SelectTrigger>
                      <SelectContent position="popper" className="rounded-xl">
                        <SelectGroup>
                          {lojaEscolhida.entrega.bairros.map(({ nome, taxa: valor }) => (
                            <SelectItem key={nome} value={nome} className="min-h-11 py-2 text-base">
                              <span className="flex w-full items-center justify-between gap-4">
                                <span>{nome}</span>
                                <span className="text-sm text-muted-foreground tabular-nums">
                                  {emReais(valor)}
                                </span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Campo>
            )}
            {completo && (
              <>
                <Campo id="cidade" rotulo="Cidade" className="col-span-4 sm:col-span-2">
                  <Input
                    id="cidade"
                    autoComplete="address-level2"
                    maxLength={80}
                    className={ESTILO_CAMPO}
                    {...register("cidade")}
                  />
                </Campo>
                <Campo id="uf" rotulo="UF" className="col-span-2 sm:col-span-1">
                  <Input
                    id="uf"
                    autoComplete="address-level1"
                    maxLength={2}
                    className={cn(ESTILO_CAMPO, "uppercase")}
                    {...register("uf")}
                  />
                </Campo>
              </>
            )}
            <Campo id="referencia" rotulo="Ponto de referência" opcional className="col-span-6">
              <Input
                id="referencia"
                maxLength={120}
                placeholder="Ex.: portão azul, perto da padaria"
                className={ESTILO_CAMPO}
                {...register("referencia")}
              />
            </Campo>
          </div>
        </div>
      </Revelar>

      <AnimatePresence initial={false}>
        {taxa !== undefined && (
          <motion.p
            key={bairro}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.22, ease: CURVA_SAIDA }}
            className="flex items-center gap-1 border-t border-border/70 pt-4 text-[15px] text-muted-foreground"
            aria-live="polite"
          >
            Entrega para {bairro}:{" "}
            <strong className="ml-auto flex items-center gap-2 font-semibold text-foreground tabular-nums">
              <span aria-hidden="true" className="h-3.5 w-[3px] rounded-full bg-primary" />
              {emReais(taxa)}
            </strong>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function BlocoRetirada() {
  const loja = useLoja()
  const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loja.endereco)}`

  return (
    <div className="flex items-start gap-3 border-t border-border/70 pt-4">
      <MapPinIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{rotuloDaRetirada(loja.nome)}</p>
        <p className="text-sm text-muted-foreground">{loja.endereco}</p>
        <p className="text-sm text-muted-foreground">Fica pronto em {loja.retirada.tempo}</p>
        <a
          href={mapa}
          target="_blank"
          rel="noopener noreferrer"
          className="-mb-2 inline-flex min-h-11 items-center text-sm font-medium text-marca-texto underline decoration-marca-texto/40 underline-offset-4 hover:decoration-marca-texto"
        >
          Abrir no mapa
        </a>
      </div>
    </div>
  )
}

export function PassoEntrega() {
  const { control } = useFormContext<DadosCheckout>()
  const loja = useLoja()

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPasso titulo="Como você quer receber?" />
      <Controller
        control={control}
        name="tipo"
        render={({ field }) => (
          <>
            <RadioGroup
              aria-label="Forma de receber"
              value={field.value}
              onValueChange={field.onChange}
              className="grid gap-2.5 sm:grid-cols-2"
            >
              <CartaoOpcao
                valor="entrega"
                testId="opcao-entrega"
                selecionado={field.value === "entrega"}
                icone={<BikeIcon />}
                titulo="Entrega"
                detalhe={loja.entrega.tempo}
              />
              <CartaoOpcao
                valor="retirada"
                testId="opcao-retirada"
                selecionado={field.value === "retirada"}
                icone={<StoreIcon />}
                titulo="Retirar no balcão"
                detalhe={loja.retirada.tempo}
                lateral={<span className="text-sucesso">Grátis</span>}
              />
            </RadioGroup>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={field.value}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.24, ease: CURVA_SAIDA }}
              >
                {field.value === "entrega" ? <BlocoEndereco /> : <BlocoRetirada />}
              </motion.div>
            </AnimatePresence>
          </>
        )}
      />
    </div>
  )
}
