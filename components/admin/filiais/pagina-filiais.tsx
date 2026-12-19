"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Building2Icon, PencilIcon, PlusIcon, StoreIcon } from "lucide-react"
import { useId, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { NumericFormat, PatternFormat } from "react-number-format"
import { toast } from "sonner"
import { Dica } from "@/components/dica"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useLoja } from "@/lib/admin/dados/consultas"
import { useSalvarFilial } from "@/lib/admin/dados/consultas-filiais-cadastro"
import { useEscopoDoAdmin } from "@/lib/admin/dados/escopo"
import { useEscopoCarregado } from "@/lib/admin/escopo-carregado"
import { useFilialAtual } from "@/lib/admin/filial-atual"
import { esquemaFilial, type FormularioFilial } from "@/lib/admin/regras/esquema-filial"
import { formatarTelefone } from "@/lib/admin/regras/mensagens"
import { buscarSegmento, SEGMENTOS_PAINEL } from "@/lib/admin/segmentos-painel"
import { motivoDeNaoDesativar } from "@/lib/filiais/ativacao"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import type { Filial } from "@/lib/filiais/tipos"
import { BotaoAcao, Cadeado, ComMotivoDeBloqueio, useBloqueio } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { CabecalhoPagina } from "../cabecalho-pagina"
import { EsqueletoLista } from "../esqueletos"
import { Interruptor } from "../interruptor"
import { BotaoCarregando } from "../movimento/botao-carregando"
import {
  type ProtecaoDoFormulario,
  useAvisarSujo,
  useFecharComConfirmacao,
} from "../protecao-de-saida"
import { Traco } from "../traco"
import { useRecusaInline } from "../use-recusa-inline"

const ROTULOS_DE_SITUACAO = { ligado: "Ativa", desligado: "Inativa" }
const FORMATO_DO_TELEFONE_FIXO = "(##) ####-#####"
const FORMATO_DO_CELULAR = "(##) #####-####"
const DIGITOS_DO_TELEFONE_FIXO = 10

function FormularioDaFilial({
  filial,
  taxaInicial,
  aoFechar,
  aoCancelar,
  aoMudarSujo,
}: {
  filial?: Filial
  taxaInicial: number
  aoFechar: () => void
} & ProtecaoDoFormulario) {
  const { lojaId } = useEscopoDoAdmin()
  const salvar = useSalvarFilial(lojaId, filial)
  const idNome = useId()
  const idEndereco = useId()
  const idTelefone = useId()
  const idTaxa = useId()
  const idSegmento = useId()
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors, isDirty },
  } = useForm<FormularioFilial, unknown, ReturnType<typeof esquemaFilial.parse>>({
    resolver: zodResolver(esquemaFilial),
    defaultValues: {
      nome: filial?.nome ?? "",
      modo: filial?.modo ?? "variacao",
      segmento: filial?.segmento ?? lojaId,
      endereco: filial?.endereco ?? "",
      telefone: filial?.telefone.replace(/\D/g, "") ?? "",
      taxaEntregaPadrao: taxaInicial,
    },
  })
  useAvisarSujo(isDirty, aoMudarSujo)
  const modo = watch("modo")

  return (
    <form
      noValidate
      onSubmit={handleSubmit((dados) =>
        salvar.mutate(dados, {
          onSuccess: () => {
            toast.success(filial ? "Filial atualizada." : "Filial criada.")
            aoFechar()
          },
          onError: (erro) => toast.error(erro.message),
        }),
      )}
    >
      <DialogHeader>
        <DialogTitle>{filial ? "Editar filial" : "Nova filial"}</DialogTitle>
        <DialogDescription>
          Cada filial tem os próprios pedidos, mesas, motoboys, estoque e horários.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="my-4 gap-4">
        <Field data-invalid={Boolean(errors.nome)}>
          <FieldLabel htmlFor={idNome}>Nome da filial</FieldLabel>
          <Input
            id={idNome}
            autoComplete="off"
            aria-invalid={Boolean(errors.nome)}
            {...register("nome")}
          />
          <FieldError errors={[errors.nome]} />
        </Field>
        {filial ? (
          <p className="text-sm text-muted-foreground">
            {filial.modo === "proprio" ? "Negócio próprio" : "Variação da loja"} ·{" "}
            {buscarSegmento(filial.segmento).nome}
          </p>
        ) : (
          <>
            <Controller
              control={control}
              name="modo"
              render={({ field }) => (
                <RadioGroup value={field.value} onValueChange={field.onChange} className="gap-3">
                  <Field orientation="horizontal">
                    <RadioGroupItem value="variacao" id="modo-variacao" />
                    <FieldLabel htmlFor="modo-variacao">
                      Variação da loja: mesmo cardápio, com produtos e preços independentes
                    </FieldLabel>
                  </Field>
                  <Field orientation="horizontal">
                    <RadioGroupItem value="proprio" id="modo-proprio" />
                    <FieldLabel htmlFor="modo-proprio">
                      Negócio próprio: outro segmento, com cardápio e nome próprios
                    </FieldLabel>
                  </Field>
                </RadioGroup>
              )}
            />
            {modo === "proprio" && (
              <Field>
                <FieldLabel id={idSegmento}>Segmento</FieldLabel>
                <Controller
                  control={control}
                  name="segmento"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-labelledby={idSegmento} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SEGMENTOS_PAINEL.map((segmento) => (
                          <SelectItem key={segmento.id} value={segmento.id}>
                            {segmento.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            )}
          </>
        )}
        <Field data-invalid={Boolean(errors.endereco)}>
          <FieldLabel htmlFor={idEndereco}>Endereço</FieldLabel>
          <Input
            id={idEndereco}
            autoComplete="off"
            aria-invalid={Boolean(errors.endereco)}
            {...register("endereco")}
          />
          <FieldError errors={[errors.endereco]} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.telefone)}>
            <FieldLabel htmlFor={idTelefone}>Telefone</FieldLabel>
            <Controller
              control={control}
              name="telefone"
              render={({ field }) => (
                <PatternFormat
                  id={idTelefone}
                  customInput={Input}
                  format={
                    field.value.length > DIGITOS_DO_TELEFONE_FIXO
                      ? FORMATO_DO_CELULAR
                      : FORMATO_DO_TELEFONE_FIXO
                  }
                  inputMode="tel"
                  className="tabular-nums"
                  aria-invalid={Boolean(errors.telefone)}
                  value={field.value}
                  onValueChange={({ value }) => field.onChange(value)}
                  onBlur={field.onBlur}
                />
              )}
            />
            <FieldError errors={[errors.telefone]} />
          </Field>
          <Field data-invalid={Boolean(errors.taxaEntregaPadrao)}>
            <FieldLabel htmlFor={idTaxa}>Taxa padrão de entrega</FieldLabel>
            <Controller
              control={control}
              name="taxaEntregaPadrao"
              render={({ field }) => (
                <NumericFormat
                  id={idTaxa}
                  customInput={Input}
                  inputMode="decimal"
                  prefix="R$ "
                  decimalSeparator=","
                  thousandSeparator="."
                  decimalScale={2}
                  className="tabular-nums"
                  aria-invalid={Boolean(errors.taxaEntregaPadrao)}
                  value={field.value}
                  onValueChange={({ floatValue }) => field.onChange(floatValue)}
                  onBlur={field.onBlur}
                />
              )}
            />
            <FieldError errors={[errors.taxaEntregaPadrao]} />
          </Field>
        </div>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={aoCancelar}>
          Cancelar
        </Button>
        <BotaoCarregando
          type="submit"
          acao={filial ? "editar" : "criar"}
          carregando={salvar.isPending}
          rotuloCarregando="Salvando a filial"
        >
          Salvar filial
        </BotaoCarregando>
      </DialogFooter>
    </form>
  )
}

function EditarFilial({
  filial,
  aoFechar,
  ...protecao
}: { filial: Filial; aoFechar: () => void } & ProtecaoDoFormulario) {
  const { data: loja } = useLoja(filial.id)
  if (!loja) {
    return (
      <DialogHeader>
        <DialogTitle>Editar filial</DialogTitle>
        <DialogDescription>Carregando os dados da filial.</DialogDescription>
      </DialogHeader>
    )
  }
  return (
    <FormularioDaFilial
      filial={filial}
      taxaInicial={loja.taxaEntregaPadrao}
      aoFechar={aoFechar}
      {...protecao}
    />
  )
}

function LinhaDaFilial({ filial, aoEditar }: { filial: Filial; aoEditar: () => void }) {
  const alternar = useRegistroDeFiliais((estado) => estado.alternar)
  const escolher = useFilialAtual((estado) => estado.escolher)
  const { bloqueado, motivo } = useBloqueio("editar")
  const recusa = useRecusaInline()
  const segmento = buscarSegmento(filial.segmento)
  const Icone = segmento.icone

  const mudarSituacao = (ativar: boolean) => {
    const impedimento = ativar
      ? null
      : motivoDeNaoDesativar(useRegistroDeFiliais.getState().filiais, filial.id)
    if (impedimento) return impedimento
    alternar(filial.id)
    recusa.limpar()
    avisarComDesfazer(`${filial.nome} ${ativar ? "reativada" : "desativada"}.`, () => {
      if (!alternar(filial.id)) toast.error("Não deu para desfazer.")
    })
    return null
  }

  return (
    <TableRow>
      <TableCell className="max-w-56">
        <div className="flex items-start gap-2">
          <Traco tom={filial.ativa ? "pronto" : "fim"} className="mt-0.5" />
          <div className="grid min-w-0 leading-tight">
            <span className="truncate font-medium">{filial.nome}</span>
            {filial.modo === "proprio" && (
              <span className="text-xs text-muted-foreground">Negócio próprio</span>
            )}
            <p
              aria-live="polite"
              className="text-xs whitespace-normal text-destructive empty:hidden"
            >
              {recusa.mensagem}
            </p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Icone className="size-4" />
          {segmento.nome}
        </span>
      </TableCell>
      <TableCell className="hidden max-w-64 truncate lg:table-cell">{filial.endereco}</TableCell>
      <TableCell className="hidden tabular-nums xl:table-cell">
        {formatarTelefone(filial.telefone)}
      </TableCell>
      <TableCell>
        <ComMotivoDeBloqueio motivo={motivo}>
          <Interruptor
            aria-label={`${filial.nome} ativa`}
            marcado={filial.ativa}
            disabled={bloqueado}
            rotulos={ROTULOS_DE_SITUACAO}
            aoMudar={mudarSituacao}
            aoRecusar={recusa.mostrar}
          />
        </ComMotivoDeBloqueio>
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          <Dica texto={`Ver painel da ${filial.nome}`}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Ver painel da ${filial.nome}`}
              disabled={!filial.ativa}
              onClick={() => escolher(filial.id)}
            >
              <StoreIcon />
            </Button>
          </Dica>
          <ComMotivoDeBloqueio motivo={motivo}>
            <Dica texto={`Editar ${filial.nome}`}>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Editar ${filial.nome}`}
                disabled={bloqueado}
                onClick={aoEditar}
              >
                {bloqueado ? <Cadeado /> : <PencilIcon />}
              </Button>
            </Dica>
          </ComMotivoDeBloqueio>
        </div>
      </TableCell>
    </TableRow>
  )
}

export function PaginaFiliais() {
  const pronto = useEscopoCarregado()
  const { filiais } = useEscopoDoAdmin()
  const [editando, setEditando] = useState<Filial | "nova" | null>(null)
  const fechar = () => setEditando(null)
  const { tentarFechar, marcarSujo, confirmacao } = useFecharComConfirmacao(fechar)

  return (
    <div className="flex w-full max-w-5xl flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8">
      <CabecalhoPagina
        titulo="Filiais"
        vivo
        resumo={
          pronto ? `${filiais.length} ${filiais.length === 1 ? "filial" : "filiais"}` : undefined
        }
        acoes={
          pronto && (
            <BotaoAcao
              acao="criar"
              type="button"
              size="sm"
              className="max-md:h-11"
              onClick={() => setEditando("nova")}
            >
              <PlusIcon data-icon="inline-start" />
              Nova filial
            </BotaoAcao>
          )
        }
      />
      {!pronto ? (
        <EsqueletoLista linhas={3} rotulo="Carregando as filiais" />
      ) : filiais.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2Icon />
            </EmptyMedia>
            <EmptyTitle>Nenhuma filial ainda</EmptyTitle>
            <EmptyDescription>Cadastre a primeira filial da loja.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table aria-label="Filiais">
          <TableHeader>
            <TableRow>
              <TableHead>Filial</TableHead>
              <TableHead>Segmento</TableHead>
              <TableHead className="hidden lg:table-cell">Endereço</TableHead>
              <TableHead className="hidden xl:table-cell">Telefone</TableHead>
              <TableHead>Ativa</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filiais.map((filial) => (
              <LinhaDaFilial key={filial.id} filial={filial} aoEditar={() => setEditando(filial)} />
            ))}
          </TableBody>
        </Table>
      )}
      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && tentarFechar()}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto">
          {editando === "nova" && (
            <FormularioDaFilial
              taxaInicial={0}
              aoFechar={fechar}
              aoCancelar={tentarFechar}
              aoMudarSujo={marcarSujo}
            />
          )}
          {editando && editando !== "nova" && (
            <EditarFilial
              key={editando.id}
              filial={editando}
              aoFechar={fechar}
              aoCancelar={tentarFechar}
              aoMudarSujo={marcarSujo}
            />
          )}
        </DialogContent>
      </Dialog>
      {confirmacao}
    </div>
  )
}
