# Revisão crítica do painel admin

Levantada em 13/12/2026 por leitura de código, tela por tela. Nada foi alterado no projeto. Os achados não foram conferidos no navegador, e os marcados com **(verificar)** precisam de um teste antes de virarem tarefa.

Legenda: **P0** crítico · **P1** alto valor · **P2** desejável. Esforço **S** (horas), **M** (1 a 2 dias), **L** (semana ou mais). Origem **front** (só interface e mock) ou **back** (precisa de backend).

## 1. Decisões já tomadas

- Todos os filtros diretos das telas de gestão viram um botão **Filtros** que abre uma sheet lateral. No celular, bottom sheet.
- Fica visível só a busca por texto, ao lado do botão Filtros com contador de ativos.
- Os filtros ativos aparecem como chips removíveis abaixo da barra.
- A aplicação é ao vivo, com "Ver N resultados" e "Limpar tudo" no rodapé da sheet. Não há botão "Aplicar".
- Cada tela tem visões prontas e o usuário pode salvar a combinação atual (localStorage no mock).
- O estado mora na URL (nuqs).
- Um componente único e declarativo, com seções de múltipla escolha, escolha única, período e faixa.
- Telas operacionais (Fila, Cozinha, PDV, Garçom, Mesas) mantêm controles rápidos diretos.
- Pedidos e Agendamentos mantêm o período ao lado da busca, e a sheet recebe o resto.

## 2. Fundação: o que precisa existir antes das telas

| Componente                                          | Por que                                                    | Evidência                                                                                                                                                                            |
| --------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `FiltrosDaLista` (botão, sheet, chips, visões, URL) | Decisão central                                            | Hoje há 15 telas com ToggleGroup próprio, e os filtros de 8 telas vivem em `useState`                                                                                                |
| `BuscaDaLista`                                      | Busca com debounce, tecla `/`, limpar                      | 5 implementações próprias: pedidos, cardápio, agenda, bairros, catálogo do PDV                                                                                                       |
| `PaginaDoPainel`                                    | Invólucro único de espaçamento                             | `flex flex-1 flex-col gap-5 p-4 md:p-6 lg:px-8` copiado em 17 arquivos, e Controlados usa `gap-6`                                                                                    |
| `TabelaSelecionavel`                                | Linha animada, marcador e "selecionar todos" indeterminado | Repetido em Validade e Estoque                                                                                                                                                       |
| `useSelecaoEmLote`                                  | Seleção, `emLote` e `alternarSelecao` duplicados           | `ListaPedidos` e `ListaAgenda`                                                                                                                                                       |
| `EstadoVazio` (`sem-dados` e `sem-resultado`)       | Hoje 19 `Empty` feitos à mão                               | Validade e Controlados não têm nenhum                                                                                                                                                |
| `BotaoExportar` e utilitário CSV                    | O CSV só existe na Visão geral                             | `lib/admin/regras/dashboard/csv.ts`                                                                                                                                                  |
| Contagens por faceta                                | A sheet precisa do "Ver N resultados" certo                | Em Pedidos, `opcoesDe(pedidos…)` conta o período inteiro e ignora os outros filtros (`lista-pedidos.tsx:361`). Com Canal = Entrega, o Status ainda mostra números de todos os canais |

Pré-requisitos de regra pura (TDD):

- Cardápio: `filtrarProdutos` aceita uma categoria e uma situação. Precisa virar multi, com `FiltrosCardapio` novo.
- Estoque: a filtragem está solta em `pagina-estoque.tsx:280-302`. Extrair para `lib/admin/regras` antes de montar a sheet. Reaproveitar `normalizar` de `filtro-pedidos` no lugar do duplicado em `pagina-estoque.tsx:140`.

## 3. Matriz de filtros e visões prontas

| Tela                 | Direto na tela                                 | Vai para a sheet                                                                                                                                           | Visões prontas                                                                                                                                                              |
| -------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pedidos              | Busca, período                                 | Status, canal, pagamento, origem, cliente, motivo, bairro, motoboy. Novos: pago ou pendente, faixa de valor, filial, impresso, pesagem pendente, atrasados | Em andamento, Aguardando pagamento, Entregas sem motoboy, Prontos para sair, Atrasados, Pix pendente, Pesagem pendente, Não impressos, Cancelados com motivo, Mesas abertas |
| Cardápio             | Busca                                          | Categoria (multi), situação (multi), filial. Novos: faixa de preço, tem foto, tem opções, margem baixa, com estoque, ordenação                             | Esgotados, Ocultos, Sem foto, Sem descrição, Em oferta, Destaques, Sem custo, Margem baixa                                                                                  |
| Estoque              | Busca                                          | Categoria, situação, faixa de saldo, controle (sim ou não), filial                                                                                         | Estoque baixo, Zerados e negativos, Sem controle, Precisa de contagem, Maior valor parado                                                                                   |
| Agendamentos (Lista) | Busca, dia                                     | Status (multi), período, serviço, pagamento, origem                                                                                                        | Hoje, Amanhã, Esta semana, Aguardando confirmação, Em atendimento, A pagar no salão, Cancelados da semana                                                                   |
| Bairros              | Busca                                          | Cidade, situação, faixa de taxa                                                                                                                            | Sem taxa, Inativos                                                                                                                                                          |
| Motoboys             | Busca (nome, telefone)                         | Situação, filial, status (livre ou em rota)                                                                                                                | Livres agora                                                                                                                                                                |
| Equipe, Funcionários | Busca                                          | Perfil, filial, situação                                                                                                                                   | Inativos                                                                                                                                                                    |
| Receitas             | Busca, abas de situação                        | Tipo de receita, canal, com pendência, período                                                                                                             | Mais antigas primeiro, Com pendência                                                                                                                                        |
| Controlados (livro)  | Busca (medicamento, documento)                 | Lista (A1, B1, C1), tipo de movimento, período, paciente, prescritor                                                                                       | Mês atual                                                                                                                                                                   |
| Validade             | Busca (produto, lote)                          | Tarja, refrigerado, destino tratado, faixa de dias, estoque baixo                                                                                          | Vencidos, Vencem em 30 dias, Vencem em 90 dias, Estoque baixo                                                                                                               |
| Filiais, Categorias  | Só busca, e só se passar de cerca de 15 linhas | Nada                                                                                                                                                       | Nenhuma                                                                                                                                                                     |

Observações:

- Na Agenda, os filtros da Lista não valem na aba Dia. A sheet precisa dizer isso, ou aplicar nas duas.
- As contagens atuais de Validade e Receitas ("Vencidos 3", "Aguardando 8") viram visões prontas e também chips fixos fora da sheet.
- As abas de situação de Receitas ficam diretas: são navegação de fluxo, não filtro.

## 4. Revisão por tela

### Visão geral

- **P0 front, S:** quando `usePedidos` falha sem cache, o corpo mostra o esqueleto para sempre. Trocar por `FalhaAoCarregar`.
- **P1 front, S:** "Hoje" fica fixa dentro de uma tela filtrada por período. Separar visualmente "Agora" de "No período".
- **P1 front, M:** comparação só com "os N dias anteriores". Oferecer "mesmo período do mês passado".
- **P1 front, S:** botão único "Exportar" no cabeçalho. Hoje há um CSV por tabela.
- **P1 front, M:** clicar num KPI abre Pedidos já filtrado.
- **P1 front, S:** o botão "Limpar período" usa lixeira, que lê como "apagar dados". Trocar por X ou "Voltar para 7 dias".
- **P1 front, M:** visões salvas ("Semana contra mês").
- **P1 front, S (verificar):** em `filtro-periodo.tsx:120`, `intervalo.from !== intervalo.to` compara referências de `Date`.
- **P2 back:** meta por dia da semana e previsão de fechamento. Relatório agendado por e-mail.

### Fila de pedidos

- **P0 front, S:** avançar status sem "Desfazer". Reaproveitar `avisarComDesfazer`.
- **P0 front, S:** aviso de pedido novo só por som e anel. Falta `aria-live` ("Pedido #N chegou") e contador no título da aba.
- **P1 front, M:** busca e chips de canal e filial, com `/` e `F`.
- **P1 front, M:** atribuir motoboy, recusar e cancelar com motivo direto no cartão.
- **P1 front, M:** ações em lote (selecionar, imprimir, avançar).
- **P1 front, S:** clicar num KPI muda a vista para "Todos de hoje" sem avisar. Só destacar a coluna.
- **P1 front, S:** "Simular pedidos" mora ao lado de abrir a loja. Mover para o menu de demonstração.
- **P2 front, S:** atalhos `J`, `K`, `Enter` e `1` a `4` por coluna. Tela cheia e wake lock no modo TV.
- **P2 back, L:** tempo estimado dinâmico e mensagem automática ao cliente.

### Cozinha

- **P0 front, S:** destaque visual "Rodada nova" no ticket, mais `aria-live`.
- **P1 front, S:** "Desfazer" no "Marcar pronto" e nova tentativa no erro.
- **P1 front, M:** filtro por estação ou categoria. Limites de atraso (hoje 15 e 25 minutos, fixos em `regras/cozinha.ts:76`) configuráveis.
- **P1 front, S:** o filtro de canal some no modo TV, mas continua aplicado. Mostrar indicação.
- **P2 front, M:** segurar e disparar cursos. **P2 back, L:** tempo médio por produto, impressão por estação.

### Garçom

- **P0 front, S:** `useMesas` com falha vira "nenhuma mesa" (`pagina-garcom.tsx:268`). Mostrar erro com nova tentativa.
- **P0 front, S:** trocar de mesa mantém a bandeja sem aviso. O item pode ir para a mesa errada.
- **P0 front, M:** fila local de lançamentos para sinal ruim, com reenvio.
- **P1 front, S:** recolher "Seu nome" depois da primeira vez. Liberar espaço para o catálogo no celular.
- **P1 front, M:** observação e curso por item, "Repetir último pedido", "Chamar a conta".
- **P2 back, L:** chamado do cliente pelo QR da mesa.

### Mesas

- **P0 front, S:** falha de `useMesas` deixa o esqueleto para sempre (`pagina-mesas.tsx:245`).
- **P0 front, S:** "Separar mesas" é um item desabilitado com `onSelect` vazio (`comanda-mesa.tsx:396`). Remover ou implementar.
- **P1 front, S:** chips Todas, Ocupadas, Livres, Com cozinha, Minhas. O resumo do cabeçalho pode acioná-los.
- **P1 front, M:** destaque e ordenação por tempo de ocupação. Transferir comanda entre mesas.
- **P1 front, S:** o cartão livre diz "Toque para ver". Trocar por "Abrir comanda".
- **P2 front, M:** planta do salão arrastável. **P2 back, L:** reserva, couvert, gorjeta, divisão por pessoa.

### Pedidos

- **P0 front, M:** a lista não atualiza sozinha. `usePedidos` é chamado sem `atualizarACada` (`pagina-pedidos.tsx:17`). Colocar polling, selo "atualizado há Xs" e aviso de pedido novo (reaproveitar `lib/admin/som.ts`). **(verificar)**
- **P0 front, M:** recalcular as facetas considerando os demais filtros. É pré-requisito da sheet.
- **P0 front, M:** tempo no status e destaque de atraso. Hoje não existe SLA.
- **P1 front, M:** lote ampliado com cancelar (pede motivo), imprimir, atribuir motoboy e exportar seleção. "Selecionar todos os N" além da página.
- **P1 front, S:** exportar CSV dos filtrados.
- **P1 front, M:** linha do tempo do campo `historico` nos detalhes. O campo existe no tipo e não é usado.
- **P1 front, M:** navegação por teclado (`j`, `k`, `x`, `Enter`, `a`, `f`).
- **P1 front, S:** os checkboxes aparecem mesmo sem permissão de editar (`lista-pedidos.tsx:521`). Esconder ou desabilitar com motivo.
- **P1 front, S:** o vazio não diz qual filtro está escondendo os pedidos. O botão Cancelar fica logo ao lado de "Avançar", sem separação.
- **P1 back, L:** paginação e filtros no servidor. Hoje tudo é filtrado no navegador.
- **P2:** seletor de colunas e densidade (front). Notas internas, reembolso parcial e edição de itens (back).

### PDV

- **P0 front, S:** números mágicos e comentários no código, contra o CLAUDE.md global: `5` e `10` do desconto (`caixa-pdv.tsx:361,370`), notas `[20, 50, 100]` (`:457`), `999`, `80`, `140`. Extrair constantes e remover comentários.
- **P0 front, M:** produto por kg entra com quantidade 1 (`pagina-pdv.tsx:242`). Falta entrada de peso, com pad numérico e leitura de balança. Sem isso o PDV não atende o açougue.
- **P1 front, M:** a venda se perde ao recarregar. Rascunho local e "pausar venda" com várias abertas.
- **P1 front, M:** "Últimas vendas" é uma tabela morta. Reimprimir, abrir o pedido e estornar com motivo.
- **P1 front, M:** atalhos `F2` pagamento, `F4` desconto, `Esc` limpa, `+` e `-` na linha, leitura de código de barras na busca.
- **P1 front, S:** desconto de 100% é possível, sem teto nem motivo. O botão desabilitado não diz o que falta. O toggle "concluída no balcão" muda o rótulo do botão sem aviso.
- **P1 back, M:** caixa e turno (abertura, sangria, suprimento, fechamento com conferência), pagamento dividido, gorjeta.
- **P2 back, M:** vincular cliente, nota fiscal, fidelidade, limite de desconto por perfil.

### Agendamentos

- **P0 front, S:** aba, busca, status e período em `useState`. Levar para a URL.
- **P0 front, M:** confirmar e lembrar pelo WhatsApp, com estado "confirmado".
- **P1 front, M:** clique no slot vazio abre o novo agendamento com a hora preenchida. Visão semana e arrastar para remarcar.
- **P1 front, M:** cancelar em lote sem motivo, ao contrário do cancelamento individual.
- **P1 front, S:** cancelados somem da aba Dia. O rótulo "Marcados" é ambíguo (significa só `recebido`). Sem paginação nem ordenação na Lista.
- **P1 front, S:** o bloco de 20 minutos tem 21 px de altura (`PX_POR_HORA = 64`), abaixo do mínimo de toque.
- **P1 back, M:** profissional e recurso (colunas, capacidade), status "faltou". **P1 front, S:** exportar CSV.
- **P2 back, L:** lista de espera, bloqueio de horário, recorrência. **P2 front, M:** atalhos `t`, `←`, `→`, `n`.

### Cardápio

- **P0 front, S:** fechar o formulário do produto perde tudo sem confirmar. Usar `formState.isDirty`.
- **P0 front, S:** cardápio sem produtos aparece como "Nenhum produto com esses filtros" (`pagina-cardapio.tsx:325`). Separar "cardápio vazio" (com CTA e importar) de "filtro sem resultado".
- **P1 front, S:** "Duplicar" e "Salvar e criar outro" no formulário.
- **P1 front, M:** pré-visualização do cartão como o cliente vê. Índice de seções e rascunho local.
- **P1 front, M:** lote com mover de categoria, ajustar preço (% ou R$), destacar e ofertar. Exclusão em lote sem desfazer.
- **P1 front, M:** ordenação (nome, preço, margem, atualização) e lista ou tabela compacta.
- **P1 front, S:** o preço inline grava ao sair do campo (`:135`), sem desfazer. A linha é pesada, com 2 switches repetidos e até 4 etiquetas de texto cinza. "Oculto" merece ícone.
- **P1 front, S:** "Usar na categoria toda" exige salvar antes e só avisa em texto. Deveria salvar sozinho.
- **P1 back, L:** importar e exportar CSV, com prévia de erros por linha. **P1 back, M:** disponibilidade por horário e "pausar até hoje 23h" (o "86" do Toast).
- **P2 front, S:** atalhos `n`, `/`, `e`, `x`, `⌘S`. **P2 back, M:** histórico e agendamento de preço, margem.

### Categorias

- **P1 front, S:** a contagem "N produtos" vira link para o cardápio já filtrado.
- **P1 front, M:** excluir com destino ("mover N produtos para…"). Hoje o botão fica desabilitado com tooltip.
- **P1 front, S:** nome duplicado ou vazio vira só toast. Mostrar erro no campo. Reduzir Subir, Descer e Excluir a um menu `⋯`, já que existe arrastar.
- **P2 front, M:** ícone, cor, descrição e imagem. **P2 back, M:** horário de exibição por categoria.

### Estoque

- **P0 front, S:** o indicador "Zerados" soma zerado e negativo, mas o filtro "Zerado" mostra só zerado. O número do topo não bate com a lista.
- **P0 front, S:** filtros em `useState` (`pagina-estoque.tsx:253-257`). Levar para a URL. Tornar clicáveis os indicadores da régua.
- **P1 front, M:** entrada rápida inline e "Contagem" em sequência, estilo planilha com `Tab`.
- **P1 front, M:** lote com Entrada, Ativar controle e Contagem (hoje só "Definir mínimo").
- **P1 front, S:** colunas Cobertura (dias) e Valor. O alerta de negativos lista todos os nomes em uma frase. Trocar por "ver os N" aplicando o filtro.
- **P1 front, S:** dois sinais de "esgotado" (`disponivel` do cardápio e saldo zerado) não se conversam.
- **P1 back, L:** exportar CSV, importar contagem, lista de reposição por fornecedor, alerta de estoque baixo.
- **P2 back, L:** lotes e validade, fornecedores, ficha técnica, transferência entre filiais, previsão de ruptura.

### Motoboys

- **P1 front, S:** busca, filtros e a sheet. Hoje não tem nada.
- **P1 front, S:** o formulário não valida (`pagina-motoboys.tsx:96-111`). Usar zod e `FieldError`, como Filiais e Equipe.
- **P1 front, S:** o WhatsApp abre sem mensagem pronta. Excluir pede confirmação e oferece desfazer ao mesmo tempo. Ficar só com o desfazer.
- **P1 front, M:** coluna Status (livre, em rota, N pedidos) ligada à Fila.
- **P2 back, M:** acerto do dia, repasse, veículo, comissão, turno. **P2 front, S:** exportar CSV e lote.

### Bairros e taxas

- **P0 front, S:** filtros em `useState` (`pagina-bairros.tsx:474-475`). Levar para a URL.
- **P1 front, M:** importar e exportar CSV, com colar uma lista. Cadastrar bairro a bairro é o maior atrito da tela.
- **P1 front, S:** cidade é texto livre, então "Sao Paulo" e "São Paulo" viram duas cidades. Usar combobox. Avisar bairro duplicado.
- **P1 front, S:** taxa 0 aparece como "R$ 0,00" na linha e "Grátis" no formulário. Padronizar. Taxa em branco volta ao valor antigo sem aviso (`:147`).
- **P1 front, S:** ordenação por coluna. Link do resumo para a taxa padrão em Configurações.
- **P1 back, M:** taxa por faixa de distância, pedido mínimo e frete grátis acima de R$ X. **P2 back, L:** tempo estimado por bairro e mapa de zonas.

### Filiais

- **P1 front, S:** falta estado de erro. O vazio não tem CTA. O diálogo não protege contra saída (`pagina-filiais.tsx:430`).
- **P1 front, S:** marcar a filial "Atual" na linha. Padronizar o cabeçalho "Ações", visível aqui e `sr-only` nas outras.
- **P1 front, S:** a taxa padrão de entrega existe em Configurações, Bairros e Filiais. Escolher um dono.
- **P1 front, M:** comparativo da rede (pedidos e faturamento de hoje por filial).
- **P2 back, M:** clonar configuração e cardápio, horário e feriado por filial.

### Equipe e acessos

- **P0 front, S:** excluir perfil não diz quantas pessoas perdem acesso (`:361`). "Perfis" não mostra quem tem cada perfil.
- **P1 front, S:** aba em `useState` (`pagina-equipe` `:23`). Levar para a URL. Funcionários sem busca, sem filtro, sem estado vazio e sem estado de erro.
- **P1 front, S:** cabeçalho da matriz de permissões não é fixo, e as colunas somem ao rolar (`max-h-[60vh]`). Sem seleção por linha ou coluna. Sem resumo do efeito ("Garçom vê 6 telas e não exclui nada").
- **P1 front, S:** os dois diálogos perdem o formulário ao fechar.
- **P1 front, M:** "Ver como este perfil" a partir da linha, mostrando a diferença para o original.
- **P1 back, M:** convite por e-mail com status (pendente, expirado, reenviar) e último acesso.
- **P2 front, S:** modelos de perfil prontos (Caixa, Garçom, Gerente). **P2 back, M:** auditoria de permissões, 2FA por perfil.

### Configurações da loja

- **P0 front, M:** rolagem única de 9 seções, sem índice. Criar índice fixo com scroll-spy e `#hash` na URL no desktop, e seletor no topo no celular.
- **P0 front, S:** `handleSubmit` sem `onInvalid` (`pagina-loja.tsx:693`). Mostrar resumo de erros ao salvar, com link e foco no campo.
- **P1 front, M:** busca nas configurações, indexando os campos. Marcar "alterado" por seção e descartar por seção.
- **P1 front, S:** "Pagamento online" conecta e desconecta salvando na hora (`:677`), dentro de um formulário que salva em lote. Avisar "isto salva agora".
- **P1 back, L:** histórico de alterações com restaurar versão.
- **P2 front, M:** copiar configurações de outra filial, pré-visualização do cupom.
- **Manutenção:** o arquivo tem 1206 linhas. Dividir em `secoes/loja/*.tsx` junto com o índice.

### Receitas

- **P0 front, S:** sem busca. Falta ordenar da mais antiga para a mais nova, com cor por tempo de espera. Aba e seleção em `useState` (`:441-442`).
- **P1 front, S:** aprovar com via retida não pede o número da notificação nem segunda confirmação para tarja preta (A ou B). Um clique registra saída de controlado (`:360`).
- **P1 front, S:** o checkbox "via retida" fica desabilitado sem dizer o motivo (`:329`). Recusa em lote sem campo livre "outro".
- **P1 front, M:** Aprovadas e Recusadas em tabela densa, atalhos `J`, `K`, `A`, `R`.
- **P1 front, S:** `role="alert"` em cada cartão (`:276`) anuncia vários avisos ao carregar. O `aria-describedby` aponta para o próprio título (`:206`).
- **P1 back, L:** trilha de auditoria por receita (quem, quando, IP).

### Controlados

- **P0 front, M:** exportação do livro é simulada com `setTimeout` (`:98`). Fazer CSV ou PDF real, com filtro de período. O XML do SNGPC depende de backend.
- **P0 front, S:** no celular somem Documento, Paciente e Prescritor (`:184-185`), que são o dado de rastreabilidade. Usar linha expansível.
- **P0 front, S:** sem busca, filtro, paginação nem estado vazio. Espaçamento `gap-6`, enquanto as outras usam `gap-5`.
- **P1 front, M:** saldo negativo só fica vermelho. Alerta explícito de divergência e ação "registrar perda ou ajuste" com motivo.
- **P1 front, M:** conferência de inventário (físico contra escritural, com data e responsável).

### Lotes e validade

- **P0 front, S:** sem busca por produto ou lote. O recall por lote é o caso de uso principal.
- **P0 front, S:** sem estado vazio quando o filtro zera. Filtro em `useState`.
- **P1 front, S:** o toast de separar não usa `DESFAZER_EM_MS` (6 s), e o desfazer é a única rede de segurança. Padronizar.
- **P1 front, M:** descartar não pede confirmação, motivo nem gera registro. Controlado vencido exige termo de destruição (motivo, responsável, data, documento). Destacar controlado vencido e levá-lo ao livro.
- **P1 front, S:** ordenação por coluna, agrupar por produto, mostrar fornecedor e NF. Limiares de 30 e 90 dias fixos (`lib/admin/regras/farmacia.ts:120`).

## 5. Casca do painel (vale para todas as telas)

- **P0 front, M:** a paleta Cmd+K só navega. Ela não acha pedido, produto, cliente, receita nem lote, não oferece ações ("Novo produto", "Abrir caixa") e não tem "recentes". Fazer busca de dados.
- **P1 front, S:** o botão da paleta fica oculto no celular (`cabecalho-admin.tsx:79`). O texto "Ctrl K" está fixo e errado para Mac (`cabecalho-admin.tsx:73`, `atalhos-do-painel.tsx:174`). Detectar a plataforma.
- **P1 front, S (verificar):** a tecla `/` pega o primeiro campo de busca do DOM (`atalhos-do-painel.tsx:37-40`), que pode ser o da sidebar, dentro de um container `inert`. Em telas com busca própria, o atalho pode não funcionar.
- **P1 front, M:** não há central de avisos persistente. O único canal é o toast. Criar sino com avisos como "3 lotes vencem em 30 dias", "2 receitas esperando há mais de 30 min", "pedido parado em Recebido".
- **P1 front, S:** o toaster em `bottom-right` colide com a `BarraEmLote` fixa em `bottom-4`, e no celular o "Desfazer" fica por cima da barra.
- **P1 front, S:** `FaixaDeKpis` está acoplada a `StatusPedido`, então a Farmácia não consegue reaproveitá-la para pendentes, vencidos e baixo.
- **P2 front, S:** `protecao-de-saida` só intercepta clique em link. Não cobre voltar do navegador, fechar a aba nem `router.push` da paleta.
- **P2 front, M:** favoritos e telas recentes na sidebar (19 itens, nenhum atalho personalizável). Checklist de primeiros passos e ajuda contextual.
- **P2 front, S:** as letras de `g` + tecla (k, l, i, j) não são mnemônicas. A dica do `?` só aparece no hover.

## 6. Ordem sugerida

1. **Fundação:** `FiltrosDaLista`, `BuscaDaLista`, `PaginaDoPainel`, `EstadoVazio`, facetas recalculadas. Regras puras de Cardápio e Estoque. Estado dos filtros na URL.
2. **Migração para a sheet, telas de gestão:** Pedidos (piloto, já tem URL), Cardápio, Estoque, Agendamentos, Bairros, Motoboys, Equipe, Receitas, Controlados, Validade.
3. **Rede de segurança, em todas as telas:** estado de erro no lugar do esqueleto infinito (Visão geral, Garçom, Mesas), "Desfazer" em Fila e Cozinha, proteção de saída nos diálogos, estados vazios.
4. **Dados vivos:** atualização automática e aviso de pedido novo em Pedidos, título da aba e `aria-live` na Fila.
5. **Navegação e descoberta:** paleta com busca de dados, índice e busca em Configurações, central de avisos.
6. **Lotes, exportação e importação CSV** nas listas.
7. **Telas operacionais:** peso no PDV, pausar venda, busca e filtro rápido na Fila e nas Mesas, atributo de motoboy no cartão.
8. **Farmácia:** conformidade (termo de descarte, inventário, exportação real do livro).
9. **Depende de backend:** o que está marcado **back** acima.

## 7. Andamento

### Migração para a sheet: feita

Toda tela de gestão tem só a busca à vista, o botão "Filtros" com a sheet (lateral no desktop, de baixo no celular), chips removíveis, visões prontas e salvas, e o estado na URL. Cada campo conta com os outros filtros aplicados. A regra de cada tela é uma função pura em `lib/admin/regras/filtro-*.ts`, com teste.

| Tela         | Campos da sheet                                                    | Visões prontas                                                                                         | O que mudou além da sheet                                                                             |
| ------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Pedidos      | Status, canal, pagamento, origem, motivo, bairro, motoboy, cliente | Em andamento, Aguardando pagamento, Prontos para sair, Entregas sem motoboy, Mesas abertas, Cancelados | Período continua ao lado da busca                                                                     |
| Cardápio     | Situação (multi), categoria (multi)                                | Esgotados, Ocultos, Em oferta, Destaques, Sem foto, Sem descrição                                      | Situações novas: sem foto e sem descrição                                                             |
| Estoque      | Situação, categoria                                                | Pedem atenção, Zerados e negativos, Sem controle                                                       | Filtros saíram do `useState` para a URL. Sem situação escolhida, mostra só os controlados, como antes |
| Agendamentos | Status, serviço                                                    | Marcados, Em atendimento, Cancelados                                                                   | Período continua ao lado da busca. Tudo na URL                                                        |
| Bairros      | Situação (ativos, inativos, sem taxa), cidade                      | Sem taxa, Inativos                                                                                     | Filtros na URL                                                                                        |
| Motoboys     | Situação, agora (livres ou em rota)                                | Livres agora, Em rota, Inativos                                                                        | Busca nova por nome ou telefone. "Em rota" vem das entregas na rua                                    |
| Equipe       | Situação, perfil, filial (só com 2 filiais ou mais)                | Inativos                                                                                               | Busca nova por nome, e-mail ou telefone. Aba na URL                                                   |
| Receitas     | Tipo de receita, canal, conferência                                | Com pendência, Controlados, Antimicrobianos                                                            | Busca nova. Abas continuam à vista e contam o que sobra do filtro. Aba na URL                         |
| Controlados  | Movimento, lista                                                   | Saídas, Perdas                                                                                         | Busca nova nas movimentações. O saldo por medicamento não filtra                                      |
| Validade     | Validade, reposição                                                | Vencidos, Vencem em 30 dias, Vencem em 90 dias, Estoque baixo                                          | Busca nova por produto ou lote                                                                        |

Fica para a próxima rodada: faixa de preço e margem no Cardápio, faixa de saldo no Estoque, filial em Motoboys e Bairros, período e paciente em Controlados, e destino tratado na Validade.

### Rede de segurança: feita, menos Fila e Cozinha

- **Erro de carga no lugar do esqueleto infinito:** Visão geral, Garçom e Mesas mostram `FalhaAoCarregar` com "Tentar de novo". No Garçom, a falha não aparece mais como "nenhuma mesa".
- **Fechar sem salvar:** produto, filial, funcionário e perfil perguntam antes de descartar o que foi digitado, pelo Esc, pelo fundo, pelo X ou pelo Cancelar. O hook `useFecharComConfirmacao` mora junto do `useProtecaoDeSaida` e usa o mesmo diálogo.
- **Vazios:** o Cardápio separa "nenhum produto cadastrado" (com "Criar o primeiro produto") de "nenhum produto com esses filtros". Motoboys, Equipe, Validade e Controlados ganharam o `VazioDoFiltro`, com "Limpar filtros".
- **Pendente:** "Desfazer" ao avançar status na Fila e na Cozinha. Esses arquivos estavam com outra sessão.
- **Achado no e2e, anterior a esta rodada:** no celular, depois de "ver como", o primeiro Esc não fecha a barra lateral. A folha "Contexto do painel" fica montada como fechada e consome a tecla. Acontece também em Filiais.

### PDV: feito

- **Constantes e comentários:** os números soltos viraram constantes (`QUANTIDADE_MAXIMA_NA_LINHA`, `TAMANHO_MAXIMO_DO_NOME_AVULSO`, `TAMANHO_MAXIMO_DA_OBSERVACAO` em `lib/admin/regras/pdv.ts`, e as medidas do catálogo), e os componentes e a regra do PDV ficaram sem comentários. Os atalhos de desconto (5 e 10) e de notas (20, 50, 100) citados acima já não existiam no código. A regra do PDV passou a usar o `reais` de `dashboard/comum`, agora com `CENTAVOS_POR_REAL`.
- **Venda por quilo:** tocar num corte por kg abre a janela "Pesar", com visor de três casas, os pesos prontos da loja e um teclado numérico (na tela e no computador). Os dígitos entram pela direita, em gramas, como na balança. O corte com opções pede as opções primeiro e o peso depois. O servidor de demonstração exige o peso, cobra pelo quilo e grava `pesoGramas`, `precoKg` e `pesoReal`.
- **Fica para depois:** ler o peso direto da balança (porta serial ou USB). Depende do modelo da balança e de integração com o equipamento.
- **Dívida vista no caminho:** o `reais` está copiado em mais seis arquivos de `lib/admin`, a maioria com o 100 solto.

### Fase 2: primeiro lote feito

- **Paleta com busca de dados (Cmd+K):** acha pedido pelo número (com ou sem #), pelo nome do cliente sem acento ou pelo final do telefone, e produto pelo nome. Leva para o pedido aberto em Pedidos e para a edição no Cardápio, com a filial no endereço; na visão de várias filiais, cada linha mostra a filial. Só busca o que a pessoa pode ver. Ação "Novo produto" para quem pode criar. Regra em `lib/admin/busca-da-paleta.ts`. Recentes ficam para depois.
- **Central de avisos:** sino no cabeçalho com a mesma regra dos alertas da Visão geral (`alertasDoPainel`), sem a meta. Só entram avisos de telas que a pessoa pode abrir, os críticos primeiro. O selo conta os novos; ao fechar, viram vistos (guardado no navegador) e voltam a contar se o número mudar. Regra em `lib/admin/regras/avisos.ts`. No back, vai precisar de um endpoint de avisos, porque hoje a lista inteira de pedidos é lida no aparelho.
- **Casca:** o atalho mostra ⌘ K no Mac e Ctrl K nos outros sistemas, também na ajuda. O botão da paleta aparece no celular, e o de tema sai do cabeçalho do celular, porque a paleta já troca o tema. A tecla `/` pula buscas que estão `inert`, escondidas ou `aria-hidden`. Com uma barra de lote ou a barra de salvar da Loja no rodapé, os avisos sobem para não cobri-la (`lib/admin/rodape-reservado.ts`).
- **Falta da Fase 2:** `FaixaDeKpis` desacoplada de `StatusPedido` e os demais P1 de front por tela (seções 2 a 4).

### Fase 2: Visão geral

- **Calendário do período (era o "verificar"):** o defeito existia. O `from !== to` comparava objetos, então o primeiro clique sobre um período já escolhido fechava na hora com um dia só, e escolher um único dia de propósito era impossível. Agora são dois cliques: o primeiro marca o começo, o segundo fecha, em qualquer ordem, e o mesmo dia duas vezes vira um dia só (`cliqueNoCalendario`).
- **Limpar período:** a lixeira virou X, com o nome "Voltar para os últimos 7 dias".
- **Agora × No período:** o "Hoje" diz "Não muda com o período", e o "Desempenho do período" mostra as datas do filtro ("01/12 a 10/12 · 10 dias").
- **KPI leva a Pedidos:** Faturamento e Pedidos do período abrem a lista de Pedidos filtrada pelo período. O nome acessível começa pelo número visível; o axe pegou o `aria-label` que escondia esse número. As cinco abas que montavam `de=…&ate=…` na mão usam agora `parametrosDoPeriodo`.
- **Falta na Visão geral:** comparar com o mesmo período do mês passado, um botão único de Exportar e visões salvas.

### Fase 2: Pedidos

- **Caixas de seleção sem permissão:** quem só vê não ganha as caixas nem a barra de lote.
- **Vazio que esconde pedidos:** o vazio dos filtros diz quantos pedidos o período tem sem filtro e oferece tirar cada filtro que, sozinho, traz pedidos de volta ("Tirar Canal: volta 1 pedido"), com o que mais traz primeiro. Regra em `pedidosEscondidos`.
- **Cancelar longe do Avançar:** nos detalhes, o Cancelar pedido fica numa linha própria, abaixo das ações. Novo screenshot `painel-pedido-detalhes` (pedido pago em preparo).
- **Exportar CSV dos filtrados:** botão CSV ao lado de Filtros, com o mesmo `BaixarCsv` da Visão geral; leva só o que está filtrado, e o nome do arquivo leva loja e período. Colunas em `COLUNAS_DO_CSV_DE_PEDIDOS`.
- **Histórico nos detalhes:** bloco "Histórico" com cada etapa, a hora (com a data quando muda o dia) e quantos minutos depois da anterior (`linhaDoTempo`).
- **Lote ampliado:** com a página toda marcada, a barra oferece "Selecionar os N pedidos" de todas as páginas. O menu "Mais ações do lote" tem: Baixar CSV da seleção, Imprimir N cupons (a fila de impressão agora espera anotar o impresso antes do próximo cupom, o que corrigiu uma corrida que perdia a marca), Motoboy das entregas (só entregas abertas e só motoboys ativos da filial; entregas de filiais diferentes ficam travadas) e Cancelar N pedidos, com a mesma janela de motivo dos detalhes (`JanelaDeCancelamento`). A seleção segue a ordem da lista. Novo screenshot `painel-pedidos-menu-do-lote`.
- **Atalhos na lista:** j e k descem e sobem pelas linhas, Enter abre, x marca, a avança e f abre os filtros. Não valem em campo de texto, em janela ou menu aberto, nem logo depois do g (que é o atalho de ir para outra tela). A ajuda (?) mostra essas teclas quando a pessoa está em Pedidos.
- **Ao vivo:** quando o período chega até hoje (`chegaAteHoje`), a lista recarrega a cada 30 s, mostra "Ao vivo · Atualizado há…" e avisa o pedido que chegou (mesmo `useAvisosAoVivo` da Visão geral, com aviso de falha e "Tentar de novo"). Período que já terminou não recarrega nem mostra o selo.
- **Facetas cruzadas:** já estavam ligadas. As contagens da folha de filtros vêm de `facetasDosPedidos`, que conta cada campo com os outros filtros aplicados e ignora o próprio.
- **Tempo na etapa:** pedido aberto mostra "há N min" desde que entrou na etapa atual (`tempoNoStatus`, pelo histórico, ou pela última atualização quando falta). A cor segue a urgência da Fila, contada desde a criação: âmbar a partir de 25 min, e "Atrasado · há N min" em vermelho a partir de 40. Concluído e cancelado não têm tempo.
- **Pedidos completo** na Fase 2. A base `painel-pedidos` segue antiga (de antes da sheet) e fica para a atualização geral dos screenshots.
- **Screenshots defasados:** as bases de `painel-pedidos` e da Visão geral são anteriores à sheet de filtros, ao sino e à rolagem dentro do `<main>` (12/12). Ficam para atualizar depois do e2e completo com a máquina livre.

### Fase 2: Cardápio

- **Formulário:** "Salvar e criar outro" no produto novo grava, limpa o formulário mantendo a categoria e volta o foco ao Nome. "Duplicar" no produto existente cria a cópia e abre a cópia; com mudanças por salvar, fica travado e diz "Salve as mudanças antes de duplicar.".
- **Usar na categoria toda:** com mudanças por salvar, o botão vira "Salvar e usar na categoria" e grava o produto antes de copiar as opções. Não precisa mais salvar à mão.
- **Linha do produto:** o preço editado na linha ganha "Desfazer" no aviso, que volta o preço anterior. Oculto, Destaque e oferta têm ícone. Novo screenshot `painel-cardapio-linhas` (a base antiga `painel-cardapio` segue para a atualização geral).
- **Lote ampliado:** menu "Mais ações do lote" com Destacar, Tirar destaque, Mover para categoria (vai para o fim da categoria escolhida), Ajustar preço (aumentar ou diminuir, em % ou em reais, com exemplo e trava quando algum preço zeraria), Colocar em oferta (o preço de hoje vira o preço "de") e Tirar da oferta. Regras em `lib/admin/regras/lote-cardapio.ts`; o formulário passou a usar `ordemNoFimDaCategoria`.
- **Ordenação:** "Ordenar" ao lado do "Marcar todos": ordem do cardápio, nome, menor preço, maior preço e menor margem (sem custo vai para o fim), dentro de cada categoria e guardada no endereço (`?ordem=`). "Atualização" fica de fora: o produto não guarda a data de atualização.
- **Fica para depois:** pré-visualização do cartão, índice de seções, rascunho local, tabela compacta, faixa de preço e margem nos filtros, e decidir se a chave "Visível" sai da linha para o menu.

### Screenshots do painel: atualizados

- **Foto de página inteira:** desde que o painel passou a rolar só o `<main>` (12/12), o `fullPage` saía cortado na altura da janela e 62 bases tinham perdido o que fica abaixo da dobra. A Fila e a Cozinha já saíam cortadas antes. Agora a janela cresce até caber o miolo inteiro e volta depois da foto (`fotoDoPainelInteiro` em `tests/visual-admin.spec.ts`).
- **Bases:** as 120 bases do painel (celular-390 e desktop-1920, claro e escuro) foram revisadas lado a lado com as de 06/12 e atualizadas. As diferenças são a sheet de filtros, o sino, a paleta no celular, o bloco do usuário, o fundo desfocado, Ao vivo e tempo na etapa em Pedidos, os ícones do Cardápio, grade e lista no PDV e no Garçom, e Juntar mesas. Dados e contagens batem com as antigas. As bases da loja (checkout, pedido e produto) não entraram.
- **Defeitos achados na revisão, corrigidos:**
  - **Cabeçalho no celular:** o título cortava em "Con…" e "Agend…". Abaixo de 640 px o cabeçalho não repete o título, que já aparece logo abaixo como `h1`. O e2e "o título do cabeçalho não sai cortado" vale para todas as telas.
  - **Busca espremida:** em Pedidos, Receitas e Controlados, a busca dividia a linha com Filtros e CSV e o texto de exemplo cortava. No celular, a busca fica com a linha inteira e Filtros e CSV descem. No desktop, Receitas e Controlados passam do limite de largura da busca, e o exemplo de Controlados virou "Medicamento, paciente ou prescritor". O e2e "o texto de exemplo dos campos cabe inteiro" vale para todas as telas.
  - **Visão geral:** o "·" solto some no celular e "Não muda com o período" vai para a linha de baixo. O "Desempenho do período" mostra as datas ("07/11 a 13/11 · 7 dias") em vez do nome do atalho.
  - **Comanda da mesa:** com uma comanda só, o "⋯" fica no cabeçalho ao lado do título e a faixa some. A faixa só aparece com abas ou com mesas juntadas.
  - **Cardápio no celular:** o rótulo vira "Marcar todos" e cabe numa linha ao lado da ordem.
- **Teste do salão instável:** com o relógio falso do Playwright, o Motion agenda o início das animações no futuro, tanto quanto o tempo gasto na página anterior. O selo de 200 ms do catálogo do Garçom ficava rodando de 1 a 3 s e, com a máquina carregada, passava dos 5 s da espera. A espera de animações (`esperarAnimacoes` em `tests/apoio.ts`) agora realinha para o tempo atual as animações agendadas no futuro, que tocam a duração real. Testes em `tests/apoio.spec.ts`.
- **Já existiam nas bases antigas:** valores de Bairros encostando na coluna no celular, "Imprimir conta" e "Fechar conta" baixos na comanda do celular, a barra "Ainda nada aplicado no site" cobrindo a última dica em Identidade, e a coluna Situação estreita em Validade no celular.

### PDV: lançamento rápido de item avulso (como o da Adega da Vila)

- **Sempre aberto no topo:** o item avulso saiu do "Lançar item avulso" escondido abaixo do catálogo e virou a seção "Lançamento rápido", acima da busca, com Item avulso, Qtd., Valor e Incluir.
- **Como na adega:** Enter inclui; depois de incluir, o formulário volta ao início e o foco volta para o nome; se faltar o nome ou o valor, o foco vai para o campo que falta, além do aviso.
- **Quantidade:** usa o mesmo campo da linha da venda, que deixa apagar e digitar sem voltar para 1 no meio (antes, apagar e digitar 2 virava 12).
- **Atalhos:** F2 leva para a busca do cardápio, até de dentro de um campo; o `/` continua valendo.
- **Permissões:** sem permissão de criar, os campos e o Incluir ficam travados, com o cadeado.
