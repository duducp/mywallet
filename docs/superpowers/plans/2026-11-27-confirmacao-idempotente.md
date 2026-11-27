# Confirmação idempotente de lançamento — plano

**Goal:** impedir lançamento duplicado ao confirmar o mesmo card mais de uma vez.

**Arquitetura:** id UUID por bloco de proposta, persistido na mensagem e em
`lancamentos.confirmacao_id` (único por usuário); servidor responde idempotente
e a UI desabilita cards já confirmados.

**Tech:** Next.js 15, TypeScript, Supabase/Postgres, assistant-ui.

---

### Task 1: Banco e servidor

**Files:** Create `scripts/confirmacao-idempotente.sql`; modify `app/api/chat/route.ts`.

- [ ] **Step 1: script SQL**

```sql
-- Idempotência da confirmação de lançamentos vindos do assistente.
alter table public.lancamentos add column if not exists confirmacao_id text;

create unique index if not exists lancamentos_confirmacao_unica
  on public.lancamentos (user_id, confirmacao_id)
  where confirmacao_id is not null;
```

- [ ] **Step 2: gerar o id na proposta**

No handler de `propor_lancamento`, antes do `return`, adicione:

```ts
      const id = crypto.randomUUID();
```

E inclua `id,` no bloco `ui` de confirmação (antes de `operacao`).

- [ ] **Step 3: repassar o id na confirmação**

No handler de `body.confirmacao`, depois de montar `entrada`:

```ts
    const confirmacaoId = txt(c.id);
    if (confirmacaoId) entrada.confirmacao_id = confirmacaoId;
```

Antes de `executar`, adicione a checagem:

```ts
    if (confirmacaoId) {
      const { data: existente } = await sb
        .from('lancamentos')
        .select('id')
        .eq('confirmacao_id', confirmacaoId)
        .maybeSingle();
      if (existente) {
        return Response.json({ resposta: 'Este lançamento já foi confirmado.', mudou: false, jaConfirmado: true });
      }
    }
```

- [ ] **Step 4: gravar o id nos inserts**

Em `registrar_compra`, `registrar_venda` e `registrar_ganho`, inclua no insert:

```ts
        ...(input.confirmacao_id ? { confirmacao_id: String(input.confirmacao_id) } : {}),
```

- [ ] **Step 5: tipos**

Em `lib/chat-blocos.ts`, adicione `id?: string;` em `BlocoConfirmacao`.

- [ ] **Step 6: verificar e commitar**

Run: `npx tsc --noEmit && npm run build`

```bash
git add scripts/confirmacao-idempotente.sql app/api/chat/route.ts lib/chat-blocos.ts
git commit -m "feat: make assistant entry confirmation idempotent"
```

---

### Task 2: Runtime e UI

**Files:** modify `lib/chat-runtime.ts`, `components/chat/blocos-ui.tsx`, `components/ChatBlocos.tsx`.

- [ ] **Step 1: aceitar `jaConfirmado`**

Em `lib/chat-runtime.ts`, no tipo de `j`, adicione `jaConfirmado?: boolean;`.
Troque:

```ts
        if (!j?.mudou) throw new Error(mensagemAmigavel(String(j?.resposta ?? 'Não foi possível confirmar o lançamento.')));
```

por:

```ts
        if (!j?.mudou && !j?.jaConfirmado) {
          throw new Error(mensagemAmigavel(String(j?.resposta ?? 'Não foi possível confirmar o lançamento.')));
        }
```

- [ ] **Step 2: conjunto de ids confirmados**

Em `components/chat/blocos-ui.tsx`, dentro de `ParteBloco`:

```tsx
  const ids = useAuiState((s) => s.thread.messages
    .map((m) => {
      const c = (m.metadata?.custom ?? {}) as Record<string, unknown>;
      const conf = c.confirmacao as { id?: string } | undefined;
      return conf?.id ?? '';
    })
    .filter(Boolean)
    .join(','));
  const confirmados = new Set(ids ? ids.split(',') : []);
```

Passe `confirmados={confirmados}` para `ChatBlocos`.

- [ ] **Step 3: card inicia confirmado**

Em `components/ChatBlocos.tsx`:

- `Props` ganha `confirmados?: Set<string>;`
- repasse até `CardConfirmacao`.
- assinatura do card ganha `confirmados?: Set<string>;`
- estado inicial:

```ts
  const [estado, setEstado] = useState<'pendente' | 'confirmado' | 'cancelado'>(
    b.id && confirmados?.has(b.id) ? 'confirmado' : 'pendente',
  );
```

- [ ] **Step 4: verificar e commitar**

Run: `npx tsc --noEmit && npm run build`

```bash
git add lib/chat-runtime.ts components/chat/blocos-ui.tsx components/ChatBlocos.tsx
git commit -m "feat: disable already confirmed assistant cards"
```

---

### Task 3: Verificação final

- [ ] Run `npx tsc --noEmit && npm run build`.
- [ ] Aplicar `scripts/confirmacao-idempotente.sql` no Supabase.
- [ ] Teste manual: propor, confirmar, recarregar (card “Confirmado”), repetir o POST com o mesmo id (não cria outro), conferir que compra/venda/ganho antigos continuam funcionando.
