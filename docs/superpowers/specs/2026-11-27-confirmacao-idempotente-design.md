# Confirmação idempotente de lançamento — design

## Problema

O card de confirmação do assistente pode ser confirmado duas vezes depois de
recarregar a página: o estado do card é local, o `Set` de confirmações é só em
memória e o bloco não tem um identificador persistido. Duas confirmações geram
dois lançamentos (e duas taxas).

## Objetivo

Garantir que a mesma proposta de lançamento só seja gravada uma vez, mesmo com
reload, outra aba ou clique duplo, e impedir que a UI ofereça o botão de novo.

## Decisões

- Cada bloco de confirmação gerado por `propor_lancamento` recebe um `id`
  (UUID) que fica salvo no histórico da mensagem.
- A confirmação envia esse `id`; o banco guarda em `lancamentos.confirmacao_id`
  com índice único por usuário.
- Se a confirmação for repetida, o servidor responde como sucesso idempotente
  (“Este lançamento já foi confirmado”) sem inserir de novo.
- Ao carregar o histórico, o card cujo `id` já aparece em alguma confirmação é
  renderizado como “Confirmado” e sem botões ativos.
- Blocos antigos sem `id` continuam funcionando, porém sem idempotência.

## Arquitetura

### Banco

```sql
alter table public.lancamentos add column if not exists confirmacao_id text;

create unique index if not exists lancamentos_confirmacao_unica
  on public.lancamentos (user_id, confirmacao_id)
  where confirmacao_id is not null;
```

### Servidor (`app/api/chat/route.ts`)

- `propor_lancamento` inclui `id: crypto.randomUUID()` no bloco de confirmação.
- Handler de `body.confirmacao`:
  - lê `id` do bloco;
  - se já existir lançamento com o mesmo `confirmacao_id` do usuário, devolve
    `{ resposta: 'Este lançamento já foi confirmado.', mudou: false, jaConfirmado: true }`;
  - inclui `confirmacao_id` no `entrada` para os inserts de compra/venda/ganho.

### Cliente

- `lib/chat-blocos.ts`: `BlocoConfirmacao.id?: string`.
- `lib/chat-runtime.ts`: aceitar `jaConfirmado` na resposta; não tratar como
  erro, marcar a mensagem como confirmada e não chamar `onMudou` de novo.
- `components/chat/blocos-ui.tsx`: montar o conjunto de `id`s já confirmados a
  partir de `metadata.custom.confirmacao` das mensagens do thread.
- `components/ChatBlocos.tsx`: receber `confirmados` e iniciar o card como
  `confirmado` quando o `id` estiver no conjunto.

## Não-objetivos

- Reescrever o fluxo de confirmação ou o assistant-ui.
- Corrigir blocos antigos que não têm `id`.
- Idempotência para “desfazer” (o delete por id já é idempotente na prática).

## Verificação

- `npx tsc --noEmit` e `npm run build`.
- Manual: propor lançamento, confirmar, recarregar e conferir que o card está
  desabilitado e que um segundo POST com o mesmo id não cria outro lançamento.
