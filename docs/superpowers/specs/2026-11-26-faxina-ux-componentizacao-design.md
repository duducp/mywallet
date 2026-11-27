# Faxina geral, componentização e nova UX — design

Data: 2026-11-26
Status: aprovado (design)

## Objetivo

Reprojetar a experiência do MyWallet de ponta a ponta, sem adicionar
funcionalidades: navegação persistente, telas componentizadas com primitivas
compartilhadas, estados de carregamento e feedback consistentes, e visual
coerente em desktop e mobile.

Regra de ouro: **nenhuma regra de negócio muda**. `lib/carteira.ts`,
`lib/supabase.ts`, `lib/util.ts`, `lib/chat-blocos.ts`, `app/api/**` e o
comportamento do assistente ficam intactos, exceto onde este spec disser
explicitamente o contrário.

## Não objetivos

- Features novas (gráfico de evolução, tema manual, ações em massa).
- Streaming de chat ou persistência de conversa.
- Mudanças de autenticação, tabelas ou permissões (Supabase/RLS).
- Testes automatizados novos (o projeto não possui framework; verificação é
  `tsc` + build + teste manual).

## Abordagem

Refatoração em camadas, em três fases, cada uma compilando e navegável:

1. **Base** — primitivas de UI e shell de navegação; telas antigas continuam
   funcionando enquanto são migradas.
2. **Migração** — tela por tela para as primitivas, com loading e feedback.
3. **Limpeza** — remover o CSS legado, estilos inline e código morto; atualizar
   a documentação.

Alternativas descartadas: reescrita de dentro para fora (fica muito tempo com
navegação antiga) e big bang (risco alto sem testes automatizados, deploy direto
na `main`).

## 1. Shell e navegação

### `AppShell`

Componente client que envolve todas as telas autenticadas.

- **Desktop (`≥ 1024px`)**: sidebar fixa à esquerda (`w-60`), com:
  - marca MyWallet;
  - navegação principal (Carteira, Assistente, Conta) com `aria-current`;
  - botão primário "Novo lançamento";
  - rodapé com e-mail do usuário e "Sair".
- **Mobile (`< 1024px`)**: bottom nav fixa com Carteira, Assistente, Conta e um
  botão central elevado "Novo"; `padding-bottom` com `env(safe-area-inset-bottom)`
  e o conteúdo recebe espaço inferior suficiente para não ficar sob a nav.
- Header contextual por tela: título, subtítulo e ações (ex.: "Atualizar
  preços", "Filtros") renderizados por `PageHeader`.
- O shell não busca dados; recebe `email` e a ação de sair.

### Rotas

Mantidas: `/`, `/assistente`, `/conta`, `/nova`, `/editar/[id]`,
`/cotacao/[simbolo]`, `/redefinir-senha`.

- O lançamento deixa de ser modal sobre a carteira e passa a ser rota, com
  `router.prefetch` e o cache em memória (`lib/cache.ts`) para abrir
  instantaneamente. O componente `FormLancamento` deixa de ter o modo `modal`.
- `/assistente` permanece como página cheia para foco. No desktop, a sidebar
  oferece um atalho que abre o chat como painel lateral sobre a carteira (ver
  seção 3).
- `/redefinir-senha` fica fora do shell (fluxo de sessão especial).

## 2. Carteira (`/`)

### Hierarquia

- **Hero de patrimônio**: valor atual em destaque (`text-title-1`), com
  variação não realizada (R$ e %) e realizado como métricas secundárias. No
  mobile, bloco compacto; no desktop, hero horizontal.
- A faixa de cotações (`TickerPrecos`) permanece, mais discreta, pausando no
  hover e sem animação com `prefers-reduced-motion`.
- Abas **Carteira / Lançamentos** viram `SegmentedControl`; o estado continua
  local à tela.
- **Filtros**: `Popover` no desktop e `Sheet` no mobile, com chips dos filtros
  ativos ao lado do botão. "Limpar" permanece.
- **Ordenação**: um `Popover` com opções de campo e direção, em vez do
  `<select>` solto.
- **Visão deixa de ser alternável manualmente**: tabela no desktop, cards no
  mobile, decidido por CSS/breakpoint a partir de uma única config de colunas.
  Remove o estado `visao` e a persistência em `localStorage`.

### Estados

- **Carregando**: skeleton com a forma real (hero, cards, linhas da tabela),
  sem tela em branco. O cache em memória evita o skeleton quando já há dados.
- **Vazio**: `EmptyState` com ícone, texto e CTA (registrar compra ou abrir o
  assistente). Diferenciar "sem lançamentos" de "sem resultado para os
  filtros".
- **Erro de carregamento**: mensagem com ação "Tentar de novo" (sem `alert()`).
- **Atualizar preços**: spinner no botão, demais ações desabilitadas durante a
  operação, toast de resultado. A resolução de ids e o fetch passam a rodar em
  paralelo por ativo (hoje é sequencial), preservando o mesmo payload.

### Linha/card

- Tabela: cabeçalho sticky dentro do card, números alinhados à direita,
  primeira coluna (ativo) à esquerda, ações só no hover/focus no desktop.
- Cards no mobile: ativo + tipo no topo, valor principal, grade de detalhes e
  ações em rodapé. Sem `style={{}}` inline.
- Valores positivos/negativos usam o token de sucesso/erro, nunca cores
  literais.

## 3. Assistente

- **Desktop**: painel lateral fixo à direita (`~400px`), abrível e fechável a
  partir da sidebar; estado da conversa preservado enquanto se navega na
  carteira. `/assistente` continua existindo em tela cheia.
- **Mobile**: tela cheia, composer fixo no rodapé, fade no topo da área de
  scroll, botão "ir para o fim" quando o usuário rola para cima.
- Bolhas, sugestões e blocos reutilizam `Surface`, `Money`, `EmptyState` e os
  botões BoardUI.
- Confirmação de lançamento com estado otimista e spinner; sem mudanças no
  contrato de `/api/chat`.
- Toda mensagem de erro do chat aparece como bolha/toast — sem `alert()`.

## 4. Lançamento (`/nova`, `/editar/[id]`)

Fluxo em página única, substituindo os 3 passos:

- **Tipo** (Compra/Venda/Ganho) em `SegmentedControl`.
- **Ativo e plataforma** em `Combobox` com sugestões do histórico
  (`existentes`), mantendo `canonPlataforma`. Texto livre continua permitido
  para ativos novos.
- **Data** com o `CampoData` atual (dd/mm/aaaa + calendário nativo).
- **Valores**: valor, quantidade e cotação com a regra "preencha 2, o terceiro é
  calculado" preservada exatamente como hoje.
- **Resumo ao vivo** (sticky no desktop, acima das ações no mobile): valor,
  quantidade, cotação, saldo atual (venda) e resultado estimado.
- **Venda**: seletor de posição com saldo e "Vender tudo".
- **Ganho**: "Buscar cotação na data" com spinner.
- **Validação inline** por campo + mensagem de erro do formulário; "Salvar" com
  spinner, desabilitado durante o envio; toast de sucesso e retorno à carteira
  já com os dados recarregados.
- Edição mantém o carregamento via cache + confirmação em segundo plano.

## 5. Conta, redefinir senha, exclusão

- **Conta**: layout de settings — cartão de conta (e-mail) e cartão "Trocar
  senha" com validação inline e toast de sucesso.
- **Redefinir senha**: mesmo padrão visual, com estados "verificando" (skeleton),
  "válido", "inválido" e "feito".
- **Excluir lançamento**: `Dialog` do `react-aria-components` (focus trap,
  Esc, `aria-labelledby`), mantendo a confirmação por senha, com spinner e erro
  inline.

## 6. Primitivas novas (`components/ui/`)

| Componente | Responsabilidade |
|---|---|
| `app-shell.tsx` | Sidebar, bottom nav, header do shell |
| `page-header.tsx` | Título, subtítulo e ações por tela |
| `surface.tsx` | Card/painel padrão (borda, raio, fundo) |
| `stat.tsx` | Métrica com rótulo, valor e variação |
| `segmented-control.tsx` | Abas/toggles acessíveis |
| `data-view.tsx` | Config de colunas → tabela (`≥ md`) / cards (`< md`) |
| `combobox.tsx` | Campo de texto com sugestões |
| `empty-state.tsx` | Vazio com ícone e CTA |
| `skeleton.tsx` | Blocos de carregamento |
| `toast.tsx` + provider | Feedback global, um por vez, auto-dismiss |
| `dialog.tsx` | Modal acessível com ações |
| `sheet.tsx` | Painel inferior (filtros no mobile) |
| `money.tsx` | Valores monetários e percentuais com cor semântica |

Componentes existentes (`IconeCripto`, `CampoData`, `TickerPrecos`,
`ChatBlocos`, `Login`) são mantidos e ajustados para as primitivas. Formulários
continuam usando os componentes BoardUI instalados (`Button`, `Input`,
`LinkButton`); nenhum componente BoardUI novo é obrigatório.

## 7. Feedback e movimento

- **Loading**: skeletons estruturais; spinners inline em botões; nunca
  `return null` como estado de carregamento (exceto guards de sessão).
- **Toasts** substituem `alert()` e textos de status soltos. Posição: topo no
  desktop, acima da bottom nav no mobile.
- **Movimento**: transições curtas (150–200ms) em painéis, abas e toasts;
  `@media (prefers-reduced-motion: reduce)` desliga animações não essenciais.
  Sem biblioteca de animação.
- **Foco/teclado**: anéis de foco visíveis (`ring-border-focus-ring`), Dialog
  com foco preso e Esc, navegação com `aria-current`, `aria-label` em botões
  de ícone.

## 8. Limpeza técnica

- Remover `app/globals.css` legado (`@layer legacy`, ~287 linhas): estilos que
  ainda forem usados são convertidos para utilitários/classe mínima (ex.:
  ticker). Remover `@layer legacy` de `styles/globals.css` se ficar vazio.
- Eliminar `style={{ ... }}` inline e classes legadas (`card`, `tabela`,
  `overlay`, `dialogo`, `pagina`, `passos` etc.).
- Remover código morto: `visao`/`localStorage`, modo `modal` do
  `FormLancamento` e qualquer helper/estado que fique sem uso após a migração
  (verificado com busca no repositório antes de apagar).
- Atualizar `AGENTS.md`: Tailwind/BoardUI é a base real, nova estrutura de
  `components/ui`, navegação, e as regras de estilo vigentes.
- Manter pt-BR, acentuação e o formato de commits Conventional Commits.

## 9. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Regressão em cálculo/saldo | Não tocar em `carteira.ts`; verificar manualmente compra, venda e ganho |
| Perda de dados no formulário | Manter cache em memória e pré-preenchimento; testar `/nova` e `/editar/[id]` |
| Deploy direto na `main` | Fases pequenas, `tsc` + `build` antes de cada push |
| Mobile sob a bottom nav | Testar viewports pequenos, safe-area e teclado do chat |
| Tokens inexistentes | Conferir em `styles/theme.css`; usar só tokens semânticos |

## 10. Verificação

A cada fase e antes do push:

```sh
npx tsc --noEmit
npm run build
```

Manual:

- rotas `/`, `/nova`, `/editar/[id]`, `/cotacao/[simbolo]`, `/assistente`,
  `/conta`, `/redefinir-senha`;
- desktop, tablet e mobile (incluindo viewport de 360px);
- tema claro e escuro (segue o sistema);
- `prefers-reduced-motion`;
- fluxos: login, criar compra, vender tudo, ganho com cotação, excluir com
  senha, atualizar preços, chat com confirmação.
