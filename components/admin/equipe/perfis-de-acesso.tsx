"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { EyeIcon, LockIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { useId, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Dica } from "@/components/dica"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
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
import { restaurarRole, reverterRole } from "@/lib/acesso/desfazer"
import { useEquipe } from "@/lib/acesso/equipe"
import { quantasTelasEnxerga } from "@/lib/acesso/matriz"
import { montarRole } from "@/lib/acesso/montar"
import { normalizarPermissoes, permissoesCompletas } from "@/lib/acesso/permissoes"
import type { Permissoes, Role } from "@/lib/acesso/tipos"
import type { EstadoDeAcesso } from "@/lib/acesso/trava"
import { useUsuarioDoAdmin } from "@/lib/admin/acesso"
import { esquemaRole, type FormularioRole } from "@/lib/admin/regras/esquema-role"
import { useSegmentoAtual } from "@/lib/admin/segmento-atual"
import { BotaoAcao } from "../acao-protegida"
import { avisarComDesfazer } from "../avisar-com-desfazer"
import { BotaoCarregando } from "../movimento/botao-carregando"
import {
  type ProtecaoDoFormulario,
  useAvisarSujo,
  useFecharComConfirmacao,
} from "../protecao-de-saida"
import { MatrizDePermissoes } from "./matriz-de-permissoes"

const plural = (quantidade: number) => `${quantidade} ${quantidade === 1 ? "pessoa" : "pessoas"}`

const telas = (quantidade: number) => `${quantidade} ${quantidade === 1 ? "tela" : "telas"}`

function desfazerNaEquipe(
  transformar: (estado: EstadoDeAcesso) => EstadoDeAcesso,
  usuarioId: string,
) {
  const { roles, funcionarios, restaurar } = useEquipe.getState()
  const erro = restaurar(transformar({ roles, funcionarios }), usuarioId)
  if (erro) toast.error(erro)
}

function FormularioDoPerfil({
  role,
  outros,
  aoFechar,
  aoCancelar,
  aoMudarSujo,
}: {
  role?: Role
  outros: Role[]
  aoFechar: () => void
} & ProtecaoDoFormulario) {
  const roles = useEquipe((estado) => estado.roles)
  const salvar = useEquipe((estado) => estado.salvarRole)
  const usuario = useUsuarioDoAdmin()
  const idNome = useId()
  const idDescricao = useId()
  const idCopiar = useId()
  const somenteLeitura = role?.protegido ?? false
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormularioRole, unknown, ReturnType<typeof esquemaRole.parse>>({
    resolver: zodResolver(esquemaRole),
    defaultValues: {
      nome: role?.nome ?? "",
      descricao: role?.descricao ?? "",
      permissoes: role?.permissoes ?? {},
    },
  })
  useAvisarSujo(isDirty, aoMudarSujo)
  const permissoes = watch("permissoes") as Permissoes
  const definirPermissoes = (novas: Permissoes) =>
    setValue("permissoes", novas, { shouldValidate: Boolean(errors.permissoes) })

  return (
    <form
      noValidate
      onSubmit={handleSubmit((dados) => {
        const montado = montarRole(dados, roles, role)
        const erro = salvar(montado, usuario?.id ?? "")
        if (erro) {
          toast.error(erro)
          return
        }
        avisarComDesfazer(role ? "Perfil atualizado." : "Perfil criado.", () =>
          desfazerNaEquipe((estado) => reverterRole(estado, montado.id, role), usuario?.id ?? ""),
        )
        aoFechar()
      })}
    >
      <DialogHeader>
        <DialogTitle>
          {somenteLeitura ? `Perfil ${role?.nome}` : role ? "Editar perfil" : "Novo perfil"}
        </DialogTitle>
        <DialogDescription>
          {somenteLeitura
            ? "O Dono tem todas as permissões e não pode ser alterado."
            : "Marque o que quem tem este perfil pode fazer em cada tela. As permissões de vários perfis se somam."}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="my-4 max-h-[60vh] gap-4 overflow-y-auto px-1">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.nome)}>
            <FieldLabel htmlFor={idNome}>Nome do perfil</FieldLabel>
            <Input
              id={idNome}
              autoComplete="off"
              disabled={somenteLeitura}
              aria-invalid={Boolean(errors.nome)}
              {...register("nome")}
            />
            <FieldError errors={[errors.nome]} />
          </Field>
          <Field data-invalid={Boolean(errors.descricao)}>
            <FieldLabel htmlFor={idDescricao}>Descrição</FieldLabel>
            <Input
              id={idDescricao}
              autoComplete="off"
              disabled={somenteLeitura}
              aria-invalid={Boolean(errors.descricao)}
              {...register("descricao")}
            />
            <FieldError errors={[errors.descricao]} />
          </Field>
        </div>
        {!somenteLeitura && (
          <div className="flex flex-wrap items-end gap-2">
            <Field className="w-56">
              <FieldLabel id={idCopiar}>Copiar de outro perfil</FieldLabel>
              <Select
                value=""
                onValueChange={(id) => {
                  const origem = outros.find((candidato) => candidato.id === id)
                  if (origem) definirPermissoes(normalizarPermissoes(origem.permissoes))
                }}
              >
                <SelectTrigger aria-labelledby={idCopiar} className="w-full">
                  <SelectValue placeholder="Escolha um perfil" />
                </SelectTrigger>
                <SelectContent>
                  {outros.map((outro) => (
                    <SelectItem key={outro.id} value={outro.id}>
                      {outro.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => definirPermissoes(permissoesCompletas())}
            >
              Marcar tudo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => definirPermissoes({})}
            >
              Limpar
            </Button>
          </div>
        )}
        <div className="grid gap-2">
          <MatrizDePermissoes
            valor={permissoes}
            aoMudar={definirPermissoes}
            somenteLeitura={somenteLeitura}
          />
          <FieldError errors={[errors.permissoes]} />
        </div>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={aoCancelar}>
          {somenteLeitura ? "Fechar" : "Cancelar"}
        </Button>
        {!somenteLeitura && (
          <BotaoCarregando
            type="submit"
            carregando={isSubmitting}
            rotuloCarregando="Salvando o perfil"
          >
            Salvar perfil
          </BotaoCarregando>
        )}
      </DialogFooter>
    </form>
  )
}

export function AbaPerfis({
  editando,
  aoEditar,
}: {
  editando: Role | "novo" | null
  aoEditar: (alvo: Role | "novo" | null) => void
}) {
  const lojaId = useSegmentoAtual((estado) => estado.segmento)
  const roles = useEquipe((estado) => estado.roles)
  const funcionarios = useEquipe((estado) => estado.funcionarios)
  const apagar = useEquipe((estado) => estado.apagarRole)
  const usuario = useUsuarioDoAdmin()
  const [excluindo, setExcluindo] = useState<Role | null>(null)
  const fechar = () => aoEditar(null)
  const { tentarFechar, marcarSujo, confirmacao } = useFecharComConfirmacao(fechar)
  const daLoja = funcionarios.filter((funcionario) => funcionario.lojaId === lojaId)

  const excluir = (alvo: Role) => {
    const indice = roles.findIndex((role) => role.id === alvo.id)
    const quemTinha = funcionarios
      .filter((funcionario) => funcionario.rolesIds.includes(alvo.id))
      .map((funcionario) => funcionario.id)
    const erro = apagar(alvo.id, usuario?.id ?? "")
    if (erro) {
      toast.error(erro)
      return
    }
    avisarComDesfazer("Perfil excluído.", () =>
      desfazerNaEquipe(
        (estado) => restaurarRole(estado, alvo, indice, quemTinha),
        usuario?.id ?? "",
      ),
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Table aria-label="Perfis de acesso">
        <TableHeader>
          <TableRow>
            <TableHead>Perfil</TableHead>
            <TableHead className="hidden sm:table-cell">Libera</TableHead>
            <TableHead>Pessoas</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {roles.map((role) => (
            <TableRow key={role.id}>
              <TableCell className="max-w-64">
                <div className="grid leading-tight">
                  <span className="flex flex-wrap items-center gap-x-2 font-medium">
                    {role.nome}
                    {role.protegido && (
                      <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                        <LockIcon aria-hidden="true" className="size-3" />
                        Protegido
                      </span>
                    )}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{role.descricao}</span>
                </div>
              </TableCell>
              <TableCell className="hidden tabular-nums sm:table-cell">
                {telas(quantasTelasEnxerga(role.permissoes))}
              </TableCell>
              <TableCell className="tabular-nums">
                {plural(
                  daLoja.filter((funcionario) => funcionario.rolesIds.includes(role.id)).length,
                )}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  {role.protegido ? (
                    <Dica texto={`Ver perfil ${role.nome}`}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Ver perfil ${role.nome}`}
                        onClick={() => aoEditar(role)}
                      >
                        <EyeIcon />
                      </Button>
                    </Dica>
                  ) : (
                    <BotaoAcao
                      acao="editar"
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar perfil ${role.nome}`}
                      onClick={() => aoEditar(role)}
                    >
                      <PencilIcon />
                    </BotaoAcao>
                  )}
                  <BotaoAcao
                    acao="excluir"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Excluir perfil ${role.nome}`}
                    disabled={role.protegido}
                    onClick={() => setExcluindo(role)}
                  >
                    <Trash2Icon />
                  </BotaoAcao>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && tentarFechar()}>
        <DialogContent className="sm:max-w-3xl">
          {editando !== null && (
            <FormularioDoPerfil
              key={editando === "novo" ? "novo" : editando.id}
              role={editando === "novo" ? undefined : editando}
              outros={roles.filter((candidato) => candidato !== editando)}
              aoFechar={fechar}
              aoCancelar={tentarFechar}
              aoMudarSujo={marcarSujo}
            />
          )}
        </DialogContent>
      </Dialog>
      {confirmacao}
      <AlertDialog
        open={excluindo !== null}
        onOpenChange={(aberto) => !aberto && setExcluindo(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o perfil {excluindo?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              Quem usa este perfil perde as permissões que ele dava.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => excluindo && excluir(excluindo)}
            >
              Excluir perfil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
