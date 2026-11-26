# Melhorias do assistente — design

Data: 2026-11-26
Status: aprovado (design)

## Objetivo

Reduzir a duplicação entre texto e cards, transformar perguntas em ações,
enriquecer o card de carteira e melhorar a UX básica do chat — sem streaming e
sem persistência de conversa.

## 1. Respostas curtas quando há bloco

- No system prompt (`sistema(hoje)` em `app/api/chat/route.ts`), nova regra:
  quando a resposta acompanha bloco visual, usar no máximo 2 frases, não
  repetir números já exibidos no card e não terminar com pergunta cuja resposta
  seja um botão do card.
- Garantia no servidor: no `POST`, se `blocos.length > 0` e o texto final passar
  de 280 caracteres, cortar nas 2 primeiras frases (função pura
  `resumoCurto(texto)`).

## 2. Ações como botões

- A pergunta "Quer que eu atualize as cotações agora?" deixa de existir por
  causa da regra do prompt; o card já oferece "Atualizar preços".
- `atualizar_precos` passa a retornar `ui: [cotacoes]` com os preços
  atualizados (além do texto curto).
- `atualizar_cotacao` passa a retornar `ui: [cotacoes]` com o símbolo e a nova
  cotação.
- `ChatBlocos` continua com os botões existentes; nenhuma ação nova de servidor.

## 3. Card de carteira com mais dados

`PosicaoBloco` ganha:

```ts
precoMedio: number;
cotacao: number | null;
```

O servidor preenche a partir de `p.medio` e `p.cotacao`.
O card exibe:

- topo: símbolo + plataforma
- destaque: lucro e `lucroPct` (ex.: `-R$ 1.073,44 (-5,66%)`)
- linhas em 2 colunas: Saldo, Valor, Preço médio, Cotação

## 4. UX leve do chat

- `Msg` ganha `hora?: number` (timestamp local). Toda mensagem criada (usuário
  ou assistente) recebe `Date.now()`.
- Abaixo de cada bolha: hora `HH:mm`; nas mensagens do assistente, botão
  "Copiar" (ícone `Copy` → `Check` por 2 s, usando `navigator.clipboard`).
- Scroll: o container `.chat-msgs` ganha `onScroll`; se o usuário não estiver a
  menos de ~80 px do fim, aparece um botão flutuante "Ir para o fim"
  (`ArrowDown`). O auto-scroll só ocorre quando o usuário já está no fim.
- Sem streaming, sem sessionStorage, sem histórico persistido.

## Arquivos

- `app/api/chat/route.ts` — prompt, `resumoCurto`, blocos de atualização,
  mapeamento de `precoMedio`/`cotacao`.
- `lib/chat-blocos.ts` — novos campos.
- `components/ChatBlocos.tsx` — layout do card e `%`.
- `components/Chat.tsx` — hora, copiar, scroll.
- `app/globals.css` — estilos de meta, copiar e botão de fim.

## Erros e limites

- `navigator.clipboard` indisponível: o botão falha silenciosamente
  (`try/catch`), sem quebrar a mensagem.
- Cortar o texto nunca remove blocos nem ações.
- Nenhum HTML do modelo é renderizado.

## Testes

- `npx tsc --noEmit` e `npm run build`.
- Manual:
  - "Como está minha carteira?" → texto de 1–2 frases + card completo + ações.
  - "Preço do BTC" → card de cotação.
  - "Atualize os preços" → card de cotações com os valores atualizados.
  - Copiar resposta mostra feedback.
  - Rolar para cima mostra o botão de ir ao fim; enviar mensagem não força
    scroll se o usuário estiver lendo o histórico.
  - Fora do escopo continua texto curto, sem card.

## Fora de escopo

- Streaming de resposta.
- Persistência da conversa entre navegações.
- Novas ações de escrita no chat além das já existentes.
