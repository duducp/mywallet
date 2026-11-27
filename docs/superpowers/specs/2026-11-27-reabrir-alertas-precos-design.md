# Reabrir o resumo de alterações de preço — design

## Problema

O modal/toast de “Preços atualizados” mostra as mudanças da última sincronização de
cotações, mas depois de fechado não há como consultá-las de novo. Hoje o histórico
vive só em estado do `Painel` e `fecharPrecos()` apaga `atualizacoes`, então a
informação se perde ao fechar.

## Objetivo

Permitir reabrir, a qualquer momento enquanto a aba do navegador estiver aberta,
o resumo das últimas alterações de preço registradas nesta sessão, sem persistir
nada no Supabase.

## Decisões

- **Duração:** `sessionStorage`, sobrevive a reload e à navegação entre telas,
  some ao fechar o navegador/aba.
- **Posição do gatilho:** `IconeBotao` no header da Carteira, ao lado do
  indicador “Atualizado em”.
- **Conteúdo:** o modal abre sempre na alteração mais recente; as setas já
  existentes continuam navegando as anteriores (até 10).
- **Silêncio:** o histórico passa a ser registrado mesmo com alertas
  silenciados. Silenciar apenas suprime o modal/toast automático.
- **Contas:** o histórico é limpo no logout.

## Arquitetura

### Novo módulo `lib/historico-precos.ts`

- Exporta `MudancaPreco`, `ResumoPrecos`, `LIMITE_HISTORICO_PRECOS` (movidos de
  `components/Painel.tsx`) e as funções:
  - `lerHistoricoPrecos(): ResumoPrecos[]` — lê `sessionStorage`, valida o JSON e
    devolve `[]` em qualquer falha;
  - `guardarHistoricoPrecos(lista: ResumoPrecos[])` — grava a lista limitada a
    `LIMITE_HISTORICO_PRECOS`;
  - `limparHistoricoPrecos()` — remove a chave.
- Chave: `mywallet:historico-precos`.

### `components/Painel.tsx`

- `atualizacoes` começa vazio e carrega `lerHistoricoPrecos()` num efeito de
  montagem (evita divergência de hidratação entre servidor e cliente). Esse
  efeito também marca o último resumo como já visto para não abrir o modal
  automaticamente.
- Ao detectar novas mudanças de preço, o resumo é sempre concatenado à lista
  (respeitando o limite) e gravado via `guardarHistoricoPrecos`; o modal/toast
  automático continua condicionado a `precosSilenciados()` e ao modo escolhido.
- `fecharPrecos()` deixa de limpar `atualizacoes`; apenas fecha o modal e reseta
  `mostrarTodosAtivos`.
- Um `useRef` guarda o `quando` do último resumo **visto/entregue**
  (`ultimoResumoVistoRef`). O efeito de auto-abertura só abre quando o resumo
  mais recente tem `quando` diferente do guardado. Isso evita:
  - reabrir o mesmo modal ao fechar;
  - abrir histórico antigo restaurado do `sessionStorage` no primeiro mount.
  O ref também é marcado quando a abertura automática acontece direto em
  `carregar()`, na restauração e em `abrirResumoPrecos()`.
- `abrirResumoPrecos()` (usado pelo toast e pelo novo botão) seleciona o último
  índice e abre o modal.
- No header, dentro das ações já existentes, um `IconeBotao` com ícone de
  relógio/histórico aparece somente quando `atualizacoes.length > 0`:
  - rótulo `Ver últimas alterações de preço` (contagem quando `> 1`);
  - `onClick={abrirResumoPrecos}`.
- O botão continua disponível com alertas silenciados.

### Logout

- Um helper `limparSessaoLocal()` em `lib/cache.ts` centraliza `limparCache()` +
  `limparHistoricoPrecos()`.
- `components/ui/app-shell.tsx`, `app/conta/page.tsx` e
  `components/ui/shell-gate.tsx` (queda de sessão/expiração) usam o helper.

## Não-objetivos

- Persistir histórico no Supabase/localStorage entre dias.
- Alterar o cálculo de impacto, o layout do modal ou a navegação entre resumos.
- Criar testes automatizados (o projeto não tem suíte).

## Verificação

- `npx tsc --noEmit`
- `npm run build`
- Manual: gerar alteração de preço, fechar o modal, reabrir pelo header; recarregar
  a página e conferir que o botão persiste; navegar para outra rota e voltar;
  testar com alertas silenciados e após logout.
