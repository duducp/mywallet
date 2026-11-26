# Ganho de cripto (custo 0) — design

Data: 2026-11-26
Status: aprovado (design e migration)

## Objetivo

Permitir registrar cripto recebida sem compra (airdrop, recompensa, staking,
transferência recebida): aumenta o saldo sem custo, diluindo o preço médio.
O ganho não tem valor nem cotação de referência.

## Banco de dados

Migration `permitir_lancamento_ganho`:

1. `lancamentos_tipo_check`: passa a aceitar `'compra'`, `'venda'`, `'ganho'`.
2. `lancamentos_valor_check` e `lancamentos_cotacao_check`: passam a aceitar
   `>= 0`.
3. Nova `lancamentos_tipo_valores_check`:
   - `tipo = 'ganho'` ⇒ `valor = 0 and cotacao = 0`
   - `tipo in ('compra','venda')` ⇒ `valor > 0 and cotacao > 0`
4. `validar_saldo_chave`: ganho soma quantidade
   (`case when tipo = 'venda' then -quantidade else quantidade end`) e a ordem
   no mesmo dia é `compra`/`ganho` antes de `venda`
   (`case when tipo = 'venda' then 1 else 0 end`).

Nenhum dado existente muda.

## Aplicação

- `lib/supabase.ts`: `Lancamento.tipo` vira `'compra' | 'venda' | 'ganho'`.
- `lib/carteira.ts`:
  - `ordenar`: venda por último no mesmo dia (compra e ganho antes).
  - `calcularCarteira`: `ganho` soma `quantidade` ao saldo sem somar custo.
  - `primeiroSaldoNegativo`: venda subtrai; compra e ganho somam.
- `components/FormLancamento.tsx`:
  - Terceira aba **Ganho** (só em criação).
  - Passo 1 do ganho pede apenas data e quantidade.
  - Grava `valor = 0`, `cotacao = 0`.
  - Títulos, labels e botão usam "ganho".
  - Revisão não mostra cotação/valor para ganho.
- `components/Painel.tsx`: tag "Ganho" (classe `t-ganho`), valor como "—",
  sem coluna/resultado de venda; diálogo de apagar com o rótulo correto.
- `app/globals.css`: estilo `.tag.t-ganho`.
- Chat:
  - Nova ferramenta `registrar_ganho` (`simbolo`, `plataforma`, `data`,
    `quantidade`).
  - Prompt explica ganho e custo 0.
  - `Bloco` de lançamento aceita `operacao: 'ganho'`.
  - `ChatBlocos` mostra "Ganho registrado" e oculta valor/cotação.
  - Sugestão inicial: "Ganhei 0,1 SOL de airdrop na Phantom hoje".

## Regras de negócio

- Ganho nunca tem custo; o preço médio passa a ser `custo / saldo`.
- Vender depois usa o preço médio já diluído (método da média ponderada).
- Saldo nunca pode ficar negativo (trigger e `validarSaldo`).
- Editar um ganho existente mantém apenas quantidade/ativo/plataforma/data.

## Erros

- `quantidade <= 0`: validação no formulário e no chat.
- Violação de constraint: mensagem do banco exibida como hoje.
- Sem saldo/ativo: mensagens atuais preservadas.

## Testes

- Migration aplicada e constraints conferidas por SQL.
- `npx tsc --noEmit` e `npm run build`.
- Manual:
  - Novo ganho de 0,1 SOL na Phantom, hoje.
  - Carteira: saldo aumenta, custo não muda, preço médio cai.
  - Venda posterior continua sem saldo negativo.
  - Painel mostra tag "Ganho" e valor "—".
  - Chat "ganhei 0,1 SOL de airdrop na Phantom hoje" registra e mostra o card.

## Fora de escopo

- Origem do ganho (airdrop/staking/transferência) como campo.
- Cotação/valor de referência.
- Relatórios ou tributação.
