# Equipe, roles e permissões

Tudo é mock, sem backend: a regra só vale no cliente e está concentrada em funções puras para o backend reaproveitar depois.

## Modelo (`lib/acesso/`)

- `Acao`: `ver | criar | editar | excluir`. Criar, editar e excluir ligam o "ver" sozinhos.
- `Role`: `id`, `nome`, `descricao`, `protegido`, `permissoes` (por tela, lista de ações). Roles são globais.
- `Funcionario`: `lojaId`, `nome`, `telefone`, `email`, `rolesIds`, `filiaisIds`, `todasAsFiliais`, `ativo`. As filiais ficam no funcionário, à parte dos roles.
- O funcionário pode ter vários roles e as permissões se somam (união, sem "negar" e sem permissão avulsa). Para liberar algo pontual, cria-se um role pequeno.
- `catalogo.ts` lista as telas de acesso: módulos do menu (`MODULOS_PAINEL`), seções de Configurações (`config:<id>`) e abas do dashboard (`aba:<id>`), cada uma com as ações que valem. Um teste falha se uma tela, seção ou aba nova ficar fora do catálogo.
- `permissoes.ts` (`normalizarPermissoes`, `somarRoles`, `permissoesDoFuncionario`, `pode`), `vinculo.ts` (`filiaisPermitidas`), `trava.ts` (`validarMudanca`) e `matriz.ts` (`alternarAcao`, `marcarGrupo`).
- Travas: o role Dono não é alterado nem apagado, toda loja mantém ao menos um funcionário ativo com acesso à Equipe e ninguém tira o próprio acesso à Equipe.

## Estado e "Ver como"

- `useEquipe` (`lib/acesso/equipe.ts`, `clickpedido-admin-equipe`): roles e funcionários; sementes em `lib/mock/equipe.ts` (6 roles e 6 funcionários por loja).
- `useUsuarioAtual` (`lib/admin/usuario-atual.ts`, `clickpedido-admin-usuario`): o "Ver como". Sem escolha, vale o Dono da loja, então nada muda para quem não usa o recurso.
- `useAcesso`, `useAcao(acao, tela?)`, `ProvedorDeTela`, `useSecoesPermitidas` e `useEditaAlgumaConfig` em `lib/admin/acesso.tsx`.
- O escopo de filiais (`useEscopoDoAdmin`) já respeita o vínculo do funcionário: o dropdown só lista as filiais dele e "Todas" só aparece com 2 ou mais.

## Onde o bloqueio acontece (só na interface)

- Menu e barra lateral escondem a tela sem "ver"; `PaginaModulo` e `PaginaSecao` mostram "Sem acesso" com atalho para a primeira tela liberada; as abas do dashboard seguem as permissões das abas.
- `PaginaModulo` e `PaginaSecao` provêm a tela por contexto. Componentes embutidos usam a tela hospedeira (detalhes do pedido na Fila vale "fila", comanda no Garçom vale "garcom"). Fora de um provedor nunca bloqueia.
- Botões sem permissão ficam desabilitados com cadeado e tooltip ("Sem permissão para editar"): `BotaoAcao` e a prop `acao` de `BotaoCarregando` (`components/admin/acao-protegida.tsx`); controles que não são botão usam `useBloqueio`.
- Não são bloqueados: chamadas automáticas (simular pedido, marcar impresso), links, imprimir, CSV, busca e filtros.
- "Cancelar pedido" usa "excluir" nas telas que têm essa ação (Pedidos, Agendamentos) e "editar" onde não têm (Fila, Cozinha); a regra está em `components/admin/pedidos/acao-de-cancelar.ts`.

## Telas

`/admin/equipe` (módulo Equipe e acessos, grupo Loja), com as abas Funcionários e Roles. A aba Roles traz a matriz de permissões (marcar tudo, limpar, copiar de outro role); o Dono abre só para leitura.

## Testes

Helpers em `lib/acesso/usuario-de-teste.ts` (`verComoPerfil`, `somenteVer`, `semAcoes`). O Playwright usa `tests/equipe.spec.ts` com o registro completo de filiais.
