# Taxa em lançamentos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrar taxa em reais em compras e vendas e usá-la no custo, no preço médio e no lucro realizado, no formulário, na lista e no assistente.

**Architecture:** Nova coluna `lancamentos.taxa` (default 0), `valor` passa a ser bruto. `calcularCarteira` soma a taxa ao custo de compra e desconta do líquido da venda. Formulário, cartão de lançamento e ferramentas do assistente passam a enviar/exibir a taxa.

**Tech Stack:** Next.js 15, React 19, TypeScript, Supabase (Postgres + RLS), DeepSeek tool calling.

**Nota:** não há suíte de testes; verificação é `npx tsc --noEmit` + `npm run build` + teste manual, conforme `AGENTS.md`. O script SQL precisa ser executado no Supabase antes de publicar.

---

### Task 1: Banco, tipo e cálculo

**Files:**
- Create: `scripts/taxa.sql`
- Modify: `lib/supabase.ts`
- Modify: `lib/carteira.ts`
- Modify: `components/FormLancamento.tsx` (apenas o literal `novo`)
- Modify: `app/api/chat/route.ts` (apenas o literal `novo` da venda)

- [ ] **Step 1: Criar o script SQL**

```sql
-- Taxa em reais cobrada pela corretora em cada compra/venda.
alter table public.lancamentos
  add column if not exists taxa numeric not null default 0
  check (taxa >= 0);
```

- [ ] **Step 2: Adicionar `taxa` ao tipo e à normalização**

Em `lib/supabase.ts`, no tipo `Lancamento`, adicione após `valor: number;`:

```ts
  taxa: number;
```

E em `normalizar`:

```ts
function normalizar(l: any): Lancamento {
  return { ...l, numero: Number(l.numero), quantidade: Number(l.quantidade), valor: Number(l.valor), taxa: Number(l.taxa ?? 0), cotacao: Number(l.cotacao) };
}
```

- [ ] **Step 3: Usar a taxa no cálculo**

Em `lib/carteira.ts`, no bloco `if (l.tipo !== 'venda')`:

```ts
    if (l.tipo !== 'venda') {
      p.saldo += l.quantidade;
      p.custo += l.valor + l.taxa;
    } else {
      const medio = p.saldo > EPS ? p.custo / p.saldo : 0;
      const qtdCoberta = Math.min(l.quantidade, Math.max(p.saldo, 0));
      const custoVendido = qtdCoberta * medio;
      const lucro = l.valor - l.taxa - custoVendido;
      p.realizado += lucro;
      resultado.set(l.id, lucro);
      p.saldo -= l.quantidade;
      p.custo -= custoVendido;
    }
```

- [ ] **Step 4: Ajustar os dois literais `Lancamento` para o tipo compilar**

Em `components/FormLancamento.tsx`, no objeto `novo`, adicione `taxa: 0,` logo após `valor: calc.valor,`:

```ts
    plataforma: plataformaC, data: f.data, quantidade: calc.qtd, valor: calc.valor, taxa: 0, cotacao: calc.cot,
```

Em `app/api/chat/route.ts`, no `novo` da venda, adicione `taxa: 0,`:

```ts
        data, quantidade: q8(c.qtd), valor: Number(r2(c.valor)), taxa: 0, cotacao: q8(c.cot), created_at: new Date().toISOString(),
```

- [ ] **Step 5: Verificar**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

- [ ] **Step 6: Commit**

```bash
git add scripts/taxa.sql lib/supabase.ts lib/carteira.ts components/FormLancamento.tsx app/api/chat/route.ts
git commit -m "feat: add fee column and include it in portfolio math"
```

---

### Task 1b: Mesmo cálculo na edge function de análises

**Files:**
- Modify: `supabase/functions/analises/tipos.ts`
- Modify: `supabase/functions/analises/carteira.ts`
- Modify: `supabase/functions/analises/index.ts`

A edge function `analises` tem uma cópia própria de `Lancamento` e de
`calcularCarteira`. Sem este ajuste, a tela `/analise` continuaria calculando
custo/lucro sem a taxa e divergiria da Carteira.

- [ ] **Step 1: Adicionar `taxa` ao tipo local**

Em `supabase/functions/analises/tipos.ts`, no tipo `Lancamento`, após `valor: number;`:

```ts
  taxa: number;
```

- [ ] **Step 2: Normalizar no carregamento**

Em `supabase/functions/analises/index.ts`, em `normalizarLancamento`:

```ts
    valor: Number(l.valor),
    taxa: Number(l.taxa ?? 0),
    cotacao: Number(l.cotacao),
```

- [ ] **Step 3: Aplicar a taxa no cálculo**

Em `supabase/functions/analises/carteira.ts`, no bloco de compra/venda:

```ts
    if (l.tipo !== 'venda') {
      p.saldo += l.quantidade;
      p.custo += l.valor + l.taxa;
    } else {
      const medio = p.saldo > EPS ? p.custo / p.saldo : 0;
      const qtdCoberta = Math.min(l.quantidade, Math.max(p.saldo, 0));
      const custoVendido = qtdCoberta * medio;
      const lucro = l.valor - l.taxa - custoVendido;
      p.realizado += lucro;
      resultado.set(l.id, lucro);
      p.saldo -= l.quantidade;
      p.custo -= custoVendido;
    }
```

- [ ] **Step 4: Verificar e commitar**

Run: `npx tsc --noEmit`
Expected: sem erros (a pasta `supabase/functions` é excluída do tsconfig; a
checagem principal continua sendo o build do app).

```bash
git add supabase/functions/analises/tipos.ts supabase/functions/analises/carteira.ts supabase/functions/analises/index.ts
git commit -m "feat: include fees in analysis portfolio math"
```

---

### Task 2: Campo de taxa no formulário

**Files:**
- Modify: `components/FormLancamento.tsx`

- [ ] **Step 1: Adicionar estado e carregar/editar**

Junto de `const [vals, setVals]`, adicione:

```ts
  const [taxa, setTaxa] = useState('');
```

Em `aplicar`, junto de `setVals(...)`:

```ts
    setTaxa(l.taxa > 0 ? paraCampo(l.taxa) : '');
```

Em `mudarTipo`, junto de `setVals({ ... })`:

```ts
    setTaxa('');
```

- [ ] **Step 2: Calcular taxa e totais**

Depois de `const calc = ...`, adicione:

```ts
  const taxaNum = num(taxa) ?? 0;
  const taxaPct = calc && calc.valor > 0 ? (taxaNum / calc.valor) * 100 : null;
  const totalCompra = calc ? arred(calc.valor + taxaNum, 2) : null;
  const totalVenda = calc ? arred(calc.valor - taxaNum, 2) : null;
```

- [ ] **Step 3: Usar a taxa no objeto `novo`**

Troque `taxa: 0` por:

```ts
    taxa: arred(taxaNum, 2),
```

O `resultadoVenda` passa a considerar a taxa automaticamente, pois usa
`calcularCarteira([...base, novo], [])`.

- [ ] **Step 4: Validar a taxa**

Em `validar()`, antes do `return null`:

```ts
    if (!isFinite(taxaNum) || taxaNum < 0) return 'A taxa não pode ser negativa.';
    if (tipo === 'venda' && calc && taxaNum >= calc.valor) return 'A taxa não pode ser maior ou igual ao valor da venda.';
```

- [ ] **Step 5: Ajustar rótulos e adicionar o campo**

Troque a linha dos três campos:

```tsx
                {campoNum('valor', tipo === 'compra' ? 'Valor investido (R$)' : tipo === 'venda' ? 'Valor recebido (R$)' : 'Valor de aquisição (R$)', '0,00')}
                {campoNum('quantidade', 'Quantidade', '0,00000000')}
                {campoNum('cotacao', tipo === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
```

por:

```tsx
                {campoNum('valor', tipo === 'compra' ? 'Valor da operação (R$) — sem taxa' : tipo === 'venda' ? 'Valor bruto da venda (R$) — sem taxa' : 'Valor de aquisição (R$)', '0,00')}
                {campoNum('quantidade', 'Quantidade', '0,00000000')}
                {campoNum('cotacao', tipo === 'ganho' ? 'Cotação no recebimento (R$)' : 'Cotação (R$)', '0,00')}
                {tipo !== 'ganho' ? (
                  <div className='sm:col-span-2'>
                    <Input
                      label='Taxa (R$)'
                      value={taxa}
                      onChange={(v) => setTaxa(soNumeros(v))}
                      placeholder='0,00'
                      hint={taxaPct != null && taxaNum > 0 ? `Taxa cobrada pela corretora. ≈ ${taxaPct.toFixed(2).replace('.', ',')}% do valor.` : 'Taxa cobrada pela corretora. Deixe vazio se não houver.'}
                    />
                  </div>
                ) : null}
```

- [ ] **Step 6: Mostrar taxa e total no resumo**

Antes do bloco `border-t` do resumo (linha que exibe o valor principal), adicione:

```tsx
              {tipo !== 'ganho' && taxaNum > 0 ? (
                <div className='flex items-center justify-between gap-3'>
                  <span className='text-body-2-regular text-text-tertiary'>Taxa</span>
                  <span className='text-body-2-medium tabular-nums text-text-primary'>{brl(taxaNum)}</span>
                </div>
              ) : null}
```

Troque o `Stat` do valor principal:

```tsx
                <Stat
                  rotulo={tipo === 'compra' ? 'Total pago' : tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
                  valor={<span className='tabular-nums'>{tipo === 'compra' ? (totalCompra != null ? brl(totalCompra) : '-') : tipo === 'venda' ? (totalVenda != null ? brl(totalVenda) : '-') : (calc ? brl(calc.valor) : '-')}</span>}
                />
```

- [ ] **Step 7: Atualizar a barra fixa do mobile**

Troque o trecho:

```tsx
                  <p className='text-caption-1-medium text-text-tertiary'>
                    {tipo === 'compra' ? 'Total investido' : tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
                  </p>
                  <p className='text-title-3-semibold tabular-nums text-text-primary'>{calc ? brl(calc.valor) : '—'}</p>
```

por:

```tsx
                  <p className='text-caption-1-medium text-text-tertiary'>
                    {tipo === 'compra' ? 'Total pago' : tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
                  </p>
                  <p className='text-title-3-semibold tabular-nums text-text-primary'>
                    {tipo === 'compra' ? (totalCompra != null ? brl(totalCompra) : '—') : tipo === 'venda' ? (totalVenda != null ? brl(totalVenda) : '—') : (calc ? brl(calc.valor) : '—')}
                  </p>
```

- [ ] **Step 8: Salvar a taxa**

No objeto `registro`, adicione `taxa: novo.taxa,` logo após `valor: novo.valor,`:

```ts
      quantidade: novo.quantidade, valor: novo.valor, taxa: novo.taxa, cotacao: novo.cotacao,
```

- [ ] **Step 9: Verificar e commitar**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

```bash
git add components/FormLancamento.tsx
git commit -m "feat: add fee field to entry form"
```

---

### Task 3: Taxa no cartão de lançamento

**Files:**
- Modify: `lib/carteira.ts`
- Modify: `components/Painel.tsx`

- [ ] **Step 1: Centralizar a regra do total**

Em `lib/carteira.ts`, depois de `ordenar`, adicione:

```ts
// Valor total do lançamento: compra paga a taxa, venda recebe o líquido.
export const totalLancamento = (l: Pick<Lancamento, 'tipo' | 'valor' | 'taxa'>) =>
  l.tipo === 'compra' ? l.valor + l.taxa : l.tipo === 'venda' ? l.valor - l.taxa : l.valor;
```

E use no cálculo:

```ts
    if (l.tipo !== 'venda') {
      p.saldo += l.quantidade;
      p.custo += totalLancamento(l);
    } else {
      const medio = p.saldo > EPS ? p.custo / p.saldo : 0;
      const qtdCoberta = Math.min(l.quantidade, Math.max(p.saldo, 0));
      const custoVendido = qtdCoberta * medio;
      const lucro = totalLancamento(l) - custoVendido;
      p.realizado += lucro;
      resultado.set(l.id, lucro);
      p.saldo -= l.quantidade;
      p.custo -= custoVendido;
    }
```

- [ ] **Step 2: Importar e usar no cartão**

Importe `totalLancamento` junto de `calcularCarteira`/`EPS` e, no `card`, use:

```ts
              const total = totalLancamento(l);
```

Troque o bloco do valor principal por:

```tsx
                      <p className='text-caption-1-medium text-text-tertiary'>
                        {l.tipo === 'compra' ? 'Total pago' : l.tipo === 'venda' ? 'Total recebido' : 'Valor de aquisição'}
                      </p>
                      <p className='text-title-2-semibold tabular-nums text-text-primary'>{brl(total)}</p>
```

E no `<dl>` de detalhes, depois de `Cotação`:

```tsx
                    {l.taxa > 0 ? <Campo rotulo='Taxa'>{brl(l.taxa)}</Campo> : null}
```

- [ ] **Step 3: Alinhar a coluna "Valor total" da tabela (desktop)**

Troque a coluna:

```tsx
    { chave: 'valor', titulo: 'Valor', alinhamento: 'direita', render: (l) => brl(l.valor) },
```

por:

```tsx
    {
      chave: 'valor',
      titulo: 'Valor total',
      alinhamento: 'direita',
      render: (l) => (
        <span className='tabular-nums'>
          {brl(totalLancamento(l))}
          {l.taxa > 0 ? <span className='block text-caption-1-regular text-text-tertiary'>taxa {brl(l.taxa)}</span> : null}
        </span>
      ),
    },
```

- [ ] **Step 4: Ordenar pelo valor exibido**

Na chave de ordenação da lista, troque:

```ts
        case 'valor': return l.valor;
```

por:

```ts
        case 'valor': return totalLancamento(l);
```

- [ ] **Step 5: Verificar e commitar**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

```bash
git add lib/carteira.ts components/Painel.tsx
git commit -m "refactor: centralize entry totals with fees"
```

---

### Task 4: Taxa no assistente

**Files:**
- Modify: `app/api/chat/route.ts`
- Modify: `lib/chat-blocos.ts`
- Modify: `components/ChatBlocos.tsx`

- [ ] **Step 1: Adicionar `taxa` aos schemas das ferramentas**

Em `registrar_compra`, `registrar_venda` e `propor_lancamento`, adicione em `properties`:

```ts
        taxa: { type: 'number', description: 'Taxa cobrada pela corretora em reais (opcional). Nao inclua a taxa no valor.' },
```

- [ ] **Step 2: Calcular e gravar a taxa na compra**

No handler de `registrar_compra`, depois do bloco de `c`:

```ts
      const taxa = Number(r2(Math.max(0, num(input.taxa) ?? 0)));
```

Inclua no insert:

```ts
        data, quantidade: q8(c.qtd), valor: Number(r2(c.valor)), taxa, cotacao: q8(c.cot),
```

Inclua no texto e no bloco `ui`:

```ts
        texto: `Compra registrada: ${simbolo} na ${plataforma} em ${data}. Valor R$ ${r2(c.valor)}, taxa R$ ${r2(taxa)}, quantidade ${q8(c.qtd)}, cotacao R$ ${r2(c.cot)}.`,
```

```ts
          valor: Number(r2(c.valor)),
          taxa,
          cotacao: q8(c.cot),
```

- [ ] **Step 3: Calcular e gravar a taxa na venda**

No handler de `registrar_venda`, depois de `const c = completarCompra(...)` e da validação:

```ts
      const taxa = Number(r2(Math.max(0, num(input.taxa) ?? 0)));
      if (taxa >= c.valor) return { texto: 'A taxa nao pode ser maior ou igual ao valor da venda.' };
```

No objeto `novo`, troque `taxa: 0` por `taxa,`.

No insert:

```ts
        data, quantidade: novo.quantidade, valor: novo.valor, taxa: novo.taxa, cotacao: novo.cotacao,
```

No texto e no `ui`, adicione a taxa:

```ts
        texto: `Venda registrada: ${novo.quantidade} ${simbolo} na ${pos.plataforma} em ${data}. Recebido R$ ${r2(novo.valor - novo.taxa)} (taxa R$ ${r2(novo.taxa)}), cotacao R$ ${r2(novo.cotacao)}, preco medio R$ ${r2(pos.medio)}, resultado R$ ${r2(lucro)}. Saldo restante: ${q8(pos.saldo - novo.quantidade)} ${simbolo}.`,
```

```ts
          valor: novo.valor,
          taxa: novo.taxa,
          cotacao: novo.cotacao,
```

- [ ] **Step 4: Propagar a taxa na confirmação**

No handler de `propor_lancamento`, calcule:

```ts
      const taxa = Number(r2(Math.max(0, num(input.taxa) ?? 0)));
```

E inclua `taxa,` no bloco `ui` de confirmação.

No handler da confirmação (`body.confirmacao`), adicione ao `entrada`:

```ts
      ...(operacao === 'ganho' ? {} : { taxa: c.taxa ?? 0 }),
```

- [ ] **Step 5: Atualizar os tipos dos blocos**

Em `lib/chat-blocos.ts`, adicione `taxa?: number;` em `BlocoConfirmacao` (após `valor`) e no bloco `lancamento` (após `valor`).

- [ ] **Step 6: Mostrar a taxa nos cards**

Em `components/ChatBlocos.tsx`, no `CardLancamento`, após a linha do Valor:

```tsx
        {(b.taxa ?? 0) > 0 ? <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Taxa</span><strong className='text-text-primary'>{brl(b.taxa!)}</strong></div> : null}
```

E no `CardConfirmacao`, após a linha do Valor:

```tsx
        {(b.taxa ?? 0) > 0 ? <div className='flex justify-between gap-2'><span className='text-text-tertiary'>Taxa</span><strong className='text-text-primary'>{brl(b.taxa!)}</strong></div> : null}
```

- [ ] **Step 7: Atualizar o prompt do assistente**

Na seção `LANÇAMENTOS`, compra, acrescente:

```text
  A taxa é opcional e separada: se o usuário citar taxa, preencha taxa; o valor (valor_investido) continua bruto, sem a taxa.
```

Na venda, acrescente:

```text
  Se houver taxa, preencha taxa e mantenha valor_recebido bruto; o sistema desconta a taxa do resultado.
```

Em `DADOS OBRIGATÓRIOS`, acrescente:

```text
  A taxa nunca é obrigatória; não pergunte por ela se o usuário não mencionou.
```

Na seção `COMPROVANTES EM IMAGEM`, troque a linha que manda embutir a taxa no valor por:

```text
  Leia a taxa separadamente, em reais, e preencha taxa. O valor continua bruto (sem taxa); se a nota mostrar apenas o total já com a taxa, derive valor = total - taxa.
```

- [ ] **Step 8: Incluir a taxa no histórico do `consultar_carteira`**

Para o assistente conseguir explicar valores líquidos de lançamentos passados,
inclua a taxa no payload de `ultimos_lancamentos` em `app/api/chat/route.ts`:

```ts
        quantidade: l.quantidade, valor: l.valor, taxa: l.taxa, cotacao: l.cotacao,
```

- [ ] **Step 9: Verificar e commitar**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

```bash
git add app/api/chat/route.ts lib/chat-blocos.ts components/ChatBlocos.tsx
git commit -m "feat: support fees in the assistant"
```

---

### Task 5: Verificação final

**Files:**
- Nenhum (apenas verificação)

- [ ] **Step 1: Rodar checagem de tipos**

Run: `npx tsc --noEmit`
Expected: sem saída de erro.

- [ ] **Step 2: Rodar build**

Run: `npm run build`
Expected: build conclui e as rotas `/`, `/nova`, `/editar/[id]`, `/assistente`, `/analise`, `/conta` aparecem.

- [ ] **Step 3: Banco e edge function**

Executar `scripts/taxa.sql` no SQL Editor do Supabase (antes de testar lançamentos).
Expected: coluna `taxa` criada; lançamentos antigos com `0`.

Depois, publicar a edge function que também mudou:

```bash
npx supabase functions deploy analises
```

Sem isso, a tela `/analise` continua com o cálculo antigo, sem taxa.

- [ ] **Step 4: Teste manual**

1. Compra de 1 BTC a R$ 100.000 com taxa R$ 50: cartão mostra “Total pago R$ 100.050,00”; posição tem custo R$ 100.050 e preço médio R$ 100.050.
2. Venda de 1 BTC a R$ 110.000 com taxa R$ 100: resumo mostra “Total recebido R$ 109.900,00” e resultado R$ 9.850 (109.900 − 100.050).
3. Editar a compra e conferir que a taxa volta preenchida.
4. Lançamento antigo (taxa 0) continua com os mesmos valores.
5. Assistente: “comprei 0,01 BTC a 300 mil com 20 de taxa” → registra valor bruto e taxa 20; card mostra a taxa.
6. Assistente: comprovante em imagem com taxa → card de confirmação com taxa separada e total correto.
7. Venda com taxa ≥ valor: formulário e assistente recusam com mensagem clara.

- [ ] **Step 5: Commit final (somente se algo mudou na verificação)**

```bash
git status --short
```

Se não houver alterações pendentes, nada a commitar.
