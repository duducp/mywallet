# Página do assistente — design

Data: 2026-11-26
Status: aprovado (design)

## Objetivo

Oferecer o assistente em uma rota dedicada (`/assistente`), acessível por URL,
reutilizando o mesmo componente `Chat` que já abre no painel lateral. O atalho
flutuante existente continua abrindo o painel.

## Decisões

- **Um componente só**: `Chat` ganha o modo `pagina`, em vez de um segundo
  componente ou cópia de markup.
- **Painel preservado**: o FAB "Assistente" em `Painel.tsx` mantém o
  comportamento atual (painel fixo).
- **Página em tela cheia** no desktop e no mobile.
- Rota em português: `/assistente`.

## Arquitetura

### `components/Chat.tsx`

Props passam a ser:

```ts
{
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
}
```

- `aberto` default `true`; `onFechar` default no-op; `onMudou` default no-op.
- `pagina === true`: renderiza `className='chat pagina'`, ignora `oculto`.
- Botão do topo: `X` no modo painel; `ArrowLeft` no modo página.
- Nenhuma mudança na lógica de mensagens, anexo de imagem, voz ou chamada à
  API `/api/chat`.

### `app/assistente/page.tsx`

- Client component.
- Usa `useSessao()`; enquanto não pronto retorna `null`; sem sessão o hook já
  redireciona para `/`.
- Renderiza `<Chat pagina onFechar={() => router.push('/')} />`.
- `onMudou` não é passado: ao voltar, `Painel` recarrega os dados ao montar.

### `app/globals.css`

- `.chat.pagina`: `position: fixed; inset: 0; width: auto; height: auto;
  border: 0; border-radius: 0; box-shadow: none;`
- Topo, mensagens, anexo e entrada com `max-width: 900px`, centralizados, para
  não esticar as bolhas em telas largas.
- Mobile continua em tela cheia (regra existente).

### `components/Painel.tsx`

- Sem mudanças de comportamento. Continua renderizando
  `<Chat aberto={chatAberto} onFechar={...} onMudou={carregar} />`.

## Erros

- Sem sessão: redireciona para `/` (comportamento do `useSessao`).
- Falhas da API continuam sendo mostradas nas bolhas de erro do próprio `Chat`.

## Testes

- `npx tsc --noEmit` e `npm run build`.
- Manual:
  - `/assistente` abre em tela cheia e conversa normalmente.
  - Botão voltar leva ao painel.
  - FAB no painel ainda abre o painel lateral.
  - Acesso sem sessão redireciona para `/`.
  - Em viewport estreita a página continua utilizável.

## Fora de escopo

- Mover o FAB para navegar à página.
- Histórico de conversas persistido.
- Botão "expandir" dentro do painel lateral.
