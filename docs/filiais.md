# Filiais

Uma loja pode ter várias filiais. Tudo é mock (sem backend), pensado para o vendedor mostrar o site.

## Modelo

- `Filial` (`lib/filiais/tipos.ts`): `id`, `lojaId` (a loja de demonstração a que pertence), `nome`, `modo`, `segmento`, `ativa`, `ordem`, `endereco`, `telefone`, `produtosOcultos`, `modelo?`.
- `modo: "variacao"`: mesmo cardápio da loja, copiado por filial. Ligar, desligar, preço e estoque são independentes.
- `modo: "proprio"`: negócio próprio, com segmento, cardápio e nome próprios (ex.: Burger House dentro da Casa da Pizza, `modelo: "hamburgueria"`).
- A primeira filial de cada loja (menor `ordem`) é a matriz. Ela guarda a base na chave antiga do segmento (`clickpedido-admin-dados:<segmento>`); as outras guardam em `clickpedido-admin-dados:<filialId>`.
- O registro de filiais fica em `useRegistroDeFiliais` (localStorage `clickpedido-admin-filiais`), semeado por `lib/mock/filiais.ts`. Admin e vitrine leem o mesmo registro.

## Dados por filial

Cada filial tem a própria `BaseLoja` no IndexedDB (`criarServidor` com `chave` e `variacao`): pedidos, mesas, motoboys, bairros, horários, endereço, telefone, estoque e meta. `lib/admin/dados/servidores.ts` abre um servidor por filial (`servidorDa`); `servidorDo(segmento)` aponta para a matriz. A variação (`lib/filiais/variacao.ts`) muda a semente dos pedidos gerados e o volume por posição da filial.

## Admin

- `useFilialAtual` guarda a escolha (`"todas"` ou o id de uma filial). `useEscopoDoAdmin()` resolve o escopo; trocar de loja volta para "Todas" porque a filial escolhida deixa de pertencer à loja.
- Leituras em lista (`usePedidos`, `useProdutos`, `useMesas`...) juntam as filiais em escopo e marcam cada item com `filialId`. Ids se repetem entre filiais: use `chaveDaLinha` para chaves e seleção.
- Mutações de pedido recebem `filialId` nas variáveis; as demais recebem `filialId` como parâmetro do hook. Em "Todas" sem `filialId`, a gravação é recusada (`MENSAGEM_SEM_FILIAL`).
- PDV e Garçom exigem uma filial específica (`components/admin/pagina-modulo.tsx`).
- Dashboard: no consolidado, o Resumo ganha "Por filial", a meta é a soma das metas das filiais e as abas do segmento (Agenda, Farmácia, Pesagem) só aparecem com uma filial escolhida.
- Módulo **Filiais** (`/admin/filiais`): criar, editar, ativar e desativar. Horários e bairros continuam nas telas Loja e Bairros, com a filial selecionada.

## Testes

- O setup do Vitest registra uma filial por loja; testes de filiais usam `useRegistroDeFiliais.getState().usar(FILIAIS_DEMO)`.
- O Playwright abre com uma filial por loja (`storageState` em `playwright.config.ts`); `tests/filiais.spec.ts` usa o registro completo.
