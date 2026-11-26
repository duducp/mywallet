# UI generativa no chat — design

Data: 2026-11-26
Status: aprovado (design)

## Objetivo

Exibir blocos tipados (cards/tabelas) junto das respostas do assistente para
carteira, cotações e lançamentos registrados, com ações rápidas que levam a
telas existentes ou enviam comandos prontos ao próprio chat.

## Decisões

- **UI determinística**: os blocos vêm dos resultados das ferramentas no
  servidor, nunca de HTML/markup gerado pelo modelo.
- **Interação por ações rápidas**: atalhos que navegam (`/nova`,
  `/cotacao/{simbolo}`, `/`) ou enviam uma mensagem pronta (`enviar(...)`).
- **Sem confirmação de escrita** nesta entrega: compras/vendas continuam sendo
  gravadas pelo assistente como hoje; o bloco de lançamento é um recibo.
- Mesmo comportamento no painel lateral e em `/assistente`.

## Contrato de dados

Novo arquivo `lib/chat-blocos.ts` apenas com tipos (seguro para cliente e
servidor):

```ts
export type PosicaoBloco = {
  simbolo: string;
  plataforma: string;
  saldo: number;
  valorAtual: number | null;
  lucro: number | null;
  lucroPct: number | null;
};

export type Bloco =
  | { tipo: 'carteira'; posicoes: PosicaoBloco[]; realizado: number }
  | { tipo: 'cotacoes'; itens: { simbolo: string; preco: number | null }[] }
  | {
      tipo: 'lancamento';
      operacao: 'compra' | 'venda';
      simbolo: string;
      plataforma: string;
      data: string;
      quantidade: number;
      valor: number;
      cotacao: number;
    };
```

A resposta de `POST /api/chat` passa a ser:

```ts
{ resposta: string; mudou: boolean; ui?: Bloco[] }
```

`ui` é omitido quando não há blocos.

## Servidor — `app/api/chat/route.ts`

- `Resultado` ganha `ui?: Bloco[]`.
- `consultar_carteira`: bloco `carteira` com as posições abertas (`abertas`) e
  o `realizado` total.
- `consultar_preco`: bloco `cotacoes` com os preços obtidos.
- `registrar_compra` / `registrar_venda`: bloco `lancamento` com os dados
  efetivamente gravados.
- `atualizar_precos` / `atualizar_cotacao`: sem bloco (texto como hoje).
- No `POST`, acumular `ui` de cada resultado de ferramenta e devolver no JSON
  final. Se nenhuma ferramenta gerar bloco, `ui` fica ausente.

## Cliente — `components/Chat.tsx`

- `Msg` ganha `ui?: Bloco[]`.
- Ao receber a resposta, a mensagem do assistente inclui `ui: j.ui`.
- O histórico enviado à API continua apenas com `{ role, content }`; `ui` não
  é enviado de volta.
- Renderização: texto da bolha (como hoje) e, abaixo, `<ChatBlocos>`.
- Importar `useRouter` para as ações de navegação.

## Componente — `components/ChatBlocos.tsx`

Novo componente que recebe:

```ts
{
  blocos: Bloco[];
  onAcao: (texto: string) => void;
  onNavegar: (destino: string) => void;
  ocupado: boolean;
}
```

Blocos:

- **carteira** — título "Carteira", tabela (ativo, plataforma, saldo, valor,
  lucro) com scroll vertical, total realizado; ações "Atualizar preços"
  (`onAcao('Atualize os preços de todos os ativos em carteira')`) e
  "Novo lançamento" (`onNavegar('/nova')`).
- **cotacoes** — grid de cards com símbolo e preço em BRL; ação por item
  "Registrar cotação" (`onNavegar('/cotacao/' + simbolo)`).
- **lancamento** — recibo "Compra registrada"/"Venda registrada" com símbolo,
  plataforma, data, quantidade, valor e cotação; ações "Novo lançamento" e
  "Ver carteira".

`ocupado` desabilita os botões de ação enquanto uma mensagem está sendo enviada.
Números formatados com `brl`/`fmtQtd` já existentes.

## Estilo — `app/globals.css`

- `.chat-bloco`: card compacto dentro da bolha, com espaçamento e tipografia
  menores que as telas principais.
- Tabela do bloco de carteira com `max-height` e `overflow-y: auto`.
- Grid de cotações reutiliza `.cards`.
- Mobile: tabela com scroll horizontal; botões empilham.

## Erros

- Bloco só é renderizado quando o servidor envia `ui` válido.
- Falhas de API continuam virando bolha de erro; nada muda.
- Nenhum conteúdo HTML vindo do modelo é injetado.

## Testes

- `npx tsc --noEmit` e `npm run build`.
- Manual no painel lateral e em `/assistente`:
  - "Como está minha carteira?" → bloco carteira + ações.
  - "Preço do BTC" → bloco cotações + "Registrar cotação".
  - "Comprei 0,01 BTC por R$ 3.000 na Binance hoje" → bloco lançamento.
  - Clicar "Atualizar preços" envia a mensagem e atualiza os dados.
  - Pergunta fora do escopo não mostra bloco.
- Verificar no JSON de resposta apenas campos esperados (sem markup).

## Fora de escopo

- Confirmação antes de gravar.
- Gráficos.
- Streaming / AI SDK RSC.
- Ações de editar/apagar lançamentos dentro do chat.
