# Assistente: novo UX de conversa — design

## Problema

O assistente funciona, mas a tela inicial parece um chat genérico: uma bolha de
boas-vindas com quatro sugestões longas alinhadas à esquerda e um composer em
barra inferior. A referência visual aprovada (BRAPI AI) tem estado vazio
centralizado, sugestões curtas em pílulas e um composer em card com atalhos
visíveis, o que deixa a entrada mais convidativa e o campo mais evidente.

## Objetivo

Redesenhar a experiência do assistente para:

- estado vazio centralizado, com saudação forte e sugestões curtas;
- composer como card único com input transparente e rodapé de ações/atalhos;
- conversa com bolhas mais suaves e metadados discretos;
- manter 100% do comportamento atual (SSE, ferramentas, anexos, ditado,
  confirmação de lançamento, histórico local e limites de uso).

## Decisões

- **Direção aprovada:** híbrida — layout centralizado do BRAPI com a identidade
  atual do MyWallet (ícone quadrado `accent`, sem mascote).
- **Sem imagem no estado vazio:** só tipografia (`Como posso ajudar?` +
  subtítulo). Nada de logo gigante ou avatar.
- **Sugestões curtas que enviam direto** (não preenchem o campo):
  `Como estou de lucro?`, `Registrar compra de BTC`, `Preço do ETH`,
  `Enviar comprovante`.
- **“Enviar comprovante” abre o seletor de arquivo** (não envia texto): usa o
  mesmo fluxo de anexo do composer.
- **Contador de uso sai do estado vazio.** O header já mostra
  “Restam N mensagens nesta hora” quando `restanteHora <= 8`; fora disso, nada.
- **Bolhas refinadas:** raio e espaçamento suaves; metadados (horário,
  copiar, regenerar) discretos — visíveis no último turno e em hover/focus nos
  anteriores.
- **“Nova conversa” troca de ícone:** sai a lixeira
  (`TrashBinMinimalisticLinear`) e entra o lápis em quadrado
  (`PenNewSquareLinear`), como no BRAPI. O comportamento (limpar histórico e
  resetar a thread) não muda.
- **Novo botão “Expandir” no painel flutuante:** `MaximizeLinear` (setas para os
  cantos) entre “nova conversa” e “fechar”. Fecha o painel e navega para
  `/assistente`, que já existe; o histórico salvo reaparece. Fica oculto no
  mobile (o painel já ocupa a tela toda) e não aparece na própria página.
  Fica desabilitado enquanto a resposta está sendo gerada (como “nova
  conversa”), porque desmontar o painel aborta o stream, e o app faz
  `router.prefetch('/assistente')` ao montar o painel para reduzir o intervalo
  entre fechar e abrir.
  O botão de privacidade (olho) continua à esquerda dos demais.
- **Tema:** somente tokens BoardUI, sem literais. Verificado nos dois temas.

## Arquitetura

### `components/chat/thread.tsx`

**Estado vazio (`Vazio`)**

- Container `flex flex-1 flex-col items-center justify-center text-center` com
  `gap-2`, `px-6` e `py-8` (padding vertical simétrico para não deslocar o
  centro). O botão “ir para o fim” só é renderizado quando há mensagens —
  invisível, ele ainda reservava ~46px e empurrava o conteúdo para cima.
- Título `text-title-2-semibold text-text-primary` — “Como posso ajudar?”.
  A mesma escala funciona no painel de 400px e na página; nada de escala
  condicional por breakpoint.
- Subtítulo `text-body-2-regular text-text-tertiary` com `max-w-[260px]`:
  “Registre um lançamento, envie um comprovante ou pergunte sobre sua
  carteira.”
- Pílulas: `rounded-full border border-border-button-default px-4 py-2.5
  text-body-2-medium text-text-primary`, transparentes, `hover:bg-background-
  tertiary-hover`, `min-h-11` (44px de toque) e `disabled:opacity-40`,
  empilhadas com `gap-2` e centralizadas. Em contêiner com `max-w-[320px]` e
  `flex-wrap` para não estourar em telas baixas.
- Cada pílula envia via `enviarSugestao(texto)` (comportamento atual).
- A pílula “Enviar comprovante” usa `ComposerPrimitive.AddAttachment asChild`
  para abrir o seletor, com o mesmo visual das demais.
- O contador de uso deixa de ser renderizado aqui.

**Mensagens**

- `MensagemUsuario`: bolha `bg-accent-600 text-text-white rounded-2xl
  rounded-br-sm`, `max-w-[85%]`, `px-3.5 py-2.5`.
- `MensagemAssistente`: bolha `bg-background-secondary-default` com hairline
  `border border-border-button-default`, `rounded-2xl rounded-bl-sm`. A troca de
  `tertiary` para `secondary` resolve o painel flutuante (no escuro, `tertiary`
  é idêntico ao fundo); a borda garante separação também na página, onde
  `secondary` fica a ~1.04:1 do `background-full`.
- Espaçamento entre turnos: `gap-3`; entre conteúdo e metadados: `gap-1`.
- Linha de metadados (`time` + `ActionBarPrimitive` + branch picker):
  `text-caption-1-regular text-text-tertiary`. Usa `s.message.isLast` para
  manter `opacity-100` no último turno; nos demais,
  `opacity-0 group-hover:opacity-100 focus-within:opacity-100` com
  `transition-opacity`, exceto em qualquer ponteiro grosso
  (`any-pointer-coarse:opacity-100`, cobre notebooks com toque), onde os
  metadados ficam sempre visíveis.
  O `ActionBarPrimitive` mantém `autohide='not-last'`.
- A mensagem do usuário tem apenas o horário: ele fica visível no último turno,
  no hover e em toque (`any-pointer-coarse`); não há `focus-within` porque nada
  nela é focável. Os metadados do assistente continuam alcançáveis por teclado.
- `BotaoAcao` e os botões do branch picker ganham
  `focus-visible:ring-2 focus-visible:ring-border-focus-ring` para foco visível
  quando a linha é revelada.
- `MessagePrimitive.Root` ganha `group` para o hover funcionar.
- Cards de lançamento, etapas e erro permanecem inalterados.

### `components/chat/composer.tsx`

- Raiz sem `border-t`: o composer passa a flutuar sobre o conteúdo com
  `px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`.
- Card único: `rounded-[20px] border border-border-button-default
  bg-background-secondary-default p-3`. Ao focar (`:focus-within`), anel no
  card inteiro (`focus-within:ring-2 focus-within:ring-border-focus-ring`),
  não no textarea.
- Input: `bg-transparent`, sem anel próprio, `text-body-regular`,
  `placeholder:text-text-tertiary`, `minRows={1}`, `maxRows={6}`.
- Rodapé do card (`flex items-center gap-2`):
  - `AddAttachment` como `BotaoIcone` (paperclip/galeria) à esquerda, 36px.
  - Dica `Enter envia · Shift+Enter nova linha` em
    `text-caption-1-regular text-text-tertiary`, `hidden sm:block`, com
    `flex-1`.
  - Ditado (microfone/parar) e enviar/parar em círculos de 36px.
  - Enviar: `bg-accent-600 text-text-white` com `ArrowUpLinear` (troca do
    `PlainLinear`). Parar resposta mantém `StopCircleLinear` no mesmo círculo.
- Anexos continuam acima do input, dentro do card, com o mesmo visual.
- Estados de erro/confirmando/cancelamento preservados.

### `components/Chat.tsx`

- Subtítulo do header: “Lançamentos e carteira”.
- “Restam N nesta hora” (texto completo “Restam N mensagens nesta hora” no
  `title`) continua aparecendo apenas quando `restanteHora <= 8`; o texto
  encurtado evita truncar no painel de 400px com quatro ações no header.
- `Topo` passa a receber `onExpandir?: () => void`. Quando presente, renderiza
  `IconeBotao` com `MaximizeLinear` e rótulo “Expandir para a página do
  assistente”, com `className='hidden sm:grid'` e `disabled={rodando}`
  (enquanto gera, o rótulo vira “Expandir (indisponível durante a resposta)”).
- Ordem à direita: `PrivacidadeBotao`, nova conversa (`PenNewSquareLinear`),
  expandir, fechar/voltar.
- `Chat` usa `useRouter()`; `expandir()` chama `onFechar()` e em seguida
  `router.push('/assistente')`. O botão só é passado quando `!pagina`.
- Um efeito chama `router.prefetch('/assistente')` quando `!pagina`, para o
  chunk da página já estar carregado no clique.
- Cascas de loading/sessão expirada e o botão de voltar da página não mudam.

### `components/chat/acoes.tsx`

- Sem mudanças de API. `enviarSugestao` continua enviando a mensagem direto.
- Se `ComposerPrimitive.AddAttachment` não funcionar fora do
  `ComposerPrimitive.Root` (dependência de contexto), adicionar uma ação
  `anexarComprovante()` que dispara o input de arquivo do composer; a pílula
  passa a chamá-la. Decidir na implementação, com teste manual.

## Responsivo

- **Página (`/assistente`)**: conteúdo em `max-w-3xl`, estado vazio centralizado
  com título maior.
- **Painel flutuante (400px)**: mesmo layout em escala menor; pílulas podem
  quebrar em duas linhas.
- **Mobile**: dica de teclado oculta; `safe-area-inset-bottom` respeitada;
  estado vazio rola em vez de cortar quando a altura é baixa.
- Nenhuma mudança em `data-no-ptr`, `PullToRefresh` ou no botão flutuante.

## Acessibilidade

- Pílulas são `button` com texto visível; “Enviar comprovante” tem
  `aria-label` claro.
- Metadados escondidos por opacidade continuam focáveis e legíveis por
  leitores de tela; `focus-within` os revela. Nada é removido do DOM.
- Contraste: pares `text-primary`/`background-secondary` e
  `text-white`/`accent-600` nos dois temas.
- Área de toque dos círculos ≥ 32px (36px), com `aria-label` já existentes.

## Fora de escopo

- Histórico de conversas, mudanças na navegação do header além do botão
  “expandir” e do novo ícone de “nova conversa”.
- Qualquer alteração em `/api/chat`, streaming, ferramentas, limites de uso ou
  persistência do histórico local.
- Novos ícones ou componentes BoardUI.

## Verificação

1. `npx tsc --noEmit`
2. `npm run build` (conferir a rota `/assistente`)
3. Manual, nos temas claro e escuro:
   - estado vazio no painel flutuante e na página;
   - envio por pílula, incluindo “Enviar comprovante”;
   - anexo, ditado, enviar, parar e cancelar;
   - confirmação/desfazer de lançamento;
   - botão “expandir” no painel: fecha o painel, abre `/assistente` com o
     histórico e, ao voltar, a Carteira aparece sem o painel reaberto;
   - olho de privacidade continua funcionando no header;
   - hover/focus nos metadados de uma mensagem antiga;
   - mobile com teclado aberto e em tela baixa.
