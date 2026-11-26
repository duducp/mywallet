# Novo Lançamento em Modal — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Abrir o formulário de novo lançamento em modal no painel, tela cheia no mobile, reutilizando `FormLancamento`.

**Spec:** `docs/superpowers/specs/2026-11-26-novo-lancamento-modal-design.md`

---

### Task 1: Props no formulário

**Files:** `components/FormLancamento.tsx`

- [ ] Adicionar tipo `Props` e trocar a assinatura:

```ts
type Props = {
  id?: string;
  inicial?: { tipo?: Tipo; simbolo?: string; plataforma?: string };
  onFechar?: () => void;
  onSalvo?: () => void;
  modal?: boolean;
};

export default function FormLancamento({ id, inicial, onFechar, onSalvo, modal = false }: Props) {
```

- [ ] Estado inicial do tipo considerando `inicial.tipo`.
- [ ] Estado inicial de `f` considerando `inicial.simbolo`/`inicial.plataforma`.
- [ ] `const fechar = () => { if (onFechar) onFechar(); else router.push('/'); };`
- [ ] Raiz: `className={`pagina${modal ? ' pagina-modal' : ''}`}`.
- [ ] Botão voltar do topo: `onClick={fechar}`.
- [ ] Após gravar: `if (onSalvo) onSalvo(); else router.push('/');`

- [ ] Verificar: `npx tsc --noEmit`
- [ ] Commit: `feat: allow embedded launch form`

---

### Task 2: Modal no painel

**Files:** `components/Painel.tsx`

- [ ] Importar `FormLancamento`.
- [ ] Estado:

```ts
const [novo, setNovo] = useState<{ tipo: 'compra' | 'venda' | 'ganho'; simbolo?: string; plataforma?: string } | null>(null);
```

- [ ] `useEffect` para `Esc` e travar scroll do body enquanto `novo`.
- [ ] FAB: `onClick={() => setNovo({ tipo: 'compra' })}`.
- [ ] `irVender`: `setNovo({ tipo: 'venda', simbolo, plataforma })`.
- [ ] Renderizar antes dos FABs:

```tsx
{novo && (
  <div className='overlay modal-lancamento' onClick={() => setNovo(null)}>
    <div className='dialogo lancamento-modal' onClick={(e) => e.stopPropagation()}>
      <FormLancamento
        modal
        inicial={novo}
        onFechar={() => setNovo(null)}
        onSalvo={() => { setNovo(null); carregar(); }}
      />
    </div>
  </div>
)}
```

- [ ] Verificar: `npx tsc --noEmit`
- [ ] Commit: `feat: open new entry as modal on dashboard`

---

### Task 3: CSS

**Files:** `app/globals.css`

- [ ] Adicionar:

```css
.overlay.modal-lancamento { padding:24px; }
.lancamento-modal { max-width:720px; padding:20px; max-height:calc(100vh - 48px); overflow-y:auto; }
.pagina-modal { max-width:none; min-height:0; }
@media (max-width:520px) {
  .overlay.modal-lancamento { padding:0; }
  .lancamento-modal { max-width:none; width:100%; height:100%; max-height:none; border:0; border-radius:0; padding:16px; }
}
```

- [ ] Build: `npm run build`
- [ ] Commit: `style: modal layout for new entry`

---

### Task 4: Verificação e deploy

- [ ] Manual: FAB abre compra; Vender pré-preenche; salvar fecha e atualiza;
      Esc e clique fora fecham; `/nova` e chat seguem iguais; mobile tela cheia.
- [ ] `git push origin main`; conferir deploy `READY`.
