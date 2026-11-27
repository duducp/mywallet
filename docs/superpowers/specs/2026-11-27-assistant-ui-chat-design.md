# Assistente com assistant-ui — design

Data: 2026-11-27
Status: aprovado (design)

## Objetivo

Substituir o miolo do chat atual pelo assistant-ui (`@assistant-ui/react`),
mantendo `/api/chat` e todos os comportamentos existentes, para ganhar a
mecânica de chat que hoje é escrita à mão: streaming, parada, regeneração,
edição, ramificação, ações por mensagem, anexos, ditado e acessibilidade.

Não é uma reescrita do backend. O assistente (`/api/chat`), as ferramentas, os
blocos de UI, os limites de uso e o contrato de confirmação continuam iguais.

## Decisões

- **Opção A do brainstorm**: troca completa do miolo, com o `Thread` do
  registry do assistant-ui como base, re-estilizado com tokens do BoardUI.
- **Runtime próprio**: `useLocalRuntime` + `ChatModelAdapter`, porque o backend
  fala SSE próprio (`etapa`, `delta`, `fim`, `erro`) e não AI SDK.
- **Shell preservado**: header, contador de uso, nova conversa, fechar/voltar,
  safe-area, `data-no-ptr` e os três modos (painel, flutuante, página) ficam no
  `components/Chat.tsx`.
- **Componentes source-owned**: o `Thread` é copiado para o repositório e
  ajustado, como já fazemos com o BoardUI. Nada de tema shadcn paralelo.
- **Texto com o `TextoRico` atual**: mantém o markdown leve e evita trazer
  `react-markdown` e highlight para o bundle.
- **Confirmação sem human tool**: o card continua sendo `POST { confirmacao }`,
  transportado em `custom` da mensagem. Não mexemos no backend nem usamos
  `unstable_humanToolNames`.
- **Persistência preservada**: histórico em localStorage por usuário, últimas
  60 mensagens, sincronizado entre abas; imagens continuam não persistidas.

## Dependências

Adicionar `@assistant-ui/react` (client-side). Transitivas relevantes: `zod`,
`zustand`, `radix-ui`, `assistant-stream`, `@assistant-ui/core`,
`@assistant-ui/store`, `@assistant-ui/tap`, `react-textarea-autosize`.

Sem domínio externo novo, sem upload: anexos são data URLs, então CSP
(`connect-src`/`img-src`) e `next.config.mjs` ficam intactos.

## Arquitetura

```
components/
  Chat.tsx                    shell: header, uso, nova conversa, 3 modos
  chat/
    runtime-provider.tsx      AssistantRuntimeProvider + useLocalRuntime
    thread.tsx                Thread/Viewport/Messages/Message/Empty
    composer.tsx              composer com anexo, ditado e Parar
    blocos-ui.tsx             data parts: carteira, cotacoes, lancamento, confirmacao
    erro.tsx                  mensagem amigável + Tentar de novo
lib/
  chat-runtime.ts             ChatModelAdapter + history + attachments + dictation
  chat-store.ts               reescrito: repositório de histórico por uid + migração
  imagem.ts                   compressão de comprovante (extraída do Chat.tsx)
app/api/chat/route.ts         inalterado
```

### `lib/chat-runtime.ts`

- `criarModelAdapter({ onMudou, onUso })` → `ChatModelAdapter`.
- `criarHistorico(uid)` → `ThreadHistoryAdapter` (`scopeId: uid`).
- `criarAnexos()` → `AttachmentAdapter` de imagens.
- `criarDitado()` → `DictationAdapter` baseado em `SpeechRecognition`.

`components/chat/runtime-provider.tsx` é só a cola React: recebe `uid` e os
callbacks e monta `useLocalRuntime(adapter, { adapters })` dentro do
`AssistantRuntimeProvider`.

### Fluxo de um turno

1. `aui.thread.append` dispara `run({ messages, abortSignal })`.
2. O adapter monta `{ hoje, imagem, resumo, messages }` com `fetchComSessao`
   (`lib/api.ts`). O `resumo` de conversas com mais de 14 mensagens e o filtro
   de mensagens vazias/com erro continuam iguais aos de hoje.
3. Lê o SSE e acumula o texto; a cada `delta` yield
   `[{ type: 'text', text }]` (conteúdo cumulativo, nunca delta).
4. `etapa` vira `data` part `etapa`; é descartado quando o texto começa e no
   `fim`.
5. `fim` yield com o texto final e, se houver, `data` part `ui` com os blocos;
   dispara `onMudou` e recarrega o uso.
6. `erro` → `throw` com a mensagem amigável.

### Confirmação e cancelamento

- Confirmar: `append({ role: 'user', content: 'Confirmar lançamento', custom: { confirmacao } })`.
  O adapter detecta `custom.confirmacao`, faz `POST { hoje, confirmacao }` e
  devolve `resposta` + `ui` como no fluxo normal.
- Cancelar: `append({ role: 'user', content: 'Não, cancelar.', custom: { cancelar: true } })`.
  O adapter responde localmente com "Tudo bem, não registrei nada.", sem rede.

## UI

Base: `thread` do registry copiado para `components/chat/` e convertido para
tokens BoardUI (`text-text-primary`, `bg-background-tertiary-default`,
`border-separator-border`, tipografia composta, `cx()`).

- `ThreadPrimitive.Root` + `Viewport` (auto-scroll, "ir para o fim" e ancoragem
  vêm do runtime) + `Messages`.
- `MessagePrimitive.Root` com as mesmas bolhas: usuário em `bg-accent-600
  text-white`, assistente em `bg-background-tertiary-default`, `rounded-2xl`
  com canto inferior adjacente menor, `max-w-[85%]`.
- `MessagePrimitive.Parts`:
  - `Text` → `TextoRico`
  - `Image` → comprovante com `max-h-[220px]`
  - `data.by_name` → `blocos-ui.tsx` reaproveitando `ChatBlocos`
  - `data.by_name.etapa` → "Pensando…" com os três pontinhos e o texto da etapa
- `ActionBarPrimitive`: Copiar, Regenerar (`Reload`) e ramificação quando
  houver mais de uma versão.
- `ComposerPrimitive`: `AddAttachment`, `Dictate`, input com Enter envia e
  Shift+Enter quebra linha; durante o run o botão vira Parar
  (`ComposerPrimitive.Cancel`).
- Estado vazio: `ThreadPrimitive.Empty` com saudação, as 4 sugestões e o painel
  de uso (hoje no `Chat.tsx`).
- Erro: renderer próprio com `mensagemAmigavel` e "Tentar de novo".

`ChatBlocos` e `TextoRico` continuam como estão. O `Chat.tsx` perde estado de
mensagens, scroll, retry e "digitando"; fica só o shell.

## Persistência

`lib/chat-store.ts` passa a expor o `ThreadHistoryAdapter` e o repositório:

- Chave nova: `mywallet:chat:v2:<uid>`, com `{ headId, messages: [{ parentId, message }] }`.
- `append` grava cada mensagem e poda para as últimas 60; `update`/`delete`
  refletem edição, regeneração e limpeza.
- Partes de imagem são removidas antes de gravar (mesmo comportamento atual:
  imagem só em memória).
- Migração única: se existir `mywallet:chat:<uid>` (formato antigo
  `Mensagem[]`), converte `content` → `text`, `ui` → data part e
  `erro`/`interrompido` → status/metadata, grava na chave nova e só então
  remove a antiga. Se a conversão falhar, a chave antiga fica intacta.
- Troca de usuário: `scopeId` muda com o uid; o runtime recarrega o histórico.
- Sincronização entre abas: evento `storage` na chave atual →
  `thread.reset(mensagens carregadas)`.

## Extras preservados

- **Anexo/colagem**: `AttachmentAdapter` com `accept: 'image/*'`; `add` comprime
  via `lib/imagem.ts`; `send` devolve `{ type: 'image', image: dataUrl }`; o
  adapter do modelo extrai o data URL da última mensagem do usuário e envia em
  `imagem`.
- **Voz**: `DictationAdapter.listen` embrulha o `SpeechRecognition` (`pt-BR`,
  resultado final). O microfone aparece conforme
  `thread.capabilities.dictation`.
- **Uso**: `GET /api/chat` no mount e ao fim de cada run. Header
  "Restam N mensagens nesta hora" e o bloco de uso no estado vazio iguais.
  Limites 429 (hora/dia/imagem) chegam como erro do run com a mensagem atual.
- **Cancelamento**: `AbortError` → `incomplete/cancelled`, mantendo "Resposta
  interrompida.".
- **Desfazer lançamento**: continua no bloco `lancamento`, chamando
  `supabase.from('lancamentos').delete()` e `onMudou`.

## Fora de escopo

- Mudar o protocolo de `/api/chat` ou migrar para AI SDK.
- Human tool/approval gate nativo.
- Persistir imagens.
- Multithread/thread list (a conversa continua única por usuário).
- Assistant Cloud, feedback (polegar) e sugestões geradas por IA.

## Verificação

- `npx tsc --noEmit`
- `npm run build` (conferir `/assistente` na lista de rotas)
- Checklist manual:
  - enviar mensagem e ver streaming + etapa
  - parar no meio e regenerar
  - copiar resposta
  - confirmar lançamento, cancelar e desfazer
  - anexar imagem, colar imagem no input
  - ditar por voz (Chrome/Android) e conferir que o microfone some onde não há suporte
  - atingir limite (429) e ver a mensagem amigável
  - recarregar a página (histórico preservado), trocar de usuário e abrir duas abas
  - os três modos: painel, flutuante, `/assistente`; desktop e mobile
  - teclado virtual, safe-area, `data-no-ptr` e PWA
- Medir o tamanho do chunk do chat no build antes/depois.

## Riscos

- Sem testes automatizados: a validação é manual e cobre os três modos.
- Migração de storage é o ponto mais sensível; a chave antiga só é removida
  após a gravação bem-sucedida.
- Conviver com `radix-ui` (transitiva) e `react-aria-components` (BoardUI): só
  peso, sem conflito de estilo.
- Crescimento do bundle no chunk do chat, medido no build.

## Commits

1. `feat: add assistant-ui runtime bridge for the chat`
2. `feat: replace chat thread with assistant-ui components`
3. `feat: move composer attachments and dictation to adapters`
4. `refactor: drop hand-written chat state in favor of the runtime`
