# Guia: elevar o nível do frontend (loja + painel)

Ferramentas: **Impeccable** (visual e estrutura), **Emil Kowalski** (movimento, gestos, detalhes de interação), **taste** (ver aviso abaixo).

## Papel de cada skill (sem conflito)

- **Impeccable**: dono do `DESIGN.md`, da estrutura e das correções por tela. É a skill principal em todo o projeto.
- **design-taste-frontend (taste-skill do Leonxlnx)**: feita para sites de empresa e landing pages (uma seção por tela, hero com entrada, fotos reais, texto simples). Use só onde há página de apresentação: vitrine `/` (cabeçalho da loja, banners, rodapé) e, no futuro, a página comercial da plataforma. **Não use no painel admin nem no fluxo sacola/checkout/acompanhamento**: as regras dela de seções de uma tela e efeitos conflitam com o modo Operate e com o pedido em uma mão.
- **Emil Kowalski**: movimento, gestos e detalhes de interação, depois do visual pronto.
- A `ecc:taste` é de vídeo e não entra. A `learn-taste` do Emil é opcional na Fase 0.
- A taste-skill tem um gate no Stop que abre um navegador real e pode levar vários minutos; ela só roda quando a skill está ativa na sessão.

## Regras que valem em toda fase

- Uma tela por vez, um commit por tela. Commit só quando você mandar.
- Sempre pedir para preservar o sistema existente: `PRODUCT.md`, `DESIGN.md` e `.impeccable/design.json` já definem a identidade. É refinamento, não redesenho.
- Sem comentários no código, sem `any`, sem números mágicos, pnpm sempre.
- TDD é obrigatório no projeto (`CLAUDE.md`): teste falhando antes de qualquer código de produção, inclusive em componente de UI. Mudança de estilo exige screenshot (`toHaveScreenshot`) da tela afetada criado antes de mexer; só atualize depois de revisar a diferença. Ao final de cada tela rode `pnpm check` e `pnpm test:e2e:rapido`, e `pnpm test:e2e` antes de entregar a fase.
- As skills Impeccable e Emil editam código direto. Peça sempre: "siga o TDD do CLAUDE.md, com o screenshot de antes". Sem isso elas pulam o ciclo.
- Antes de usar qualquer API do Next, leia o guia em `node_modules/next/dist/docs/` (esta versão tem mudanças que quebram o que se conhece).
- A loja é Persuade/Operate no celular (uma mão, pressa). O painel é Operate: leitura em segundos, mas com movimento e feedback em tudo (toast, Desfazer, transições curtas), sem atrasar ação frequente (PDV, fila e cozinha usam movimento curto).
- O seletor de segmento muda as telas: valide pelo menos pizzaria, farmácia e açougue em cada tela relevante.

## Fase 0: preparação (uma vez)

1. `pnpm dev` rodando em http://localhost:3010.
2. `/impeccable document`: confirma que o `DESIGN.md` bate com o código atual.
3. `/impeccable extract`: junta tokens e componentes repetidos no sistema (`components/ui`, `lib/tema.ts`).
4. `/learn-taste` (Emil): opcional, ensina as preferências dele ao agente.
5. `pnpm check` verde antes de começar. Isso é a linha de base.

## Fase 1: loja (cliente no celular)

Ordem, seguindo o fluxo do cliente. Para cada tela, rode o ciclo da seção "Ciclo por tela".

| #   | Tela               | Rota         | Componentes principais                          |
| --- | ------------------ | ------------ | ----------------------------------------------- |
| 1   | Cardápio e vitrine | `/`          | `components/cardapio/*`, `components/produto/*` |
| 2   | Sacola             | sheet global | `components/sacola/*`                           |
| 3   | Checkout           | `/finalizar` | `components/finalizar/*`                        |
| 4   | Acompanhamento     | `/pedido`    | `components/pedido/acompanhamento.tsx`          |
| 5   | Buscar pedidos     | `/pedidos`   | `components/pedido/buscar-pedidos.tsx`          |
| 6   | Conversa WhatsApp  | `/whatsapp`  | `components/whatsapp/*`                         |
| 7   | Segmentos          | todas        | `components/segmentos/*` (pizzaria, farmácia)   |

Foco específico da loja:

- Impeccable: `typeset` e `layout` na vitrine, `colorize` respeitando o tema do lojista (contraste 4,5:1), `clarify` nos textos do checkout, `onboard` nos estados vazios.
- Emil: `gestures` na sacola e no produto (sheet arrastável, fechar com swipe), `animate` + `choreograph` na entrada de categorias e no voo para a sacola, `mobile-native` em toda a loja, `fix-layout-shift` na vitrine com fotos.

## Fase 2: painel admin (lojista e equipe)

| #   | Módulo                                 | Pasta                                   |
| --- | -------------------------------------- | --------------------------------------- |
| 1   | Layout, barra lateral, cabeçalho, menu | `components/admin/*` raiz               |
| 2   | Visão geral                            | `app/admin/page.tsx`                    |
| 3   | Fila                                   | `components/admin/fila`                 |
| 4   | Pedidos                                | `components/admin/pedidos`              |
| 5   | PDV                                    | `components/admin/pdv`                  |
| 6   | Cozinha                                | `components/admin/cozinha`              |
| 7   | Mesas e garçom                         | `components/admin/mesas`, `garcom`      |
| 8   | Cardápio                               | `components/admin/cardapio`             |
| 9   | Estoque e movimento                    | `components/admin/estoque`, `movimento` |
| 10  | Entrega                                | `components/admin/entrega`              |
| 11  | Agendamentos (salão)                   | `components/admin/agendamentos`         |
| 12  | Farmácia                               | `components/admin/farmacia`             |
| 13  | Loja e impressão                       | `components/admin/loja`, `impressao`    |
| 14  | Configurações                          | `app/admin/configuracoes/*`             |

Foco específico do painel:

- Impeccable: modo **Operate**. `distill` e `layout` para escaneabilidade, `harden` para estados de erro e vazios, `adapt` para tablet e balcão, `audit` em cada módulo.
- Emil: movimento e feedback em todo o painel, com duração curta nas telas de alta frequência (fila, PDV, cozinha). Todo controle liga/desliga usa `components/admin/interruptor.tsx`; ações reversíveis avisam com `avisarComDesfazer`; falha de carga usa `components/admin/falha-ao-carregar.tsx`. `break-ui` com nomes longos, zero pedidos e valores grandes.

### Estado do painel

Feitos (crítica, correção com TDD, `pnpm check` e `pnpm test:e2e:rapido` verdes, baselines revisados): casco, visão geral, equipe/filiais/permissões, fila, pedidos, PDV, cozinha, mesas, garçom, cardápio, categorias, estoque, entrega, agendamentos, farmácia, loja, impressão e configurações.

Pendentes, dependem de decisão de regra de negócio em `lib/admin/dados`: desfazer de avançar etapa, cancelar pedido, marcar pronto, liberar mesa, excluir produto ou categoria e lote da agenda (falta operação de voltar ou restaurar).

Sem verificação ao vivo no navegador: animação do interruptor, toast com Desfazer, estado de erro, folha de contexto no celular e transição de tema.

## Ciclo por tela

Rode nesta ordem. Cada passo só começa depois do anterior.

0. Só na vitrine `/`: `/design-taste-frontend` para direção de arte do cabeçalho, banners e rodapé da loja, respeitando as cores do lojista.
1. `/impeccable critique <alvo>`: nota e lista do que está fraco.
2. `/impeccable polish <alvo>`, mais `typeset`, `layout` ou `colorize` conforme a crítica.
3. `/break-ui <alvo>`: dados extremos, corrige o que quebrar.
4. `/find-animation-opportunities <alvo>`: só lista. Escolha o que vale.
5. `/animate` ou `/choreograph` ou `/gestures` no que foi escolhido.
6. `/review-animations <alvo>` e `/fix-layout-shift` para fechar.
7. `/impeccable audit <alvo>`: acessibilidade, performance, responsivo.
8. `pnpm check` e `pnpm test:e2e:rapido`.
9. Commit (quando você mandar).

## Fase 3: passada final no projeto inteiro

1. `/improve-animations` no projeto todo: auditoria de movimento com plano.
2. `/impeccable audit` geral e `/impeccable optimize`.
3. `/impeccable document` de novo para atualizar o `DESIGN.md`.
4. `pnpm check` e `pnpm test:e2e` completo (11 telas, axe incluído).
5. Revisão de contraste e movimento reduzido nos dois temas, claro e escuro.

## Rodar tudo de uma vez?

Dá, mas não recomendo. São 7 telas da loja e 14 módulos do painel. Em uma sequência só o contexto enche, a qualidade cai no meio e uma decisão ruim se espalha por tudo. O melhor equilíbrio: uma sessão por área (loja, painel), uma tela por vez, com o ciclo acima.
