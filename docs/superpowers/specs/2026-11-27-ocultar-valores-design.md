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

- **Alcance global**: um único estado esconde os valores do usuário na
  Carteira, Lançamentos, Análises, dialogs e cards do chat.
- **Só dado do usuário**: posição, patrimônio e resultado. Cotação, variação de
  mercado, RSI, suporte/resistência, confiança e ticker **continuam visíveis**.
  Contagens e limites (“5 ativos”, “3/200”) também continuam visíveis.
- **Como mascara**: pontos (`R$ ••••••`, `••••`, `••••%`), não blur. O valor
  real só fica no DOM enquanto segurado ou visível; fora isso o DOM contém a
  máscara de verdade, então print, zoom e leitor de tela não vazam o número.
- **Controle**: botão de olho no `PageHeader` de todas as telas autenticadas e
  no header do `Chat`, com o mesmo estado.
- **Preferência do dispositivo**: `localStorage` (`mywallet:valores-ocultos`),
  como o tema. Não vai para o Supabase.
- **Padrão**: visível (olho aberto).
- **Formulário fica visível**: inputs de `FormLancamento` continuam mostrando o
  que está sendo digitado.
- **Chat**: mascara apenas os cards estruturados (`ChatBlocos`); o texto livre
  das mensagens continua legível.
- **Segurar para espiar**: com o olho fechado, manter pressionado um valor
  revela o número enquanto o toque/clique durar; o toggle de olho continua
  sendo o controle principal para revelar tudo de uma vez.

## Dados do usuário vs mercado

- **Oculta (dado do usuário)**: saldo/quantidade em posse, patrimônio,
  investido, valor atual, preço médio, custo, valor/quantidade de lançamento,
  lucro/prejuízo, realizado, resultado de venda, impacto da atualização no
  valor da carteira, peso na carteira e percentuais de desempenho do usuário.
- **Mantém visível (dado de mercado)**: cotação/preço atual, preço anterior e
  novo da atualização, variações de preço (7/30 dias, ticker, atualização),
  RSI, suporte, resistência, confiança, tendência e a faixa de cotações.
- Na implementação, `useValores()` expõe dois pares: `brl`/`qtd`/`pct`
  (mascaram quando oculto) para dados do usuário, e
  `brlMercado`/`pctMercado` (nunca mascaram) para dados públicos.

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
  `EyeLinear`/`EyeClosedLinear`, `aria-label` dinâmico (“Ocultar valores” no
  estado visível e “Mostrar valores” no oculto) e
  `focus-visible:ring-border-focus-ring`; sem `aria-pressed`, já que o rótulo
  descreve a ação e o ícone mostra o estado.
- `components/ui/page-header.tsx`: novo prop `privacidade` (padrão `true`)
  renderiza o botão na área de ações; telas que passam `acoes` continuam
  funcionando (o botão entra antes das ações).
- `components/Chat.tsx`: o botão entra no `Topo`, ao lado de “Nova conversa” e
  fechar, cobrindo painel, flutuante e `/assistente`.

## Cobertura

Arquivos que exibem valores:

- `components/Painel.tsx`: patrimônio, cards (`Stat`, `Money`), tabelas
  (quantidade, valor, saldo, preço médio, custo, valor atual, lucro/realizado
  e % do usuário), dialogs de atualização (totais e impacto), histórico de
  resumos e detalhes. **Cotação e variação de preço ficam visíveis.**
- `components/TickerPrecos.tsx`: preço e variação de mercado ficam visíveis;
  a variação da posição do usuário usa a máscara (sem gesto de espiar).
- `components/DicasAnalise.tsx`: apenas a quantidade de “25% da posição”
  (dado do usuário); preço atual fica visível.
- `app/analise/page.tsx`: preço médio, peso na carteira, saldo, valor atual e
  resultado do usuário; preço atual, RSI, faixas, variações e confiança ficam
  visíveis.
- `components/FormLancamento.tsx`: saldos e resumos do usuário; cotação e
  inputs ficam visíveis.
- `components/ChatBlocos.tsx`: cards `carteira`, `lancamento` e `confirmacao`
  (dados do usuário); o card `cotacoes` e a cotação ficam visíveis.
- `components/ui/money.tsx`: `Money`, `Delta`, `DeltaPill` passam a consultar
  o contexto (sempre dados do usuário).

Ficam de fora: os inputs do formulário, o texto das mensagens do chat e
qualquer número que não seja dado do usuário (cotações, contagens, limites de
uso, datas, IDs).

## Comportamento

- **Segurar para espiar**: com o olho fechado, pressionar e manter um valor
  por **250 ms** com o botão primário revela o número real; soltar, sair do
  elemento, cancelar o ponteiro, girar a roda ou mover mais de 6 px
  (scroll/swipe) esconde de novo. O gesto é por ponteiro/toque (dois dedos
  podem espiar dois valores), sem estado compartilhado entre valores. Os
  valores não entram na ordem de tabulação: teclado e leitor de tela usam o
  botão de olho global para revelar tudo.
- **Cor neutra quando oculto**: `Money`/`Delta`/`DeltaPill` perdem o
  verde/vermelho enquanto o olho está fechado; caso contrário a cor revelaria
  lucro/prejuízo. A cor também fica neutra enquanto se espia, para não piscar.
- **Tooltips e `title`**: valores exibidos em `title` também usam o formatador
  mascarado.
- **Acessibilidade**: valores mascarados são texto simples (sem
  `role`/`tabIndex`), fora da ordem de tabulação. `Money`/`Delta`/`DeltaPill`
  mantêm um texto `sr-only` (“Valor oculto”/“Percentual oculto”); o botão de
  olho anuncia a ação pelo rótulo dinâmico (“Ocultar valores”/“Mostrar
  valores”), sem `aria-pressed`. O caminho de teclado/leitor de tela é o olho
  global.
- **Cópia**: o texto mascarado não pode ser copiado (`select-none`); o valor
  real só existe no DOM enquanto segurado ou visível. O “Copiar” do assistente
  copia o texto original da resposta, que pode conter números (limite aceito).
- **Sincronização**: mudar em uma aba reflete nas outras via `storage`.
- **Sem mudança de dados**: cálculos, ordenação de tabelas, requisições e
  persistência continuam usando números reais. Nada novo vai ao Supabase.
- **Limitações do gesto**: `<option>` nativo do formulário e a faixa de
  cotações (ticker) não têm “segurar para espiar” — no ticker o gesto
  conflitaria com pausa/arraste. O rótulo “Vender tudo” usa a quantidade
  mascarada sem espiar (é um botão). Leitores de tela e outros usuários de
  tecnologia assistiva revelam pelo botão de olho global; valores nulos ou
  inválidos (`-`) não são mascarados nem capturam o gesto.

## Fora de escopo

- Mascarar números dentro de texto livre (conversa, descrições).
- Mascarar inputs do formulário.
- Preferência por usuário/dispositivo sincronizada na nuvem.
- Revelação por hover.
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
- **Exposição durante o gesto**: enquanto segurado, o valor real fica
  visível/no DOM — janela de shoulder-surfing. Mitigação: espera de 250 ms e
  cancelamento ao rolar/sair do elemento.
- **Flash inicial**: resolvido montando o provider dentro do shell autenticado,
  que só renderiza no cliente.
- **Formulário**: decisão explícita de manter visível; se o usuário quiser
  ocultar também, vira um segundo incremento.
