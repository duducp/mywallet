# Ocultar valores na tela — design

Data: 2026-11-27
Status: aprovado (design)

## Objetivo

Dar ao usuário um controle de privacidade (“olho”) que esconde os números
sensíveis do app — patrimônio, investido, lucro, saldos, quantidades e
percentuais — em todas as telas, sem esconder rótulos, ativos, plataformas,
datas ou a conversa em texto livre.

O caso de uso é olhar a carteira em público ou compartilhar a tela sem expor
posição e desempenho.

## Decisões

- **Alcance global**: um único estado esconde valores na Carteira, Lançamentos,
  Análises, Conta (o que houver), ticker, dialogs e cards do chat.
- **O que mascara**: moeda (`brl`), quantidade (`fmtQtd`) e percentuais.
  Contagens e limites (“5 ativos”, “3/200”) continuam visíveis.
- **Como mascara**: pontos (`R$ ••••••`, `••••`, `••••%`), não blur. O valor
  real sai do DOM; print, zoom e leitor de tela não vazam o número.
- **Controle**: botão de olho no `PageHeader` de todas as telas autenticadas e
  no header do `Chat`, com o mesmo estado.
- **Preferência do dispositivo**: `localStorage` (`mywallet:valores-ocultos`),
  como o tema. Não vai para o Supabase.
- **Padrão**: visível (olho aberto).
- **Formulário fica visível**: inputs de `FormLancamento` continuam mostrando o
  que está sendo digitado.
- **Chat**: mascara apenas os cards estruturados (`ChatBlocos`); o texto livre
  das mensagens continua legível.
- **Sem “segurar para espiar”**: só o toggle, para evitar vazamento acidental.

## Arquitetura

### `lib/privacidade.tsx`

Arquivo client-only com:

- `PrivacidadeProvider`: estado `oculto`, inicializado de
  `localStorage.getItem('mywallet:valores-ocultos') === '1'`; `alternar()`
  grava a preferência; listener de `storage` sincroniza outras abas.
- `usePrivacidade(): { oculto, alternar }`.
- `useValores(): { oculto, brl, qtd, pct }`, com formatadores que recebem os
  valores crus e devolvem string mascarada ou formatada:

| Formatador | Visível | Oculto |
|---|---|---|
| `brl(1234.5)` | `R$ 1.234,50` | `R$ ••••••` |
| `qtd(0.0421)` | `0,0421` | `••••` |
| `pct(12.4)` | `+12,40%` | `••••%` |
| `null` | `-` | `-` |

Os formatadores de exibição reutilizam `brl` (`lib/supabase.ts`) e
`fmtQtd` (`lib/util.ts`) quando visíveis, para não duplicar formatação.

### Onde monta

`PrivacidadeProvider` dentro do `AppShell`, depois da checagem de sessão
(`ShellGate`). O shell é client-only, então a primeira renderização já lê o
`localStorage` e nasce mascarada — sem flash de valores.

### Controle

- `components/ui/privacidade-botao.tsx`: `IconeBotao` com
  `EyeLinear`/`EyeClosedLinear`, `aria-label` “Ocultar valores”/“Mostrar
  valores”, `aria-pressed` e `focus-visible:ring-border-focus-ring`.
- `components/ui/page-header.tsx`: novo prop `privacidade` (padrão `true`)
  renderiza o botão na área de ações; telas que passam `acoes` continuam
  funcionando (o botão entra antes das ações).
- `components/Chat.tsx`: o botão entra no `Topo`, ao lado de “Nova conversa” e
  fechar, cobrindo painel, flutuante e `/assistente`.

## Cobertura

Arquivos que exibem valores e passam a usar `useValores()`:

- `components/Painel.tsx`: patrimônio, cards (`Stat`, `Money`), tabelas de
  lançamentos e posições, dialogs de atualização de preço, histórico de
  resumos, detalhes de lançamento.
- `components/TickerPrecos.tsx`: preços da faixa rolante.
- `components/DicasAnalise.tsx`: números das dicas.
- `app/analise/page.tsx`: RSI, variações e faixas.
- `components/ChatBlocos.tsx`: cards `carteira`, `cotacoes`, `lancamento` e
  `confirmacao`.
- `components/ui/money.tsx`: `Money`, `Delta`, `DeltaPill` passam a consultar
  o contexto.

Ficam de fora: `components/FormLancamento.tsx` (inputs), o texto das mensagens
do chat e qualquer número que não seja financeiro (contagens, limites de uso,
datas, IDs).

## Comportamento

- **Cor neutra quando oculto**: `Money`/`Delta`/`DeltaPill` perdem o
  verde/vermelho enquanto o olho está fechado; caso contrário a cor revelaria
  lucro/prejuízo.
- **Tooltips e `title`**: valores exibidos em `title` também usam o formatador
  mascarado.
- **Acessibilidade**: componentes mascarados expõem
  `aria-label="Valor oculto"`; o botão anuncia o estado via `aria-pressed`.
- **Cópia**: copiar um valor mascarado copia `••••`; o “Copiar” do assistente
  copia o texto original da resposta, que pode conter números (limite aceito).
- **Sincronização**: mudar em uma aba reflete nas outras via `storage`.
- **Sem mudança de dados**: cálculos, ordenação de tabelas, requisições e
  persistência continuam usando números reais. Nada novo vai ao Supabase.

## Fora de escopo

- Mascarar números dentro de texto livre (conversa, descrições).
- Mascarar inputs do formulário.
- Preferência por usuário/dispositivo sincronizada na nuvem.
- “Segurar para espiar” ou revelação por hover.
- Exportação/print com valores reais.

## Verificação

- `npx tsc --noEmit` e `npm run build` (build é a verificação principal do
  projeto; não há testes automatizados).
- Grep de cobertura: nenhum uso de exibição de `brl(`/`fmtQtd(` sobra fora de
  `lib/privacidade.tsx` e dos inputs do formulário; percentuais não usam
  `toFixed` direto em JSX.
- Checklist manual:
  - Carteira: patrimônio, cards, tabelas, dialogs, ticker e dicas
  - Lançamentos, Analista (`/analise`) e Conta
  - Chat: painel, flutuante e `/assistente`; cards mascarados e texto legível
  - alternar em uma tela, navegar e conferir que continua oculto
  - recarregar (preferência lembrada) e abrir duas abas (sincroniza)
  - tema claro/escuro, mobile, leitor de tela e print
  - formulário de lançamento continua editável com valores visíveis

## Riscos

- **Ponto esquecido**: algum valor em JSX que não passe pelo formatador.
  Mitigação: grep + varredura visual das seis telas no checklist.
- **Cor revelando o sinal**: resolvido com cor neutra no estado oculto.
- **Flash inicial**: resolvido montando o provider dentro do shell autenticado,
  que só renderiza no cliente.
- **Formulário**: decisão explícita de manter visível; se o usuário quiser
  ocultar também, vira um segundo incremento.
