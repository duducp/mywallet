# AGENTS.md — MyWallet

Instruções para agentes que trabalharem neste repositório. Vale para qualquer
ferramenta (OpenCode, Claude Code, Codex, Cursor etc.).

## Visão geral

App web de controle de carteira de criptomoedas e das finanças pessoais
(entradas e saídas de dinheiro), em português (pt-BR):

- Login e dados por usuário via Supabase Auth
- Lançamentos de compra/venda, cotações atuais e cálculo de lucro/prejuízo
- Entradas e saídas de dinheiro com categoria, conta e resumo mensal
- Assistente de IA que registra lançamentos, consulta carteira e busca preços
- UI mobile-first com shell responsivo: sidebar no desktop, navegação inferior no
  mobile, e primitivos compartilhados em `components/ui`

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS v4 + componentes BoardUI source-owned (`components/base`, tokens em
  `styles/theme.css`, tipografia em `styles/typography.css`)
- `react-aria-components` para os componentes de formulário/coleção do BoardUI
- `@remixicon/react` para ícones internos do BoardUI
- `solar-icon-set` para os ícones do app (estilo linear)
- `@supabase/supabase-js` para auth e dados
- DeepSeek (API compatível com OpenAI) no assistente
- CoinGecko (produto Demo) para preços

## Comandos

```sh
npm install
npm run dev      # http://localhost:3000
npm run build    # build de produção (é a principal verificação)
npm run start    # serve o build
```

Não há suíte de testes nem script de lint configurado. Antes de finalizar
qualquer mudança, rode:

```sh
npx tsc --noEmit
npm run build
```

Para páginas/rotas, confira que a lista do build inclui a rota esperada.

## Estrutura

```
app/
  page.tsx                 login + início (client)
  layout.tsx               metadata, <html lang="pt-BR"> e providers
  wallet/page.tsx        posições e lançamentos (client)
  finance/page.tsx         redireciona para a aba Dinheiro da Carteira
  finance/new/page.tsx     redireciona para /new?tab=money
  finance/edit/[id]/page.tsx editar movimentação financeira
  analysis/page.tsx         análise de mercado (client)
  report/page.tsx       relatório anual de cripto + dinheiro (impressão/PDF)
  details/page.tsx        detalhes de ativo/lançamento (client)
  assistant/page.tsx      chat em tela cheia
  account/page.tsx           troca de senha
  new/page.tsx            novo lançamento com abas Dinheiro | Cripto
  edit/[id]/page.tsx     editar lançamento
  reset-password/page.tsx fora do shell autenticado
  add-account/page.tsx  redireciona para o login
  accounts/page.tsx            seletor de contas deslogado (entrar/remover)
  users/page.tsx         administração de usuários (admin)
  globals.css              overrides do tema escuro, safe-area e keyframes
  api/chat/route.ts        assistente (DeepSeek + ferramentas)
  api/coingecko/           proxies server-side de preços, busca e histórico
components/
  auth/          Login, AccessForm (acesso compartilhado por Login, Dialog e
                 /account), TwoFactorCheck, PendingAccess, TotpDialog,
                 RecoveryCodes, TotpSecurity, PasskeySecurity,
                 tela-acesso, form-adicionar-conta, lista-contas
  shell/         app-shell (casca autenticada), shell-gate, shell-context,
                 sidebar, sidebar-handle, nav-mobile, dialogo-contas,
                 atalhos-provider, pull-to-refresh, conexao, viewport-vars,
                 rolagem, tema-provider, pwa-register, use-abertura-chat
  home/          Inicio (Home), TickerPrecos, use-alertas-precos,
                 use-precos-destaque, use-analise-salva, PricesDialog,
                 AnalysisDialog e FinanceOverview (sobre
                 home-summary-card)
  wallet/        Carteira (/wallet), TransactionForm (com transaction-fields e
                 transaction-summary), NewEntry (/new
                 com as abas Dinheiro | Cripto), NetWorthCard (+ hook
                 use-serie-patrimonio), CryptoSummary, CryptoDistribution, NetWorthChart,
                 AssistantTips, AssetList, Sparkline, use-lista-carteira
                 (filtros/ordem da aba Cripto), erro-carga-carteira e as peças
                 da lista de lançamentos (cartao-lancamento,
                 colunas-lancamentos, dialogo-filtros, dialogo-apagar,
                 dialogos-detalhe)
  finance/       Finance (aba Dinheiro), MonthSummary, CategoriesCard, EntryForm, EntryDialog,
                 icons (ícone de categoria e EntryIcon),
                 colunas-movimentacoes, cartao-movimentacao, AccountsCard,
                 PiggyBankCard, BalanceLineChart, AccountDetailDialog,
                 AdjustBalanceDialog, RecurringCard (“Todo mês”), AmountDialog
                 (limite e valor mensal), expense-comparison
  analysis/      seções de /analysis (AnalysisNumbers, Overview, AnalysisAssets,
                 AssetCard, MoneyCard, destaques) e hooks
                 (use-gerar-analise, use-secao-visivel)
  details/       Details, Insights, Related, AssetTip (/details)
  chat/          Chat (shell do assistente), ChatBlocks + blocos/ (um card por
                 tipo de bloco), thread, anexos, composer, acoes, runtime
  account/       seções de /account (contas, perfil, senha, aparência, alertas,
                 sessão), tema-control, densidade-control
  base/          componentes BoardUI instalados (não editar estilo à mão)
  ui/            primitivos sem domínio: page-header, surface (+ surfaceClass),
                 stat, money (+ changeTone), badge, alerta-erro, icone-destaque,
                 cabecalho-cartao, cabecalho-lista (ListHeader, FiltersButton,
                 NewButton, ActiveFilters, EmptyFiltered), formulario (esqueleto
                 das telas de cadastro), choice-chips, use-exit-guard,
                 dialogo-confirmar, confirmar-descarte,
                 chip-alternar, chip-filtro, select-nativo, segmented-control,
                 data-view, dialog, empty-state, skeleton, spinner
                 (+ LoadingLabel), toast, campo-dado, composition-donut,
                 nav-secoes, CryptoIcon, DateField, texto-rico, summary-head
                 (topo dos cards de resumo da Carteira)
lib/
  supabase.ts    cliente do browser e cliente descartável de verificação
                 (confere a senha atual sem trocar a sessão AAL2)
  lancamentos-data.ts  leitura e escrita de `lancamentos`/`precos_mercado`
  finance-data.ts  leitura paginada e escrita de `financial_entries` (toda
                 escrita limpa o cache)
  formato.ts     brl, fmtQty, fmtDate, datas/horas e dia local (`hoje`)
  transaction-form.ts / entry-form.ts  regras puras dos formulários de cripto
                 e de dinheiro: rascunho → erros por campo e linhas a gravar
  use-form-check.ts  mostra os erros ao salvar e foca o primeiro campo inválido
  movimentacao.ts  rótulo, estilo e valor exibido de uma movimentação
  brands.ts      bancos, fintechs e exchanges oferecidos em Conta/Plataforma
                 (nome, apelidos, slug da logo em `public/brands`) e brandOptions
  contas.tsx     registro local das contas salvas, troca e destino após sair
  usuarios.ts    perfis, aprovação e admin
  carteira.ts    reexporta o cálculo de posições do módulo compartilhado
  finance.ts     reexporta tipos, categorias e cálculos do dinheiro do módulo
                 compartilhado
  historico-carteira.ts  série real de patrimônio (lançamentos + preços)
  patrimonio.ts   patrimônio total (cripto + dinheiro) e série consolidada
  cache-memoria.ts  cache em memória genérico (com frescor)
  cache.ts       cache da carteira; finance-cache.ts cache do dinheiro
  sessao-local.ts  clearLocalSession (caches + histórico) ao sair/trocar conta
  use-carga-remota.ts  busca com corrida, loading/erro e auto-refresh
  use-carteira.ts  dados compartilhados: cache, realtime, posições e séries
  use-finance.ts  hook de movimentações: cache, realtime e recarga
  use-series-precos.ts  séries de preço da CoinGecko com cache de 10 min
  densidade.tsx  densidade global (Confortável/Compacto/Enxuto; padrão Enxuto)
  sidebar.tsx    estado da sidebar desktop (largura e recolhida) por dispositivo
  sidebar-constantes.ts  constantes e clamp da sidebar, compartilhados com o
                 script inline do layout
  navegacao.ts   itens de navegação e regra de rota ativa
  api-auth.ts    autenticar (Bearer → cliente do usuário), requireUser e
                 jsonError (`{ erro }` em todas as rotas)
  coingecko.ts   helper server-only da CoinGecko e coinGeckoRoute
  funcoes.ts     chamada autenticada às Edge Functions do Supabase
  precos.ts      chama a Edge Function `precos` (cache global)
  analise.ts     rótulos/estilos da análise, fetchSavedAnalysis, generateAnalysis
  lancamento.ts  rótulo e estilo do tipo de lançamento (compra/venda/ganho)
  chat-ferramentas.ts  definições e execução das ferramentas do assistente
  alertas-precos.ts  preferência modal/toast (localStorage) e silêncio
                     por sessão (sessionStorage)
  chat-blocos.ts tipos dos blocos de UI do chat
  useSession.ts   guarda de sessão no cliente
  retorno.ts     allowlist de destinos de volta (`from`) para formulário/detalhes
  util.ts        entrada numérica, canonicalPlatform, moedas conhecidas,
                 resolveId (cliente)
supabase/functions/analises  edge function (Deno) que gera e salva a análise
supabase/functions/precos    edge function que atualiza o cache de preços
supabase/functions/_shared   helpers comuns das funções (http, supabase,
                 CoinGecko, deepseek)
supabase/functions/_shared/domain  módulo puro compartilhado com o app:
                 carteira (tipos e cálculo de posições), financas (regras do
                 dinheiro), moedas (MOEDAS) e analise (contrato do JSON)
docs/superpowers/specs|plans  designs e planos de features não triviais
```

## Deploy

- Vercel, projeto `mywallet` (time `duducp`)
- Produção: `https://mywallet-duducp.vercel.app` e `mywallet-blush-five.vercel.app`
- Repositório: `duducp/mywallet`, produção na branch `main`
- **Push na `main` dispara deploy automático.** Root Directory vazio (o app está
  na raiz do repo)
- Node na Vercel: 26.x; local: 24.x funciona
- Não há ambiente de staging; mudanças vão direto para produção no merge

## Variáveis de ambiente

| Variável | Onde | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | build + browser | URL do projeto Supabase (tem fallback no `next.config.mjs`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | build + browser | chave publishable (tem fallback) |
| `DEEPSEEK_API_KEY` | servidor | `/api/chat` (sensitive na Vercel) |
| `DEEPSEEK_BASE_URL` | servidor | opcional, padrão `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | servidor | opcional, padrão `deepseek-flash` |
| `COINGECKO_API_KEY` | servidor | opcional; header `x-cg-demo-api-key` |

A Edge Function `analises` lê a chave DeepSeek e os segredos de cron do Vault
(criptografados) via a RPC `get_app_secret`, exclusiva da service role.
`public.app_config` guarda apenas as URLs das funções.

Regras:

- `NEXT_PUBLIC_*` é público por definição; nunca coloque segredo ali.
- Chaves de DeepSeek/CoinGecko só no servidor (`route.ts`/`lib/coingecko.ts`).
- Não hardcode novos segredos; use env vars.
- Não peça nem imprima valores de chaves em conversas/logs.

## Dados (Supabase)

Tabelas usadas: `lancamentos`, `precos_mercado`, `financial_entries` e
`uso_assistente` (telemetria/limites do assistente). O app assume RLS
protegendo por `user_id`.

## Tempo real

- `lancamentos` e `precos_mercado` estão na publicação
  `supabase_realtime` (script `scripts/realtime.sql`; `replica identity full`
  nas tabelas do usuário para eventos de DELETE)
- `financial_entries` entra na mesma publicação por `scripts/finance.sql`, com
  `replica identity full`; `useFinancialEntries` assina `postgres_changes` com
  filtro `user_id` e ainda recarrega no foco, a cada 60 s e no pull-to-refresh
- `lib/use-auto-refresh.ts` concentra realtime + evento global + foco + 60 s;
  `useWalletData` e `useFinancialEntries` passam só as tabelas que assinam
- `useWalletData` (`lib/use-wallet.ts`) assina `postgres_changes` para
  `lancamentos` com filtro `user_id` e para `precos_mercado` sem filtro
  (global); como fallback, atualiza ao recuperar foco/visibilidade e a cada
  60s. Início e Carteira consomem o mesmo hook
- Quando os preços mudam depois da primeira carga, um Dialog na Home mostra preço
  anterior/novo, variação e o impacto no valor total da carteira. Ele guarda
  até 10 resumos com navegação “Atualização X de Y” (o mais recente por
  padrão) e mostra os 5 maiores impactos, com “Ver todos os N ativos” e
  rolagem interna quando a lista é longa; se outro diálogo estiver aberto, o
  resumo fica pendente e aparece quando ele fechar, sem empilhar modais
- A faixa de cotações (`TickerPrecos`) rola sozinha, pausa no clique (o clique
  alterna pausado/retomado), pode ser arrastada na horizontal e respeita
  `prefers-reduced-motion`

## Idioma do código

- Todo identificador no código é em **inglês**: arquivos e pastas, componentes,
  hooks, funções, variáveis, tipos, tabelas, colunas, funções SQL, políticas
  RLS, rotas e parâmetros de query (ex.: `financial_entries`,
  `fetchFinancialEntries`, `app/finance/new/page.tsx`, `?month=2026-11`)
- Texto para o usuário continua em pt-BR (rótulos, mensagens, toasts, erros) e
  os comentários seguem em pt-BR
- Valores persistidos usam códigos em inglês (`income`/`expense`, `salary`),
  com o rótulo em pt-BR num mapa de exibição
- Continuam em português só os contratos com dados gravados: tabelas, colunas e
  RPCs do banco, o JSON de `analises_mercado`, chaves de `localStorage`/
  `sessionStorage`, ferramentas e blocos do chat, corpos das APIs, mensagens do
  service worker e as Edge Functions `analises`/`precos`. Não os renomeie sem
  migração

## Convenções de código

- Texto de UI e mensagens em pt-BR, com acentuação
- Componentes interativos com `'use client'` no topo
- Estilo com utilitários Tailwind e **somente** tokens semânticos do BoardUI
  (`text-text-primary`, `bg-background-secondary-default`,
  `border-border-button-default`…); nunca use paleta crua (`text-gray-500`,
  `bg-white`) nem literais hex/oklch — o dark mode depende dos tokens
- A cor primária (CTA, seleção, foco) vem da rampa `accent-*`, definida como
  **azul** em `styles/theme.css`; não hardcode azul nem troque a rampa sem
  pedido explícito
- Tipografia só com as utilitárias compostas do BoardUI
  (`text-title-2-semibold`, `text-body-regular`, `text-body-2-medium`…), nunca
  empilhando `text-sm font-medium leading-5`
- Combine classes com `cx()` de `@/utils/cx`; não concatene strings
- Reutilize os primitivos de `components/ui` (`Surface`, `DataView`,
  `PageHeader`, `Stat`, `Money`, `SegmentedControl`, `Dialog`, `EmptyState`);
  antes de montar um elemento à mão, prefira o componente de `components/base`
- Apagar (lançamento, movimentação ou “Desfazer” do chat) pede só a
  confirmação no `ConfirmDialog`, sem senha: editar já não pede senha
- Feedback ao usuário com toast (`components/ui/toast`), não `alert()`; toasts
  duram 8s por padrão, mostram contagem regressiva/barra e têm botão de fechar
  (ações persistentes usam `duracao: null`)
- Carregamento com `Skeleton`/`Spinner`, não com texto solto; toda ação
  assíncrona desabilita o botão e mostra `Spinner`
- Controle com menos de 36px no mobile usa `touch-height` (cresce o controle) ou
  `touch-area` (só a área de toque), de `app/globals.css`
- No mobile, ações de ícone usam `IconButton` (sem borda, área de toque
  generosa); o root usa 18px para textos/controles maiores
- Navegação tem barra de progresso (`NextTopLoader` no layout), `app/loading.tsx`
  e transição `page-in` no `AppShell`; use `router.prefetch` para rotas
  programáticas
- Dados e preferências por conta usam o `uid`; preferências do dispositivo
  (tema, olho, formato de alerta) continuam compartilhadas. O conteúdo
  autenticado remonta por `uid` para recarregar dados e realtime da conta certa
- Acessibilidade: `aria-current` na navegação, `aria-label` em ações só de
  ícone e diálogos com foco/escape corretos (`Dialog`)
- Ícones via `solar-icon-set` (linear); `@remixicon/react` só dentro de
  `components/base`. A marca usa `LogoMyWallet`/`PlusIcon` de
  `components/ui/logo`
- Formatação: `brl` (moeda) e `fmtQty` (quantidade); comparar saldo com `EPS`
- Regra de negócio usada pelo app **e** pelas Edge Functions (cálculo de
  posições, regras do dinheiro, MOEDAS, contrato da análise) mora só em
  `supabase/functions/_shared/domain/`; `lib/wallet.ts`, `lib/finance.ts`
  e `lib/analysis.ts` reexportam. Esses arquivos não importam nada (o Deno
  exige extensão `.ts` e o Next usa `@/`). Mudou algo ali: publique de novo as
  funções `analises` e `precos`
- Escrita no Supabase sai de `lib/*-data.ts` (nada de `supabase.from` em
  componente); rotas da API respondem erro como `{ erro }` via `jsonError`
- Antes de montar um card, cabeçalho, badge, caixa de erro, confirmação ou
  botão com Spinner à mão, use `Surface`/`surfaceClass`, `CardHeader`,
  `ListHeader`, `Badge`, `ErrorAlert`, `ConfirmDialog` e
  `LoadingLabel`
- Commits no formato Conventional Commits (`feat:`, `fix:`, `refactor:`,
  `style:`, `docs:`, `chore:`), em inglês, imperativo, ≤72 caracteres
- Commits pequenos e focados; não misture refactor com feature

## Carteira

- A **Carteira** em `/wallet` é `components/wallet/Wallet.tsx`, com as abas
  `Dinheiro | Cripto` (**Dinheiro** é a padrão). As duas seguem o mesmo desenho:
  card de resumo no topo, um seletor de seções e a seção escolhida logo abaixo,
  para a lista nunca ficar no fim de uma tela longa
- **Dinheiro** (`components/finance/Finance.tsx` em modo `embedded`) tem as
  seções **Extrato**, **Contas** e **Categorias** (estado local). **Cripto**
  tem **Ativos**, **Lançamentos** e **Distribuição**, na URL em
  `?tab=crypto&section=transactions|distribution` para o voltar dos detalhes e
  da edição cair na mesma seção (allowlist em `lib/return-to.ts`)
- No topo de **Cripto**, `CryptoSummary` mostra valor de mercado, não realizado,
  investido, realizado e, quando houver, o movimento do mês. Os cards de resumo
  da Carteira são compactos (`SummaryHead` + `Stat compact`): no mobile a lista
  precisa aparecer sem rolar
- Cada número tem um lugar: investido e realizado ficam só em Cripto; o Início
  mostra apenas uma linha “Resultado em cripto”, que leva para lá
- O **Início** em `/` é `components/home/HomeScreen.tsx`, nesta ordem: saudação,
  patrimônio, **Seu mês**, faixa de cotações com “Atualizado em” e dicas do
  assistente; os alertas de preço ficam no cabeçalho
- O card de patrimônio mostra o **patrimônio total** = valor de mercado das
  posições cripto + saldo acumulado de `financial_entries`, com a quebra
  “Cripto · Dinheiro”. Tem seletor de período (24h, 7, 30, 90 dias e total) e
  gráfico de linha/área construído com dados reais: quantidade em posse de cada
  lançamento × histórico de preços da CoinGecko, mais o saldo de dinheiro
  acumulado por dia. Não existe série simulada; sem histórico suficiente (ou
  sem cobertura de todos os ativos) o card mostra um estado vazio honesto e
  mantém o patrimônio atual
- `lib/wallet-history.ts` monta a série de cripto, `lib/net-worth.ts`
  soma o caixa (`buildTotalSeries`) e calcula a cobertura consolidada;
  `usePriceSeries` (em `lib/use-price-series.ts`) busca e cacheia
  por 10 min no cliente
- Os períodos não alteram os cálculos de posição: “Investido” e “Realizado”
  (em Cripto) vêm de `calculateWallet`
- A mudança no período aparece separada: **Mercado** (`marketChange`, só efeito
  de preço) e **Entrou/Saiu** (o resto: aportes, salário, gastos). Não volte a
  mostrar um percentual sobre a diferença total: aporte não é rendimento
- Moeda comprada antes da primeira amostra de preço usa o primeiro preço
  conhecido, para o gráfico não começar em zero
- "Seus ativos" (`AssetList`, na Carteira) usa a mesma lista de posições,
  com chips de plataforma (dados reais), sparkline de 7 dias quando há série e
  acesso ao Dialog de detalhes; o desktop mantém saldo, preço médio e resultado.
  As roscas por ativo e por plataforma ficam na seção **Distribuição**
  (`CryptoDistribution`), respeitam os filtros e agrupam o resto em “Outros”
- O filtro de ativo/plataforma e a ordenação valem para as posições e os
  lançamentos dentro da Carteira (`/wallet`), com os filtros também expostos
  no Dialog “Filtros e ordenação”. A seção Lançamentos renderiza 50 por vez
  (“Carregar mais”), mas os cálculos usam todos os lançamentos
- A densidade fica em **Conta → Preferências** e vale para **todo o site**:
  `DensityProvider` (montado no `app/layout.tsx`) grava
  `mywallet:densidade` em `localStorage` e aplica `data-densidade` no `<html>`.
  Os níveis são Confortável, Compacto e Enxuto, com **Enxuto como padrão**; o
  CSS escala a base `--spacing` do Tailwind, então paddings, gaps e alturas de
  controle diminuem sem mudar a tipografia. Na Home, Compacto/Enxuto reduzem o
  gráfico e escondem os chips secundários; o card “Dicas do assistente” mostra
  até 3 linhas (selo de ação + símbolo + seta de tendência + confiança) em
  qualquer densidade; cálculos, análise completa e detalhes continuam iguais
- A faixa de cotações (`TickerPrecos`) mostra a variação de mercado de 24h,
  inclusive para ativos em carteira; não é o resultado da posição e por isso
  não é mascarada pelo olho

## Finanças

- O domínio financeiro é separado do patrimônio de cripto: tabela
  `public.financial_entries` (`scripts/finance.sql`), sem tocar em
  `lancamentos`, `lib/wallet.ts` ou nas edge functions. As duas fontes só se
  encontram no **patrimônio total** (`lib/net-worth.ts`): caixa + valor de
  mercado das posições, na Home e no gráfico
- `type` é `income`/`expense` — mais `transfer` para transferência entre contas
  (`scripts/transfers.sql`); `amount` é sempre positivo e o sinal vem do tipo.
  `category` usa códigos em inglês com rótulo pt-BR em `lib/finance.ts`
  (salário, freelance, moradia, alimentação…) e é escolhida em chips fixos, sem
  texto livre; na saída, a categoria `transfer` (“Pix para alguém”) registra
  dinheiro enviado a outra pessoa e entra nas despesas — não confundir com o
  `type = transfer` entre contas. A caixinha é um modo próprio do formulário
  (**Caixinha**, com **Guardar**/**Resgatar**): um lançamento só, gravado como
  `savings` para não aparecer nas categorias comuns. Ela sai do saldo disponível
  e não entra no resumo do mês; por padrão também fica fora do patrimônio, e o
  total guardado aparece no card **Caixinha** (`piggyBankBalance`) da aba
  Dinheiro. No card do patrimônio, chips **Cripto**, **Dinheiro** e **Caixinha**
  escolhem o que entra no total e no gráfico (cripto e dinheiro marcados,
  caixinha desmarcada; preferência em `mywallet:patrimonio-componentes`); o
  mesmo ajuste fica no card Caixinha. `account` é texto livre com uma lista
  filtrável e atalhos: as contas já usadas vêm primeiro e o catálogo de
  `lib/brands.ts` completa (logos em `public/brands`, com fallback de iniciais)
- **Transferência** usa uma linha só: `account` é a origem, `account_to` é o
  destino (coluna nova, `scripts/transfers.sql`) e `category` fica `transfer`.
  Ela não entra em entradas/saídas (`summaryOf`) nem no caixa do patrimônio
  (`lib/net-worth.ts`). O saldo por conta é derivado com `accountBalances`
  (entradas − saídas + transferências recebidas − enviadas), sem tabela própria,
  e aparece no card “Saldo por conta” da aba Dinheiro (toque na conta abre o
  detalhe com saldo, entradas, saídas e transferências; “Ver movimentações”
  aplica o filtro; acima da lista, uma rosca mostra a distribuição por conta)
- **Conciliação de saldo**: no detalhe da conta, “Ajustar saldo” informa o saldo
  real e grava uma entrada/saída de `category = 'adjustment'` (rótulo “Ajuste”,
  descrição “Ajuste de saldo”) com a diferença e a data escolhida. É um
  lançamento normal, então entra nos totais do mês — o dinheiro existe
- Rode `scripts/transfers.sql` no Supabase **antes** do deploy: sem ele, salvar
  transferência falha no banco (tipo e coluna novas)
- RLS: políticas permissivas por `user_id` + restritivas `requires_approval`
  (`usuario_aprovado()`) e `requires_mfa` (`mfa_ok()`), como no resto do app
- `lib/use-finance.ts` busca em páginas de 1000, guarda o cache próprio em
  `lib/finance-cache.ts` (separado de `lib/cache.ts` para salvar um lançamento
  não apagar as movimentações) e limpa no `clearLocalSession()`
- A aba **Dinheiro** mostra no topo o **Dinheiro disponível** (`cashBalance`) e
  o fluxo do mês em `?month=AAAA-MM` (padrão o atual). O disponível é o mesmo
  número do chip “Dinheiro” do Início, do “Total disponível” em Contas e do fim
  da linha em Categorias; não use `summaryOf(entries).balance` como saldo, pois
  ele ignora a caixinha. O que foi lançado sem conta aparece como **Sem conta**
- **Extrato**: no mobile vem agrupado por dia, com o total quando há mais de uma
  movimentação, e a busca abre pela lupa. Tem busca, chips de tipo, diálogo de
  filtros (conta, categoria e ordem) e a `DataView`. Sem busca a lista é a do mês; com busca varre o
  histórico inteiro (até 100 resultados). A busca (`matchesSearch` em
  `lib/util.ts`) ignora acento e caixa e também existe em Lançamentos
- **Contas**: saldo por conta com rosca, detalhe em diálogo (“Ver movimentações”
  abre o Extrato filtrado), o card Caixinha e **Todo mês**, com as
  repetições. **Categorias**: saídas do mês por categoria (tocar abre o Extrato
  filtrado), o limite de cada uma e a linha do saldo disponível
- **Limite por categoria** e **repetição mensal** usam `category_budgets` e
  `recurring_entries` (`scripts/planning.sql`). Regras em `lib/planning.ts`,
  acesso em `lib/planning-data.ts`, hook em `lib/use-planning.ts`. Sem as
  tabelas, `fetchPlanning` devolve `null` e o app esconde as duas funções
- Não há cron para a repetição: `useFinancialEntries` chama a RPC
  `post_recurring_entries` antes de ler, no máximo uma vez por dia. Ela trava a
  linha e avança `next_on` na mesma transação, então dois aparelhos não duplicam
  e apagar um lançamento gerado não o recria. Dia 31 cai no último dia dos meses
  curtos
- Rode `scripts/planning.sql` depois de `scripts/finance.sql` e
  `scripts/transfers.sql`, antes do deploy
- A comparação de saídas do mês atual usa o mês anterior **até o mesmo dia**
  (`compareExpenses`)
- Clicar numa movimentação abre `EntryDialog` (editar, apagar, repetir com a
  data de hoje em `/new?tab=money&repeat=<id>` e mudar a descrição); `/finance` redireciona para a aba, preservando `?month=`
- Num lançamento novo, a conta vem com a última usada e as categorias por
  frequência de uso (`lib/entry-habits.ts`, `fetchEntryHabits`)
- No formulário o valor vem primeiro e a **descrição é opcional**: em branco,
  grava o nome da categoria (o banco exige de 1 a 120 caracteres)
- `/finance/new` (aceita `?type=income|expense`) apenas redireciona para
  `/new?tab=money`; `/finance/edit/[id]` usa `EntryForm`. A edição busca só
  a movimentação pedida (sem montar a lista nem assinar realtime) e salvar
  volta para `/wallet?tab=money&month=...` ou para a origem em `from`.
  Apagar pede confirmação no próprio `EntryDialog`
- `/new` é a página única de cadastro, com as abas **Dinheiro** (entrada/saída/
  transferência, a padrão) e **Cripto** (compra, venda, troca, transferência, ganho, em
  `?tab=crypto`); os dois formulários são renderizados sem o cabeçalho interno
  (`hideHeader`). Trocar de aba usa `router.replace`, preservando `from`.
  Com dados preenchidos, voltar/cancelar/trocar de aba abre o
  `DiscardConfirm` (`useExitGuard`, também nas telas de edição); o que a tela
  trouxe preenchido (data padrão, tipo, ativo da URL) não conta
- Regra de formulário não fica no componente: entra em `lib/transaction-form.ts`
  ou `lib/entry-form.ts`. Erro é sempre por campo, e salvar com erro foca o
  primeiro campo inválido. Data incompleta é erro, nunca vira hoje
- Em reais, leia com `parseMoney` (“1.500” é mil e quinhentos); em quantidade de
  cripto, com `parseNumber` (“1.500” é 1,5). Conta passa por `canonicalAccount`,
  plataforma por `canonicalPlatform` e ativo por `resolveSymbol` (“bitcoin” → BTC)
- Dos três números de cripto, só o que faltar é calculado; número digitado nunca
  é sobrescrito, e os três juntos precisam bater (tolerância de 1%)
- Os tipos de cripto são compra, venda, **troca**, **transferência** e ganho.
  Troca grava uma `venda` e uma `compra` normais pelo mesmo valor (inclusive para
  comprar com USDT). Transferência entre plataformas grava o mesmo par ligado por
  `transferencia_id`: `calculateWallet` leva o custo junto, sem lucro; use
  `isPurchase`/`isSale` para não contá-la como compra ou venda. Ela não é
  editável, e apagar remove as duas pontas
- Saldo negativo é bloqueado no formulário pelo histórico inteiro, na data
  escolhida, inclusive ao editar uma compra que uma venda posterior já usou
- **Conta em cripto** (opcional): `lancamentos.conta` diz de onde saiu ou onde
  entrou o dinheiro. O efeito é derivado por `cryptoCashEntry` dentro de
  `fetchFinancialEntries` (categoria `crypto`, id `crypto:<id>`), nunca gravado em
  `financial_entries`. Muda o saldo da conta e o disponível, mas fica fora de
  entradas/saídas como a caixinha (`isInternalMove`); no Extrato é somente
  leitura e leva ao lançamento. Sem conta, o dinheiro não muda
- Rode `scripts/crypto-account.sql` no Supabase antes do deploy: sem ele, compra,
  venda, troca e ganho sem conta funcionam; conta e transferência falham ao salvar
- No lançamento de cripto, **Cripto (símbolo)** lista o catálogo conhecido de
  ativos (símbolo + nome, com o ícone do ativo no campo e nas opções) e o que a
  pessoa já usou; **Plataforma** usa a mesma lista filtrável, com as exchanges
  primeiro e as marcas compartilhadas com conta depois, limitada a 6 opções por
  vez. Fora da lista, até 4 atalhos repetem as primeiras opções (o que a pessoa
  já usa primeiro); os dois campos aceitam texto livre para ativos e
  plataformas fora da lista
- As duas telas de cadastro seguem o mesmo esqueleto: cards de seção na coluna
  esquerda e `FormSummary`, que é o card **Resumo** sticky no desktop e só a
  barra fixa com o total no mobile; os ícones vêm de `solar-icon-set`, com o mapa de categorias do
  dinheiro em `components/finance/icons.tsx`
- A Home mostra patrimônio → **Seu mês** (`FinanceOverview`: saldo, entradas e
  saídas, comparação com o mês anterior e limites estourados, com “Ver
  dinheiro”) → cotações → dicas. Os valores obedecem ao olho (`Money`)
- O assistente registra entradas, saídas e transferências de dinheiro; consultar
  a carteira devolve também saldo por conta, transferências recentes e o
  patrimônio total (cripto + dinheiro)

## Relatório anual

- `/report` monta o ano escolhido só no cliente, a partir de `lancamentos` +
  `financial_entries` (sem migração): resumo (entradas, saídas, saldo, resultado
  cripto), dinheiro por mês e por categoria, cripto por mês e por ativo (vendas,
  custo e resultado realizado) e posições atuais como referência
- O botão **PDF** chama `window.print()`; `app/globals.css` esconde tudo menos
  `#relatorio` na impressão, reduz a base para 14px (tipografia e espaçamentos
  em rem encolhem juntos), força fundo branco/texto escuro e margem de 12mm.
  Aviso fixo: relatório informativo, não substitui a apuração oficial nem
  contador
- Entrada pela sidebar, pelo cabeçalho da Carteira e por Conta (mobile); a página não tem ação de
  escrita

## Análise de mercado

- A geração roda na edge function `supabase/functions/analises` (Deno), que
  cruza as posições com `market_chart` de 30 dias (variação 7/30d, RSI, faixa)
  e pede ao DeepSeek cenários e sugestões em JSON. No modo usuário há cooldown
  de 5 min (HTTP 429) e limite de 24 análises por dia (`analises_uso`; só a
  service role acessa); o cron não consome esse limite
- A mesma análise também cobre o **dinheiro**: a função lê `financial_entries`
  e calcula mês atual/anterior, economia, top categorias e saldo por conta
  (transferências não entram no fluxo); a IA devolve `dinheiro` com resumo,
  `saude` (boa/atencao/critica), alertas e sugestões. O JSON fica dentro da
  mesma coluna `analise` (sem migração). Usuário só com dinheiro também gera
  análise (`ativos: []`), e o cron une `lancamentos` + `financial_entries`
- A seção **Dinheiro** aparece em `/analysis` quando existe o bloco `dinheiro`
  (números, destaques, maiores saídas, alertas e sugestões) e a Home mostra uma
  linha compacta no card “Dicas do assistente” (saúde + resumo)
- Layout da página: faixa de números no topo (cripto hoje, não realizado, risco
  e dinheiro do mês), **Panorama** com resumo + destaques + alertas em lista,
  **Ativos** com filtro por sugestão e ordenação (peso/resultado/30 dias) e
  “Números e cenários” recolhido em `<details>` (à vista ficam sugestão, valor,
  resultado e motivo), **Dinheiro** em duas colunas no desktop.
  O aviso legal é nota de rodapé, fora da navegação lateral
- Os **destaques** são calculados na função (nunca pela IA): no dinheiro, maior
  categoria, categoria que mais cresceu, variação de entradas/saídas vs mês
  anterior, economia, média diária, maior saída e conta negativa; na cripto,
  melhor/pior variação em 30 dias, maior posição, resultado não realizado e
  concentração. A tela renderiza com `Valor`/`Money` para respeitar o olho
- A mesma função atende dois modos: o usuário autenticado (JWT) pede a própria
  análise ao abrir/atualizar a tela; o `pg_cron` de hora em hora chama a função
  com o header `x-cron-secret` para atualizar todos os usuários com posições
  (pulando quem já foi atualizado nos últimos 50 min)
- No modo usuário, se a conta tem fator verificado, a função exige `aal2` no
  JWT e responde 403 sem o segundo fator; o cron não é afetado
- A última análise fica em `public.analises_mercado` (uma linha por usuário,
  RLS por `user_id`; script `scripts/analyses.sql`). O front lê a tabela direto
  pelo Supabase, sem passar pela API do Next
- Tela em `/analysis`, com entrada pelo card “Dicas do assistente” na Home
- A Home lê a análise salva e mostra dicas por ativo
  (`components/wallet/AssistantTips.tsx`), reconsultando a tabela a cada
  5 min; acima de 6h o card avisa que está desatualizada e o CTA vira
  “Atualizar”
- Quando a análise muda com a Home aberta, um Dialog mostra o resumo novo
  (risco, resumo e alertas) com “Ver análise”, sem abrir na primeira carga e
  esperando o modal de preços fechar para não empilhar
- O agendamento fica em `scripts/analyses-cron.sql`. As URLs ficam em
  `public.app_config`; a chave DeepSeek e os segredos de cron ficam no Vault
  (`vault.secrets`), lidos pela função SQL e pela Edge Function via
  `get_app_secret` (service role)
- O texto é educativo e deve sempre deixar claro que **não é recomendação de
  investimento**; nunca prometer retorno

## Assistente (chat)

- `POST /api/chat` recebe `{ hoje, imagens?, messages, resumo? }` (até 4
  imagens por mensagem) e responde em **SSE** (`text/event-stream`) com eventos
  `etapa`, `delta`, `fim` e `erro`; o `fim` traz `{ resposta, mudou, ui? }`
- A confirmação de card (`{ confirmacao }`) continua em JSON
- `GET /api/chat` devolve o uso do usuário (hora/dia/imagens) para o contador
- Ferramentas: `registrar_compra`, `registrar_venda`, `registrar_ganho`,
  `registrar_movimentacao` (entrada/saída/transferência de dinheiro),
  `atualizar_precos`, `consultar_preco`, `consultar_carteira`,
  `propor_lancamento`, `fora_do_escopo`
- `ui` é uma lista de blocos tipados (`carteira`, `cotacoes`, `lancamento`,
  `movimentacao`) definidos em `lib/chat-blocks.ts`; `lancamento` e
  `movimentacao` incluem `id` para desfazer (tabela `lancamentos` ou
  `financial_entries`)
- `consultar_carteira` também devolve o dinheiro em conta (entradas − saídas),
  `saldo_por_conta`, `transferencias_recentes` e `patrimonio_total`
  (cripto + dinheiro); aceita `mes` (AAAA-MM) para o recorte mensal. O dinheiro
  é exibido no card da carteira; compra/venda de cripto nunca vira movimentação
  de dinheiro
- **Nunca** renderize HTML/markup gerado pelo modelo (`dangerouslySetInnerHTML`
  é proibido); Markdown leve vai por `components/ui/rich-text.tsx`
- O `ui` não volta para o modelo; o histórico enviado à IA é só
  `{ role, content }`
- Estado, streaming, retry, cancelamento e edição vêm do assistant-ui
  (`useLocalRuntime` + `ChatModelAdapter`) em `components/chat` e
  `lib/chat-runtime.ts`; o `components/chat/Chat.tsx` é só o shell (header, uso,
  três modos) e é carregado sob demanda pelo `AppShell`
- `lib/chat-store.ts` é o histórico em localStorage
  (`mywallet:chat:v2:<uid>`, últimas 60 mensagens, sem a etapa transitória),
  com migração automática da chave antiga; imagens viram miniaturas locais
  (até 16 e ~1,5 MB no total, com descarte das mais antigas sob cota)
- Blocos de UI do modelo continuam em `lib/chat-blocks.ts` e são renderizados
  como `data` parts (`name: 'ui'`) pelo `ChatBlocks`, fora da bolha
- Confirmação/cancelamento de lançamento viajam em `metadata.custom` da
  mensagem, não como tool call; a resposta confirmada marca
  `custom.confirmacao` e esconde "Regenerar" para não duplicar o lançamento
- Anexos usam o `AttachmentAdapter` (compressão em `lib/image.ts`, aceita
  qualquer arquivo e valida imagem com toast; até 4 imagens por mensagem);
  ditado usa `WebSpeechDictationAdapter` (`pt-BR`)
- O `Thread` é source-owned em `components/chat`, com tokens BoardUI; o texto do
  assistente usa `components/ui/rich-text.tsx`
- Ao ler comprovante, o assistente pergunta a plataforma quando o nome não está
  legível ou é ambíguo, em vez de propor o lançamento
- Quando uma resposta traz vários cards de confirmação, aparece “Confirmar
  todos”/“Cancelar todos”; a confirmação roda em sequência e uma falha não
  impede as outras, com o resultado por card
- O uso de imagens é contado por imagem em `uso_assistente.imagens`; rode
  `scripts/assistant-usage.sql` antes de publicar a rota que usa `p_imagens`

## Navegação

- Rotas autenticadas renderizam dentro de `AppShell` (`components/shell/app-shell.tsx`):
  sidebar no desktop e barra inferior no mobile
- No desktop a sidebar tem Início (`/`), Carteira (`/wallet`), Análises
  (`/analysis`), Assistente, Relatório anual, o item admin Usuários e o bloco de conta no rodapé;
  Conta (`/account`) não é item do menu lateral. No mobile a barra inferior tem
  Início, Carteira, “+”, Análises e Conta (o ícone do “+” fica maior e o rótulo
  menor). O “+” abre `/new` no assunto da tela atual (`newEntryHref`): cripto a
  partir da aba Cripto, dinheiro no resto
- Finanças não é item de menu: é a aba `Dinheiro` da Carteira, em
  `/wallet?tab=money`; `/finance` redireciona para lá
- Ativos e Lançamentos não são itens de menu: são seções da aba `Cripto`
- `/account` tem quatro seções: Contas (com sessão e, no mobile, o relatório
  anual), Perfil e segurança, Preferências (aparência e alertas) e
  Administração; os `?secao=` antigos caem na seção que os absorveu
- No desktop, a sidebar abre em 272px e pode ser arrastada entre 216px e 360px
  (teto de 40% da viewport) pela alça da borda direita; duplo clique na alça
  restaura 272px, setas ←/→ ajustam 16px (Shift: 48px) e Home/End vão aos
  limites. O botão na borda entre conteúdo e menu recolhe para um trilho de
  80px com tooltips, mantendo navegação, novo lançamento e troca de conta
- O modo **flutuante** é o padrão do desktop, ligado por
  `data-sidebar-floating` no `<html>` (remova o atributo para voltar ao modo
  colado; sem UI e sem persistência). Com ele a sidebar vira um cartão com
  10px de respiro, raio de 18px, borda completa e sombra por tema; o
  `app/globals.css` também recua o conteúdo, a alça de arraste e o botão de
  recolher, sempre somando o gutter a `--sb-w`. Tokens: `--sb-gutter`,
  `--sb-radius` e `--sb-shadow`
- A preferência fica em `mywallet:sidebar` (`{ largura, recolhida }`), é do
  dispositivo, como tema e densidade, e o script inline do `app/layout.tsx`
  aplica antes do primeiro paint; `--sb-w` governa a largura do `aside` e o
  `padding-left` do conteúdo. Antes da hidratação, um estado recolhido esconde
  o conteúdo da sidebar para ele não vazar do trilho
- Durante o arraste, `Esc` cancela e restaura a largura anterior. Estreitar a
  janela reaplica o teto de 40% só na exibição; a largura salva não é
  sobrescrita e volta ao normal quando a janela cresce
- No mobile o Assistente abre pelo ícone do `PageHeader` (fora dos formulários,
  com `assistant={false}`); não há botão flutuante, que cobria valores das
  listas. Em `/assistant` ele abre em tela cheia
- “Ver carteira” nos cards do assistente vai para `/wallet`; “Novo lançamento”
  abre `/new`; ambos fecham o painel flutuante ao navegar. Ao salvar um
  lançamento a navegação vai para `/wallet`; cancelar volta para a origem em
  `from` (allowlist em `lib/return-to.ts`; padrão `/`). Em `/assistant` a navegação
  é normal
- No mobile, apenas o fluxo de lançamento (`/new`, `/edit/[id]`,
  `/finance/new`, `/finance/edit/[id]`) abre em **overlay de tela cheia sobre
  o menu**, com botão de voltar; o cabeçalho rola junto com o conteúdo (não fica
  preso) e a barra fixa de salvar some enquanto o teclado está aberto, para o
  formulário usar o viewport visível. O campo focado é centralizado na área que
  rola quando o teclado encolhe a tela, então campos no fim do formulário não
  ficam atrás do teclado. O menu reaparece ao voltar. As demais telas
  (Análises, Detalhes) mantêm a barra inferior visível
- Em `/details`, voltar retorna à origem em `from` (padrão `/wallet`),
  preservando a aba; o item Carteira continua ativo em `/details` e nas rotas
  iniciadas em `/wallet`
- Trocar entre Cripto e Dinheiro usa `router.push`: o voltar do navegador
  desfaz a troca de aba antes de sair da Carteira
- Dialogs (filtros, exclusão) viram **bottom sheets** no mobile
- `/reset-password` fica **fora** do shell autenticado
- `/accounts` existe apenas **deslogada**: é o seletor de contas no estilo Google
  (marca, lista de contas salvas com “Entrar” e “Remover”, “Adicionar conta” e
  “Ir para o login”). Com sessão ativa ou sem contas salvas, redireciona para `/`.
  `/add-account` também redireciona para `/`
- O bloco de conta no rodapé da sidebar abre o Dialog “Contas” com troca
  instantânea; **dois cliques** alternam para a próxima conta salva (com uma só,
  mostra um toast). O diálogo mantém “Minha conta” e “Adicionar conta” (formulário
  inline, sem deslogar) e não tem mais “Gerenciar contas”. No mobile, o item
  **Conta** da barra inferior mostra as iniciais no lugar do ícone e o **toque
  duplo** alterna entre as contas (o toque simples abre `/account` após 250 ms). O
  header mobile não tem avatar de conta
- A seção “Contas” de `/account` mantém o cartão da conta atual, o contador e a
  lista “Trocar conta” (caminho de troca no mobile), além de “Adicionar conta”
  inline; “Sair” da conta ativa continua em **Conta → Contas**
- Item “Usuários” na sidebar (só admin) e seção “Administração” em Minha conta
  (mobile) levam a `/users`
- Até 5 contas salvas por navegador; a troca é instantânea e remonta o conteúdo
  autenticado por `uid` (`AppShell`)
- `/new` é página própria (sem modal); `/finance/new` redireciona para ela
- Pull-to-refresh no conteúdo autenticado: `PullToRefresh` dispara as rotinas
  registradas em `lib/refresh.ts`; `useWalletData` e `useFinancialEntries`
  registram a própria recarga e a Home também registra a atualização dos preços
  em destaque. Chat e diálogos são ignorados via `data-no-ptr`

## Atalhos de teclado

- Fonte única em `lib/shortcuts.ts`; o handler e o modal de ajuda saem do mesmo
  registro (`components/shell/shortcuts-provider.tsx`, montado no `AppShell`)
- `?` abre a lista; sequências `g` + `i`/`c`/`f`/`a`/`p` navegam (início,
  carteira, dinheiro, análises, conta); `n` novo lançamento, no assunto da
  tela atual; `a` assistente; `t` tema; `v` mostrar/ocultar valores
- Ignorados em campos de texto, com diálogo aberto, com Ctrl/⌘/Alt e com o
  chat ou o diálogo de contas abertos
- A sequência `g` expira em 1,5 s; não use letras soltas que conflitem com
  edição de texto

## Conexão

- `components/shell/connection.tsx` escuta `online`/`offline`: mostra um aviso fixo
  enquanto offline, um toast ao reconectar e chama `refreshData()` para
  recarregar a tela atual

## Tema

- Preferência em `localStorage` (`mywallet:tema`): `light`, `dark` ou `system`
- `lib/theme.ts` resolve/aplica no `<html>`; o script inicial em `app/layout.tsx`
  evita flash e `components/shell/theme-provider.tsx` acompanha o sistema e outras abas
- Controle `ThemeControl` aparece em **Conta → Preferências**; as telas de acesso (login e seletor de contas) não mostram o seletor de tema.

## Autenticação

- Login por e-mail/senha, por passkey e segundo fator TOTP opcional
- O passkey usa o RP ID `mywallet-duducp.vercel.app`; no outro domínio e no
  localhost ele falha e o login por senha continua funcionando
- O gate de AAL fica em `components/shell/shell-gate.tsx`: sessão em `aal1` com
  `nextLevel = aal2` renderiza `components/auth/TwoFactorCheck.tsx` no lugar do app;
  se o nível não puder ser lido, mostra uma tela de erro com “Tentar de novo”
- `lib/mfa.ts` e `lib/passkeys.ts` isolam o SDK; passkey e códigos de
  recuperação usam APIs experimentais (`auth.experimental` em `lib/supabase.ts`)
- Segundo fator é obrigatório depois de ativado, mas opcional por usuário;
  só um fator TOTP por conta
- Ao ativar o TOTP, o app mostra 10 códigos de recuperação uma única vez, num
  diálogo que não fecha por X, backdrop ou Esc até a pessoa confirmar que salvou
- Na tela de 2FA, “Usar código de recuperação” sobe a sessão para AAL2 e permite
  remover o autenticador perdido em Conta → Perfil e segurança; gerar novos
  códigos invalida o conjunto anterior
- Se o projeto não expuser `mfa.recoveryCodes`, a UI avisa e a recuperação é
  manual pelo dashboard do Supabase
- `components/auth/TotpSecurity.tsx` e `components/auth/PasskeySecurity.tsx` ficam na
  seção “Perfil e segurança” de `/account`
- `scripts/mfa-rls.sql` cria `public.mfa_ativo()`/`public.mfa_ok()` e
  políticas RLS **restritivas** em `lancamentos`, `analises_mercado` e
  `uso_assistente`, exigindo `aal2` de quem tem fator verificado.
  `precos_mercado` e `app_config` ficam de fora
- O dashboard precisa de passkey habilitado (Authentication → Passkeys) com o
  RP ID `mywallet-duducp.vercel.app`
- Cadastros novos nascem **pendentes** em `public.usuarios` (trigger em
  `auth.users`); o `ShellGate` mostra a tela de espera até a aprovação
- O super usuário é uma flag `admin` na tabela (definida por
  `scripts/users.sql`, hoje `duducp2013@gmail.com`); não há promoção pela UI
- `/users` (só admin) lista, aprova, rejeita e revoga acessos via RPC
  `definir_status_usuario`; a própria conta e outros admins não podem ser
  revogados
- O cadastro pede nome e sobrenome, enviados no metadata do `signUp`
- Nome/sobrenome podem ser alterados em **Conta → Perfil e segurança**; `auth.updateUser`
  grava no metadata e o trigger sincroniza `public.usuarios` (a lista admin)
- Políticas restritivas em `lancamentos`, `analises_mercado` e
  `uso_assistente` exigem `usuario_aprovado()`; `/api/chat` e a análise
  retornam 403 para pendentes
- Se a tabela `usuarios` ainda não existir, o app libera (fallback) e
  `/users` avisa para rodar `scripts/users.sql`

## Privacidade de valores

- O “olho” no `PageHeader` e no header do chat alterna
  `mywallet:valores-ocultos` (preferência do dispositivo, `lib/privacy.tsx`)
- Esconde **somente dados do usuário**: saldos/quantidades em posse, patrimônio,
  investido, valor atual, preço médio, custo, valor/quantidade de lançamento,
  lucro/realizado, resultado de venda, impacto e peso na carteira e percentuais
  de desempenho
- **Não** esconde dados de mercado: cotação/preço atual, preço anterior/novo,
  variações de preço, RSI, suporte/resistência, confiança e ticker
- Use `useValues()` (`v.brl`/`v.qtd`/`v.pct` para usuário,
  `v.marketBrl`/`v.marketPct` para mercado) e os componentes `Money`,
  `Delta`, `DeltaPill` ou `Valor` (`components/ui/masked-value.tsx`)
- `Valor` (e os componentes de valor) revelam o número enquanto o usuário
  **segura** o valor com ponteiro/toque (250 ms, botão primário, cancela ao
  rolar); soltar volta a mascarar. Valores não entram na ordem de tabulação: o
  olho geral é o caminho de teclado/leitor de tela
- Cores de lucro/prejuízo ficam neutras enquanto oculto; inputs de formulário e
  texto livre do chat não são mascarados
- `<option>` nativo e a faixa de cotações não têm “segurar para ver”

## PWA

- `app/manifest.ts` descreve o app instalável (`display: standalone`)
- Ícones em `public/icons/` e `app/icon.png` / `app/apple-icon.png`
- `app/sw.js/route.ts` gera o service worker com a versão do build no corpo;
  a resposta usa `no-store`, então cada deploy muda o script e dispara update
- `components/shell/pwa-register.tsx` registra o worker, verifica atualizações ao
  voltar o foco e mostra o toast “Nova versão disponível” com ação “Atualizar”
  (o worker só ativa quando o usuário confirma). Ao confirmar, o app pede
  `skipWaiting` ao waiting, recarrega no `controllerchange` e, se a ativação
  não concluir, retoma sem repetir o toast por 60 s — nunca recarrega no braço
  com o worker ainda esperando (isso fazia o aviso voltar em loop)

## CoinGecko

- Todas as chamadas do app passam por `lib/coingecko.ts` (server-only)
- Componentes de cliente usam `/api/coingecko/prices`,
  `/api/coingecko/search` e `/api/coingecko/market-chart`; não chame
  `api.coingecko.com` no browser
- `/api/coingecko/market-chart?id=&dias=` aceita 1, 7, 30, 90 ou 365 dias,
  exige Bearer do Supabase e cacheia a série por 10 min na instância. É a única
  fonte do gráfico de patrimônio e das sparklines; falha vira estado vazio, sem
  simular histórico
- A chave é opcional: sem ela, as chamadas seguem sem header
- A CoinGecko não valida a chave em `/simple/price` (só em `/ping`)
- Preços globais ficam em `public.precos_mercado` e são atualizados a cada
  5 min pela Edge Function `supabase/functions/precos` via `pg_cron` + `pg_net`
  (`solicitar_precos_edge()`; script em `scripts/prices-cron.sql`).
  O app usa **somente** essa fonte; não há mais cotação manual nem funções
  SQL antigas de preço (foram removidas).
- Não há botão de atualização de preços na interface. A ferramenta
  `atualizar_precos` do assistente e o salvamento de um ativo sem cotação
  chamam `lib/prices.ts`, que faz `POST` na função com o JWT do usuário
- A função resolve o `coingecko_id` de símbolos novos (via `MOEDAS` ou busca na
  CoinGecko), grava o preço e completa `lancamentos.coingecko_id` quando estava
  nulo; o modo cron atualiza todos os ativos conhecidos
- Ativos sem preço em `precos_mercado` (sem `coingecko_id` reconhecido) ficam
  com “-” até a função conseguir resolver o identificador
- A Home mostra a data/hora de `precos_mercado.atualizado_em` mais recente:
  “Atualizado às hh:mm” quando é de hoje, senão “Atualizado dd/mm hh:mm”
- Os preços em destaque da faixa também são revalidados quando `versao` muda
  (realtime/60 s/foco), com folga de 30 s entre chamadas à CoinGecko
- Alertas de preço ficam na Home: o **toast** é o padrão e pode ser trocado por
  **modal** ou **desativado** em **Conta → Preferências** (a preferência
  fica no `localStorage`, `mywallet:alertas-precos`, e é do dispositivo). No modo
  toast, um aviso curto abre o resumo ao tocar em “Ver”; no modal, o resumo abre
  sozinho. Desativado não mostra aviso nenhum, mas as cotações continuam
  atualizando em segundo plano e os resumos seguem no histórico do ícone de
  gráfico no cabeçalho
- O silêncio é por sessão (`sessionStorage`, `mywallet:silenciar-precos`), com
  30 min / 1 h / 4 h / 24 h; enquanto silenciado nenhum alerta aparece, mas os
  resumos continuam disponíveis no histórico do modal. O header mostra um sino
  cortado para reativar

## Segurança

- RLS é obrigatório em todas as tabelas; o app sempre filtra por `user_id`/RLS
- A aprovação de cadastro é garantida por políticas RLS **restritivas**
  (`usuario_aprovado()`) em `lancamentos`, `analises_mercado`,
  `financial_entries` e `uso_assistente`; não dependa só da tela de espera
- `scripts/finance.sql` também aplica a restritiva `requires_mfa` em
  `financial_entries`; rode-o depois de `scripts/users.sql` e
  `scripts/mfa-rls.sql`, que criam as funções usadas pelas políticas
- Nunca permita update direto de `usuarios.status`/`admin` pelo cliente: use a
  RPC `definir_status_usuario` e mantenha o `revoke` de insert/update/delete
- Rode `scripts/users.sql` no Supabase antes do deploy que ativa o gate
- Funções de cron (`public.solicitar_analises`, `public.solicitar_precos_edge`)
  são `SECURITY DEFINER`: o `execute` fica revogado de `public`, `anon` e
  `authenticated` (só o dono/postgres executa). Nunca remova esse revoke
- Edge Functions `analises` e `precos` rodam com `verify_jwt: false`, mas fazem
  a própria autenticação (JWT do usuário ou `x-cron-secret`); não as torne
  públicas sem auth
- Segredos (DeepSeek/cron) ficam no Vault, criptografados; a RPC
  `get_app_secret` é `SECURITY DEFINER` e só a service role executa.
  `public.app_config` guarda apenas URLs (não secretas)
- As rotas `/api/coingecko/*` exigem Bearer do Supabase, cadastro aprovado
  (`hasAccess`, cache de 60 s por instância) e aplicam um limite
  básico por usuário; o cliente usa `fetchComSessao` (`lib/api.ts`)
- O limite do assistente é a RPC atômica `registrar_uso_assistente`
  (`scripts/assistant-usage.sql`): advisory lock por usuário + limites de
  40/h, 200/dia e 15 imagens/h
- `middleware.ts` gera um nonce por requisição e monta o CSP
  (`script-src` com nonce + `strict-dynamic`); o layout injeta o nonce no
  script de tema. `next.config.mjs` mantém HSTS, nosniff, referrer e
  permissions policy. Se adicionar um domínio externo no cliente, ajuste
  `connect-src`/`img-src` no middleware

- Nunca commite `.env`, tokens ou chaves
- As contas salvas ficam em `mywallet:contas:v1` (localStorage) com
  `access_token`/`refresh_token`, nunca senhas; o limite é 5 contas. O
  `AccountsProvider` (`lib/accounts.tsx`) regrava a conta ativa em
  `SIGNED_IN`/`TOKEN_REFRESHED` para não reaproveitar um refresh token
  rotacionado. “Sair” da conta ativa revoga a sessão e remove a conta; em
  `/accounts`, “Remover” apenas esquece os tokens locais neste navegador, sem
  revogar outros aparelhos. O destino após sair vem de `destinationAfterSignOut`
  (`lib/accounts.tsx`): `/accounts` se restarem outras contas salvas, senão `/`
- Não use `service_role` no cliente
- Não exponha dados de um usuário para outro: sempre filtrar por `user_id`/RLS
- Não remova as proteções de SSO da Vercel sem pedido explícito

## Workflow para features não triviais

- Há specs e planos em `docs/superpowers/specs/` e `docs/superpowers/plans/`
- Para mudanças maiores, registre o design/plano antes de implementar
- Verifique com `tsc` + `build` e teste manual das rotas afetadas antes do push
- O projeto não tem testes automatizados; não invente um framework sem alinhar

<!-- boardui:rules:start -->
# BoardUI design rules

This project uses BoardUI (React + Tailwind CSS v4, source-owned components under `components/`). These rules always apply when writing UI code. MCP tools are on demand; these rules are not optional context.

## Components first

- Before hand-building any UI element, check for an installed BoardUI component under `components/base/` and `components/application/`, and prefer it.
- Missing a component? Install it (BoardUI MCP `install_components`, or `npx boardui@latest add <name>`) instead of writing a lookalike.
- Import through the `@/` alias, e.g. `import { Button } from "@/components/base/buttons/button"`.

## Color: semantic tokens only

- Never use raw palette classes (`text-gray-500`, `bg-white`, `border-neutral-200`) or hex/oklch literals. Every color rides a BoardUI semantic token, which also makes dark mode automatic.
- Text: `text-text-primary`, `text-text-secondary`, `text-text-tertiary`, `text-text-placeholder`, errors `text-text-error-primary`.
- Surfaces: `bg-background-primary-default`, `bg-background-secondary-default` / `-hover`, `bg-background-tertiary-default`, page ground `bg-background-full`.
- Borders: `border-border-button-default` / `-hover`, hairlines `border-separator-border`, tables `border-border-table`, errors `border-border-error-default`.
- Icons: `text-foreground-icon-primary` through `text-foreground-icon-quaternary`.
- Charts: the `chart-1` … `chart-5` tokens (plus `-active` variants). CTAs and selection states: the `accent-50` … `accent-950` ramp.
- Dark mode flips tokens via the `.dark` class on `<html>`. Do not write `dark:` overrides with raw colors; if a token pair looks wrong in dark mode, pick a different token, not a literal.

## Typography: composite utilities only

- Use BoardUI's composite type utilities: `text-title-1-medium`, `text-title-2-medium`, `text-title-3-semibold`, `text-headline-medium`, `text-body-medium`, `text-body-regular`, `text-body-2-*`, `text-caption-1-semibold`, and friends. Each sets size, weight, line-height, and letter-spacing together.
- Never rebuild type by stacking `text-sm font-medium leading-5`; if a style seems missing, look in `styles/typography.css` before inventing one.

## Spacing and shape

- Stay on Tailwind's spacing scale (`gap-2`, `p-4`, `mt-6`); prefer flex/grid `gap` over per-child margins. Arbitrary values (`p-[13px]`) only when matching an existing BoardUI component exactly.
- Cards and panels: `rounded-3xl` with `border-border-button-default`. Inputs and menu rows: `rounded-md` to `rounded-xl`. Pills: `rounded-full`.

## Mechanics

- Direction: wrap the app (or a mixed-language region) in `DirectionProvider` from `@/components/foundations/direction/direction`, with an explicit BCP 47 `locale` (`ar`, `he`, `en-US`, `zh-CN`). Set matching `lang` and `dir` on `<html>` for full-app RTL. CSS `dir` alone does not configure React Aria keyboard navigation or portal placement. Use `useDirection()` for custom interactions and put its value on custom portal roots.
- Use logical styles: `ms`/`me`, `ps`/`pe`, `start`/`end`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s`/`rounded-e`, and inline logical CSS properties. Mirror navigation/disclosure glyphs and horizontal drawer motion in RTL. Preserve physical coordinates for measured geometry, charts, canvas, and decorative art. Keep code, OTP digits, email addresses and URLs in explicit LTR regions; isolate mixed text with `<bdi>` or `dir="auto"`. Translating labels and formatting application data is separate from layout direction. See https://www.boardui.com/rtl.

- Internal vertical scroll regions must soften the top edge with a progressive blur and surface fade once scrolled, rather than sharply clipping content. Keep headers outside the scroll region. Use a stationary, `pointer-events-none`, `aria-hidden` overlay in a relative wrapper: a 24px masked 1px backdrop blur, a 16px masked 4px backdrop blur, and a gradient from the enclosing semantic surface token to transparent. Ramp each layer's opacity from 0 to 1 over the first 24px of scrolling; keep it invisible at scrollTop 0. Apply opacity to the individual layers, never the overlay parent (a translucent parent creates a backdrop root and can break blur at normal browser zoom). Verify top/reset, overflow, light/dark mode, and 100% zoom; preserve keyboard scrolling and do not blur the whole content area. The `scroll-fade` registry item ships this recipe as `ScrollFade` + `useScrollFade` (`@/components/foundations/scroll-fade/scroll-fade`); reuse it rather than rebuilding the layers.

- Merge classes with `cx()` from `@/utils/cx` (tailwind-merge aware of BoardUI's composite text styles). No string concatenation, no plain `clsx`.
- Icons come from `@remixicon/react`, passed as component references (`leadingIcon={RiAddLine}`), not rendered elements.
- Form components build on `react-aria-components`; extend the installed BoardUI form components rather than raw `<input>`/`<select>`.
- Focus states: `outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring`.

When unsure about a token, a component's API, or working example code, ask the BoardUI MCP server: `get_theme`, `get_component`, `get_usage_examples`.
<!-- boardui:rules:end -->
