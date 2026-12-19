"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { PencilIcon } from "lucide-react"
import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs"
import { useId } from "react"
import { Controller, useForm } from "react-hook-form"
import { PatternFormat } from "react-number-format"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useEquipe } from "@/lib/acesso/equipe"
import { montarFuncionario } from "@/lib/acesso/montar"
import type { Funcionario, Role } from "@/lib/acesso/tipos"
import { useUsuarioDoAdmin } from "@/lib/admin/acesso"
import type { ValoresDosFiltros } from "@/lib/admin/filtros/estado"
import {
  esquemaFuncionario,
  type FormularioFuncionario,
} from "@/lib/admin/regras/esquema-funcionario"
import {
  camposDosFiltrosDaEquipe,
  filtrarFuncionarios,
  SITUACOES_DO_FUNCIONARIO,
  type SituacaoFuncionario,
  VISOES_PRONTAS_DA_EQUIPE,
} from "@/lib/admin/regras/filtro-equipe"
import { formatarTelefone } from "@/lib/admin/regras/mensagens"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { useRegistroDeFiliais } from "@/lib/filiais/registro"
import { filiaisDaLoja } from "@/lib/filiais/segmentos"
import type { Filial } from "@/lib/filiais/tipos"
import { plural } from "@/lib/formato"
import { BotaoAcao, ComMotivoDeBloqueio, useBloqueio } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { BuscaDaLista } from "../filtros/busca-da-lista"
import { ChipsDosFiltros } from "../filtros/chips-dos-filtros"
import { FiltrosDaLista } from "../filtros/filtros-da-lista"
import { VazioDoFiltro } from "../filtros/vazio-do-filtro"
import { Interruptor } from "../interruptor"
import { BotaoCarregando } from "../movimento/botao-carregando"
import {
  type ProtecaoDoFormulario,
  useAvisarSujo,
  useFecharComConfirmacao,
} from "../protecao-de-saida"
import { Traco } from "../traco"
import { useRecusaInline } from "../use-recusa-inline"

const ROTULO_DE_TODAS = "Todas as filiais"
const ROTULOS_DE_SITUACAO = { ligado: "Ativo", desligado: "Inativo" }
const FORMATO_DO_TELEFONE_FIXO = "(##) ####-#####"
const FORMATO_DO_CELULAR = "(##) #####-####"
const DIGITOS_DO_TELEFONE_FIXO = 10

const alternarNaLista = (lista: string[], id: string) =>
  lista.includes(id) ? lista.filter((item) => item !== id) : [...lista, id]

function FormularioDoFuncionario({
  funcionario,
  roles,
  filiais,
  aoFechar,
  aoCancelar,
  aoMudarSujo,
}: {
  funcionario?: Funcionario
  roles: Role[]
  filiais: Filial[]
  aoFechar: () => void
} & ProtecaoDoFormulario) {
  const lojaId = useSegmentoAtual((estado) => estado.segmento)
  const funcionarios = useEquipe((estado) => estado.funcionarios)
  const salvar = useEquipe((estado) => estado.salvarFuncionario)
  const usuario = useUsuarioDoAdmin()
  const idNome = useId()
  const idTelefone = useId()
  const idEmail = useId()
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormularioFuncionario, unknown, ReturnType<typeof esquemaFuncionario.parse>>({
    resolver: zodResolver(esquemaFuncionario),
    defaultValues: {
      nome: funcionario?.nome ?? "",
      telefone: funcionario?.telefone.replace(/\D/g, "") ?? "",
      email: funcionario?.email ?? "",
      rolesIds: funcionario?.rolesIds ?? [],
      todasAsFiliais: funcionario?.todasAsFiliais ?? false,
      filiaisIds: funcionario?.filiaisIds ?? [],
      ativo: funcionario?.ativo ?? true,
    },
  })
  useAvisarSujo(isDirty, aoMudarSujo)
  const todasAsFiliais = watch("todasAsFiliais")

  return (
    <form
      noValidate
      onSubmit={handleSubmit((dados) => {
        const montado = montarFuncionario(lojaId, dados, funcionarios, funcionario)
        const erro = salvar(montado, usuario?.id ?? "")
        if (erro) {
          toast.error(erro)
          return
        }
        toast.success(funcionario ? "Funcionário atualizado." : "Funcionário criado.")
        aoFechar()
      })}
    >
      <DialogHeader>
        <DialogTitle>{funcionario ? "Editar funcionário" : "Novo funcionário"}</DialogTitle>
        <DialogDescription>
          O que a pessoa vê vem dos perfis de acesso. As filiais dela são escolhidas à parte.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="my-4 max-h-[60vh] gap-4 overflow-y-auto px-1">
        <Field data-invalid={Boolean(errors.nome)}>
          <FieldLabel htmlFor={idNome}>Nome</FieldLabel>
          <Input
            id={idNome}
            autoComplete="off"
            aria-invalid={Boolean(errors.nome)}
            {...register("nome")}
          />
          <FieldError errors={[errors.nome]} />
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
          <Field data-invalid={Boolean(errors.email)}>
            <FieldLabel htmlFor={idEmail}>E-mail</FieldLabel>
            <Input
              id={idEmail}
              type="email"
              autoComplete="off"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            <FieldError errors={[errors.email]} />
          </Field>
        </div>
        <Controller
          control={control}
          name="rolesIds"
          render={({ field }) => (
            <Field data-invalid={Boolean(errors.rolesIds)}>
              <FieldLabel>Perfis de acesso</FieldLabel>
              <div className="grid gap-2 sm:grid-cols-2">
                {roles.map((role) => (
                  <Field key={role.id} orientation="horizontal">
                    <Checkbox
                      id={`role-${role.id}`}
                      checked={field.value.includes(role.id)}
                      onCheckedChange={() => field.onChange(alternarNaLista(field.value, role.id))}
                    />
                    <FieldLabel htmlFor={`role-${role.id}`} className="font-normal">
                      {role.nome}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
              <FieldError errors={[errors.rolesIds]} />
            </Field>
          )}
        />
        <Field data-invalid={Boolean(errors.filiaisIds)}>
          <FieldLabel>Filiais</FieldLabel>
          <Controller
            control={control}
            name="todasAsFiliais"
            render={({ field }) => (
              <Field orientation="horizontal">
                <Checkbox
                  id="todas-as-filiais"
                  checked={field.value}
                  onCheckedChange={(marcado) => field.onChange(marcado === true)}
                />
                <FieldLabel htmlFor="todas-as-filiais" className="font-normal">
                  Todas as filiais, inclusive as futuras
                </FieldLabel>
              </Field>
            )}
          />
          <Controller
            control={control}
            name="filiaisIds"
            render={({ field }) => (
              <div className="grid gap-2 sm:grid-cols-2">
                {filiais.map((filial) => (
                  <Field key={filial.id} orientation="horizontal">
                    <Checkbox
                      id={`filial-${filial.id}`}
                      disabled={todasAsFiliais}
                      checked={field.value.includes(filial.id)}
                      onCheckedChange={() =>
                        field.onChange(alternarNaLista(field.value, filial.id))
                      }
                    />
                    <FieldLabel htmlFor={`filial-${filial.id}`} className="font-normal">
                      {filial.nome}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            )}
          />
          <FieldError errors={[errors.filiaisIds]} />
        </Field>
        <Controller
          control={control}
          name="ativo"
          render={({ field }) => (
            <Field>
              <FieldLabel>Situação</FieldLabel>
              <Interruptor
                aria-label="Funcionário ativo"
                marcado={field.value}
                rotulos={ROTULOS_DE_SITUACAO}
                aoMudar={(proximo) => {
                  field.onChange(proximo)
                  return null
                }}
              />
            </Field>
          )}
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={aoCancelar}>
          Cancelar
        </Button>
        <BotaoCarregando
          type="submit"
          carregando={isSubmitting}
          rotuloCarregando="Salvando o funcionário"
        >
          Salvar funcionário
        </BotaoCarregando>
      </DialogFooter>
    </form>
  )
}

function LinhaDoFuncionario({
  funcionario,
  roles,
  filiais,
  aoEditar,
}: {
  funcionario: Funcionario
  roles: Role[]
  filiais: Filial[]
  aoEditar: () => void
}) {
  const alternar = useEquipe((estado) => estado.alternarFuncionario)
  const usuario = useUsuarioDoAdmin()
  const { bloqueado, motivo } = useBloqueio("editar")
  const recusa = useRecusaInline()
  const usuarioId = usuario?.id ?? ""
  const nomesDasFiliais = funcionario.todasAsFiliais
    ? ROTULO_DE_TODAS
    : filiais
        .filter((filial) => funcionario.filiaisIds.includes(filial.id))
        .map((filial) => filial.nome)
        .join(", ")
  const nomesDosPerfis = roles
    .filter((role) => funcionario.rolesIds.includes(role.id))
    .map((role) => role.nome)
    .join(", ")

  const mudarSituacao = (ativar: boolean) => {
    const erro = alternar(funcionario.id, usuarioId)
    if (erro) return erro
    recusa.limpar()
    avisarComDesfazer(`${funcionario.nome} ${ativar ? "reativado" : "desativado"}.`, () => {
      const erroAoDesfazer = alternar(funcionario.id, usuarioId)
      if (erroAoDesfazer) toast.error(erroAoDesfazer)
    })
    return null
  }

  return (
    <TableRow>
      <TableCell className="max-w-56">
        <div className="flex items-start gap-2">
          <Traco tom={funcionario.ativo ? "pronto" : "fim"} className="mt-0.5" />
          <div className="grid min-w-0 leading-tight">
            <span className="truncate font-medium">{funcionario.nome}</span>
            <span className="truncate text-xs text-muted-foreground">{funcionario.email}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatarTelefone(funcionario.telefone)}
            </span>
            <p
              aria-live="polite"
              className="text-xs whitespace-normal text-destructive empty:hidden"
            >
              {recusa.mensagem}
            </p>
          </div>
        </div>
      </TableCell>
      <TableCell>{nomesDosPerfis}</TableCell>
      <TableCell className="hidden md:table-cell">{nomesDasFiliais || "Nenhuma"}</TableCell>
      <TableCell>
        <ComMotivoDeBloqueio motivo={motivo}>
          <Interruptor
            aria-label={`${funcionario.nome} ativo`}
            marcado={funcionario.ativo}
            disabled={bloqueado}
            rotulos={ROTULOS_DE_SITUACAO}
            aoMudar={mudarSituacao}
            aoRecusar={recusa.mostrar}
          />
        </ComMotivoDeBloqueio>
      </TableCell>
      <TableCell>
        <div className="flex justify-end">
          <BotaoAcao
            acao="editar"
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Editar ${funcionario.nome}`}
            onClick={aoEditar}
          >
            <PencilIcon />
          </BotaoAcao>
        </div>
      </TableCell>
    </TableRow>
  )
}

const PARAMETROS = {
  busca: parseAsString.withDefault(""),
  situacao: parseAsArrayOf(parseAsStringLiteral(SITUACOES_DO_FUNCIONARIO)).withDefault([]),
  perfil: parseAsArrayOf(parseAsString).withDefault([]),
  filial: parseAsArrayOf(parseAsString).withDefault([]),
}

export function AbaFuncionarios({
  editando,
  aoEditar,
}: {
  editando: Funcionario | "novo" | null
  aoEditar: (alvo: Funcionario | "novo" | null) => void
}) {
  const lojaId = useSegmentoAtual((estado) => estado.segmento)
  const funcionarios = useEquipe((estado) => estado.funcionarios)
  const roles = useEquipe((estado) => estado.roles)
  const cadastradas = useRegistroDeFiliais((estado) => estado.filiais)
  const fechar = () => aoEditar(null)
  const { tentarFechar, marcarSujo, confirmacao } = useFecharComConfirmacao(fechar)
  const daLoja = funcionarios.filter((funcionario) => funcionario.lojaId === lojaId)
  const filiais = filiaisDaLoja(cadastradas, lojaId)
  const [filtros, setFiltros] = useQueryStates(PARAMETROS)
  const filtrosDaLista = {
    busca: filtros.busca,
    situacoes: filtros.situacao,
    perfis: filtros.perfil,
    filiais: filtros.filial,
  }
  const visiveis = filtrarFuncionarios(daLoja, filtrosDaLista)
  const campos = camposDosFiltrosDaEquipe(daLoja, roles, filiais, filtrosDaLista)
  const valores: ValoresDosFiltros = {
    situacao: filtros.situacao,
    perfil: filtros.perfil,
    filial: filtros.filial,
  }
  const mudarFiltros = (novos: ValoresDosFiltros) =>
    setFiltros({
      situacao: novos.situacao?.length ? (novos.situacao as SituacaoFuncionario[]) : null,
      perfil: novos.perfil?.length ? [...novos.perfil] : null,
      filial: novos.filial?.length ? [...novos.filial] : null,
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <BuscaDaLista
            rotulo="Buscar funcionário"
            placeholder="Nome, e-mail ou telefone"
            valor={filtros.busca}
            aoMudar={(busca) => setFiltros({ busca: busca || null })}
            className="flex-1 sm:w-72 sm:flex-none"
          />
          <FiltrosDaLista
            tela="equipe"
            campos={campos}
            valores={valores}
            aoMudar={mudarFiltros}
            resultados={visiveis.length}
            rotuloResultados={(quantos) => plural(quantos, "funcionário", "funcionários")}
            visoesProntas={VISOES_PRONTAS_DA_EQUIPE}
          />
        </div>
        <ChipsDosFiltros campos={campos} valores={valores} aoMudar={mudarFiltros} />
      </div>
      <Table aria-label="Funcionários">
        <TableHeader>
          <TableRow>
            <TableHead>Funcionário</TableHead>
            <TableHead>Perfis de acesso</TableHead>
            <TableHead className="hidden md:table-cell">Filiais</TableHead>
            <TableHead>Situação</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visiveis.map((funcionario) => (
            <LinhaDoFuncionario
              key={funcionario.id}
              funcionario={funcionario}
              roles={roles}
              filiais={filiais}
              aoEditar={() => aoEditar(funcionario)}
            />
          ))}
        </TableBody>
      </Table>
      {visiveis.length === 0 && (
        <VazioDoFiltro
          titulo="Nenhum funcionário com esses filtros"
          descricao="A busca olha o nome, o e-mail e o telefone. Mude a busca ou os filtros."
          aoLimpar={() => setFiltros(null)}
        />
      )}
      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && tentarFechar()}>
        <DialogContent>
          {editando !== null && (
            <FormularioDoFuncionario
              key={editando === "novo" ? "novo" : editando.id}
              funcionario={editando === "novo" ? undefined : editando}
              roles={roles}
              filiais={filiais}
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
