# Novo lançamento em modal — design

Data: 2026-11-26
Status: aprovado

## Objetivo

No painel, "Novo lançamento" e "Vender" abrem o formulário em modal no desktop
e em tela cheia no mobile, reutilizando `FormLancamento`. Chat e URL `/nova`
continuam usando a página.

## Componente

`FormLancamento` ganha props opcionais:

```ts
{
  id?: string;
  inicial?: { tipo?: 'compra' | 'venda' | 'ganho'; simbolo?: string; plataforma?: string };
  onFechar?: () => void;
  onSalvo?: () => void;
  modal?: boolean;
}
```

- Sem props: comportamento atual (query string e `router.push('/')`).
- `onFechar` no botão voltar; `onSalvo` após gravar.
- `modal` aplica `.pagina-modal` (sem min-height de página).

## Painel

- Estado `novo` (`tipo` + `simbolo`/`plataforma` opcionais).
- FAB abre compra; "Vender" abre venda pré-preenchida.
- Overlay fecha por clique fora e `Esc`; scroll do body travado.
- Salvar fecha e chama `carregar()`.

## Layout

- Desktop: `.lancamento-modal` centralizado, `max-width:720px`,
  `max-height:calc(100vh - 48px)`, scroll interno.
- Mobile (`max-width:520px`): tela cheia, sem borda/raio.
- `.rodape-acoes` sticky continua valendo.

## Fora de escopo

- Edição (`/editar/[id]`) em modal.
- Modal no chat ou em `/nova`.
- Rotas interceptadas do Next.

## Testes

- `tsc` + build.
- Painel: FAB abre compra; Vender abre com ativo/plataforma; salvar fecha e
  atualiza; Esc e clique fora fecham; mobile em tela cheia.
- `/nova` e chat continuam iguais.
