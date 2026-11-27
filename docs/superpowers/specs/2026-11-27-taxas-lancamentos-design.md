# Taxa em lançamentos — design

## Problema

Corretoras cobram taxa em compras e vendas. Hoje o app guarda só `valor` (total
pago/recebido) e não tem campo de taxa: ela só entra no resultado se o usuário
souber somá-la ou descontá-la manualmente. Não há como conferir a taxa depois
nem deixar o cálculo consistente.

## Objetivo

Registrar a taxa em reais de cada compra/venda e usá-la no custo, no preço médio
e no lucro realizado, sem mudar o comportamento de lançamentos antigos.

## Decisões

- Campo **“Taxa (R$)”**, opcional, em compra e venda; ganho não tem taxa.
- `valor` representa o **valor bruto** da operação (quantidade × cotação), sem
  taxa. A taxa é guardada separadamente.
- Compra: custo acumulado = `valor + taxa`; preço médio = custo / saldo.
- Venda: líquido recebido = `valor − taxa`; resultado realizado =
  `líquido − custo vendido`.
- Histórico existente recebe `taxa = 0` e continua igual.
- Entrada sempre em reais; o percentual equivalente é apenas informativo.

## Arquitetura

### Banco

- `scripts/taxa.sql`:

```sql
alter table public.lancamentos
  add column if not exists taxa numeric not null default 0
  check (taxa >= 0);
```

- Deve ser executado no Supabase **antes** de publicar o app: sem a coluna,
  inserts/updates que enviem `taxa` falham.
- Linhas antigas ficam com `0` pelo default.

### Tipos e dados (`lib/supabase.ts`)

- `Lancamento` ganha `taxa: number`.
- `normalizar` converte `taxa` com `Number(l.taxa ?? 0)`.
- `completarCompra` não muda: a taxa não participa da relação
  valor × quantidade × cotação.

### Cálculo (`lib/carteira.ts` e edge function)

- Compra (e ganho): `p.custo += l.valor + l.taxa`.
- Venda: `lucro = l.valor - l.taxa - custoVendido`.
- Nada mais muda; `resultado` por lançamento e `Posicao.custo/medio/lucro`
  passam a refletir a taxa.
- A edge function `analises` tem uma cópia própria do cálculo e do tipo
  `Lancamento` (`supabase/functions/analises/`); ela é atualizada do mesmo jeito
  para a tela `/analise` não divergir.

### Formulário (`components/FormLancamento.tsx`)

- Estado `taxa` em string, convertido com `num`.
- Campo “Taxa (R$)” nos tipos compra e venda, abaixo dos três campos de valor,
  com ajuda “Taxa cobrada pela corretora. ≈ X% do valor.” quando houver valor.
- Rótulos:
  - compra: “Valor da operação (R$) — sem taxa”;
  - venda: “Valor bruto da venda (R$) — sem taxa”;
  - ganho: “Valor de aquisição (R$)”.
- Resumo:
  - compra: linha “Taxa” (quando > 0) e “Total pago” = valor + taxa;
  - venda: linha “Taxa” (quando > 0) e “Total recebido” = valor − taxa;
  - resultado estimado da venda usa o líquido.
- Barra fixa do mobile mostra o total com taxa.
- Validações: taxa ≥ 0; na venda, taxa < valor (senão aviso “A taxa não pode
  ser maior ou igual ao valor da venda.”).
- `salvar` envia `taxa` em insert e update; edição carrega o valor salvo.

### Lista (`components/Painel.tsx`)

- Cartão do lançamento: valor principal vira “Total pago” (compra) ou “Total
  recebido” (venda), calculado com a taxa; “Valor de aquisição” no ganho.
- Linha “Taxa” nos detalhes quando `taxa > 0`.
- Resultado da venda continua vindo de `calcularCarteira`, agora líquido.

### Assistente (`app/api/chat/route.ts`, `lib/chat-blocos.ts`, `components/ChatBlocos.tsx`)

- `registrar_compra` e `registrar_venda` ganham `taxa` opcional (R$);
  `propor_lancamento` também.
- Prompt: quando o usuário citar taxa, preencher `taxa`; `valor`/`valor_investido`
  continuam brutos — nunca somar a taxa no valor.
- Leitura por imagem: capturar a taxa separadamente; se a nota mostrar apenas o
  total com taxa, derivar `valor = total − taxa` antes de propor.
- Bloco `lancamento`/`confirmacao` ganha `taxa?: number` e mostra a linha “Taxa”
  quando > 0.

## Não-objetivos

- Taxa em percentual ou taxa por plataforma.
- Impostos, IOF ou taxas de rede separadas por ativo.
- Alterar lançamentos antigos.
- Testes automatizados (o projeto não tem suíte).

## Verificação

- `npx tsc --noEmit` e `npm run build`.
- Manual: compra com taxa → preço médio e custo incluem a taxa; venda com taxa →
  resultado líquido; edição preserva a taxa; lançamento antigo continua igual;
  cartão mostra taxa e total correto; assistente registra compra/venda com taxa
  sem dobrar o valor.
