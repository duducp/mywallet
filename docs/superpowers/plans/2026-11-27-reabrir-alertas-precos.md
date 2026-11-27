# Reabrir o resumo de alterações de preço — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir reabrir, pelo header da Carteira, o resumo das últimas alterações de preço registradas na sessão do navegador.

**Architecture:** Um módulo `lib/historico-precos.ts` guarda até 10 resumos em `sessionStorage`. O `Painel` registra novos resumos mesmo com alertas silenciados, deixa de limpar o histórico ao fechar o modal e abre o resumo mais recente por um botão no header. Logout limpa a chave.

**Tech Stack:** Next.js 15, React 19, TypeScript, `solar-icon-set`, `sessionStorage`.

**Nota:** o projeto não possui suíte de testes; a verificação é `npx tsc --noEmit` + `npm run build` + teste manual, conforme `AGENTS.md`.

---

### Task 1: Módulo de histórico de preços

**Files:**
- Create: `lib/historico-precos.ts`

- [ ] **Step 1: Criar o módulo com tipos, persistência e limpeza**

```ts
export type MudancaPreco = {
  simbolo: string;
  nome: string;
  anterior: number;
  novo: number;
  variacao: number;
  saldo: number;
  impacto: number;
};

export type ResumoPrecos = {
  mudancas: MudancaPreco[];
  antes: { atual: number; naoReal: number; pct: number };
  depois: { atual: number; naoReal: number; pct: number };
  quando: number;
};

export const LIMITE_HISTORICO_PRECOS = 10;

const CHAVE = 'mywallet:historico-precos';

function ehNumero(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

function ehResumo(valor: unknown): valor is ResumoPrecos {
  if (!valor || typeof valor !== 'object') return false;
  const r = valor as Partial<ResumoPrecos>;
  if (!ehNumero(r.quando) || !Array.isArray(r.mudancas)) return false;
  if (!r.antes || !r.depois) return false;
  if (!ehNumero(r.antes.atual) || !ehNumero(r.antes.naoReal) || !ehNumero(r.antes.pct)) return false;
  if (!ehNumero(r.depois.atual) || !ehNumero(r.depois.naoReal) || !ehNumero(r.depois.pct)) return false;
  return r.mudancas.every((m) => !!m
    && typeof m.simbolo === 'string'
    && typeof m.nome === 'string'
    && ehNumero(m.anterior)
    && ehNumero(m.novo)
    && ehNumero(m.variacao)
    && ehNumero(m.saldo)
    && ehNumero(m.impacto));
}

/** Histórico da sessão; devolve [] se o armazenamento estiver ausente ou inválido. */
export function lerHistoricoPrecos(): ResumoPrecos[] {
  if (typeof window === 'undefined') return [];
  try {
    const bruto = sessionStorage.getItem(CHAVE);
    if (!bruto) return [];
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) return [];
    return lista.filter(ehResumo).slice(-LIMITE_HISTORICO_PRECOS);
  } catch {
    return [];
  }
}

export function guardarHistoricoPrecos(lista: ResumoPrecos[]) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(lista.slice(-LIMITE_HISTORICO_PRECOS)));
  } catch {
    // Armazenamento cheio ou indisponível: o histórico fica só em memória.
  }
}

export function limparHistoricoPrecos() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(CHAVE);
  } catch {
    // Sem o que limpar/indisponível.
  }
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros.

- [ ] **Step 3: Commit**

```bash
git add lib/historico-precos.ts
git commit -m "feat: add session price history store"
```

---

### Task 2: Ligar o Painel ao novo módulo

**Files:**
- Modify: `components/Painel.tsx` (imports, tipos removidos, estado, efeito de montagem)

- [ ] **Step 1: Importar o módulo e remover os tipos locais**

Na linha 12, logo após o import de `@/lib/alertas-precos`, adicione:

```ts
import { guardarHistoricoPrecos, lerHistoricoPrecos, LIMITE_HISTORICO_PRECOS, type MudancaPreco, type ResumoPrecos } from '@/lib/historico-precos';
```

Remova de `components/Painel.tsx` o bloco:

```ts
type MudancaPreco = { simbolo: string; nome: string; anterior: number; novo: number; variacao: number; saldo: number; impacto: number };
type ResumoPrecos = {
  mudancas: MudancaPreco[];
  antes: { atual: number; naoReal: number; pct: number };
  depois: { atual: number; naoReal: number; pct: number };
  quando: number;
};

const LIMITE_HISTORICO_PRECOS = 10;
```

- [ ] **Step 2: Adicionar o ref do último resumo auto-aberto**

Logo abaixo de `const modalPrecosAbertoRef = useRef(false);` (linha ~166), adicione:

```ts
const ultimoResumoVistoRef = useRef<number | null>(null);
```

- [ ] **Step 3: Carregar o histórico no mount**

Logo abaixo do efeito que restaura `silencioAte` e `modoAlerta`:

```ts
  useEffect(() => {
    setSilencioAte(silenciadoAte());
    setModoAlerta(lerModoAlerta());
  }, []);
```

adicione:

```ts
  useEffect(() => {
    const historico = lerHistoricoPrecos();
    if (!historico.length) return;
    ultimoResumoVistoRef.current = historico[historico.length - 1]?.quando ?? null;
    atualizacoesRef.current = historico;
    setAtualizacoes(historico);
  }, []);
```

- [ ] **Step 4: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sem erros (o histórico ainda não é gravado; comportamento igual ao atual).

- [ ] **Step 5: Commit**

```bash
git add components/Painel.tsx
git commit -m "refactor: use session price history types in wallet panel"
```

---

### Task 3: Registrar histórico e parar de descartá-lo ao fechar

**Files:**
- Modify: `components/Painel.tsx` (bloco de detecção em `carregar`, efeito de auto-abertura, `fecharPrecos`)

- [ ] **Step 1: Gravar sempre e alertar só quando não silenciado**

Substitua o bloco abaixo, dentro de `carregar`:

```ts
          if (!repetida && !precosSilenciados()) {
            const lista = [...atualizacoesRef.current, resumo].slice(-LIMITE_HISTORICO_PRECOS);
            atualizacoesRef.current = lista;
            setAtualizacoes(lista);
            setIndiceAtualizacao(lista.length - 1);

            if (lerModoAlerta() === 'modal') {
              const podeAbrir = document.visibilityState === 'visible'
                && (!document.querySelector('[role="dialog"]') || modalPrecosAbertoRef.current);
              if (podeAbrir) {
                modalPrecosAbertoRef.current = true;
                setModalPrecosAberto(true);
              }
            } else {
              const primeiro = resumo.mudancas[0];
              const texto = resumo.mudancas.length === 1 && primeiro
                ? `Preços atualizados: ${primeiro.simbolo} agora ${brl(primeiro.novo)}`
                : `Preços atualizados: ${resumo.mudancas.length} ativos`;
              mostrar(texto, 'info', { acao: { rotulo: 'Ver', onClick: abrirResumoPrecos } });
            }
          }
```

por:

```ts
          if (!repetida) {
            const lista = [...atualizacoesRef.current, resumo].slice(-LIMITE_HISTORICO_PRECOS);
            atualizacoesRef.current = lista;
            setAtualizacoes(lista);
            guardarHistoricoPrecos(lista);
            setIndiceAtualizacao(lista.length - 1);

            const silenciado = precosSilenciados();
            if (silenciado || lerModoAlerta() === 'toast') {
              // Silenciado: só grava para consulta manual. Toast: já avisou.
              ultimoResumoVistoRef.current = resumo.quando;
              if (!silenciado) {
                const primeiro = resumo.mudancas[0];
                const texto = resumo.mudancas.length === 1 && primeiro
                  ? `Preços atualizados: ${primeiro.simbolo} agora ${brl(primeiro.novo)}`
                  : `Preços atualizados: ${resumo.mudancas.length} ativos`;
                mostrar(texto, 'info', { acao: { rotulo: 'Ver', onClick: abrirResumoPrecos } });
              }
            } else {
              const podeAbrir = document.visibilityState === 'visible'
                && (!document.querySelector('[role="dialog"]') || modalPrecosAbertoRef.current);
              if (podeAbrir) {
                ultimoResumoVistoRef.current = resumo.quando;
                modalPrecosAbertoRef.current = true;
                setModalPrecosAberto(true);
              }
            }
          }
```

- [ ] **Step 2: Só auto-abrir resumos novos**

Substitua o efeito:

```ts
  useEffect(() => {
    if (modalPrecosAberto || !visivel || !atualizacoes.length) return;
    if (filtrosAbertos || apagarAlvo || modalAnaliseAberto) return;
    if (lerModoAlerta() !== 'modal') return;
    modalPrecosAbertoRef.current = true;
    setIndiceAtualizacao(atualizacoes.length - 1);
    setModalPrecosAberto(true);
  }, [atualizacoes, visivel, filtrosAbertos, apagarAlvo, modalPrecosAberto, modalAnaliseAberto]);
```

por:

```ts
  useEffect(() => {
    if (modalPrecosAberto || !visivel || !atualizacoes.length) return;
    if (filtrosAbertos || apagarAlvo || modalAnaliseAberto) return;
    if (lerModoAlerta() !== 'modal') return;
    const ultima = atualizacoes[atualizacoes.length - 1];
    if (!ultima || ultima.quando === ultimoResumoVistoRef.current) return;
    ultimoResumoVistoRef.current = ultima.quando;
    modalPrecosAbertoRef.current = true;
    setIndiceAtualizacao(atualizacoes.length - 1);
    setModalPrecosAberto(true);
  }, [atualizacoes, visivel, filtrosAbertos, apagarAlvo, modalPrecosAberto, modalAnaliseAberto]);
```

- [ ] **Step 3: Parar de limpar o histórico ao fechar**

Substitua:

```ts
  function fecharPrecos() {
    modalPrecosAbertoRef.current = false;
    atualizacoesRef.current = [];
    setModalPrecosAberto(false);
    setAtualizacoes([]);
    setIndiceAtualizacao(0);
    setMostrarTodosAtivos(false);
  }
```

por:

```ts
  function fecharPrecos() {
    modalPrecosAbertoRef.current = false;
    setModalPrecosAberto(false);
    setMostrarTodosAtivos(false);
  }
```

- [ ] **Step 4: Verificar tipos e build**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

- [ ] **Step 5: Commit**

```bash
git add components/Painel.tsx
git commit -m "feat: keep price change summaries after closing the dialog"
```

---

### Task 4: Botão no header para reabrir

**Files:**
- Modify: `components/Painel.tsx` (import do ícone e ações do `PageHeader`)

- [ ] **Step 1: Importar o ícone de histórico**

Na linha 5, inclua `HistoryLinear` na lista importada de `solar-icon-set`:

```ts
import { AddCircleLinear, AltArrowDownLinear, AltArrowLeftLinear, AltArrowRightLinear, AltArrowUpLinear, BellOffLinear, CloseCircleLinear, FilterLinear, HistoryLinear, MoneyBagLinear, PenLinear, RefreshLinear, TrashBinTrashLinear } from 'solar-icon-set';
```

- [ ] **Step 2: Renderizar o botão antes do sino de silêncio**

As ações do header aparecem quando houver timestamp, histórico ou silêncio ativo. O botão de histórico vem antes do sino de silêncio, com 8px de separação; no mobile o timestamp empilha acima dos botões.

```tsx
        acoes={atualizadoEm || atualizacoes.length || silencioAte > Date.now() ? (
          <div className='flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2'>
            {atualizadoEm ? (
              <p
                className='flex items-center gap-1.5 text-end text-caption-1-regular text-text-tertiary'
                title={new Date(atualizadoEm).toLocaleString('pt-BR')}
              >
                <RefreshLinear size={13} className='shrink-0' aria-hidden />
                <span className='tabular-nums lg:hidden'>Atualizado {atualizacaoCurta(atualizadoEm)}</span>
                <span className='hidden lg:inline'>Atualizado em {formatarAtualizacao(atualizadoEm)}</span>
              </p>
            ) : null}
            {atualizacoes.length || silencioAte > Date.now() ? (
              <div className='flex items-center gap-2'>
                {atualizacoes.length ? (
                  <IconeBotao
                    icone={HistoryLinear}
                    rotulo={atualizacoes.length > 1 ? `Ver últimas alterações de preço (${atualizacoes.length})` : 'Ver última alteração de preço'}
                    onClick={abrirResumoPrecos}
                    tamanho={18}
                  />
                ) : null}
                {silencioAte > Date.now() ? (
                  <IconeBotao
                    icone={BellOffLinear}
                    rotulo={`Alertas silenciados até ${new Date(silencioAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Reativar`}
                    onClick={reativarNoPainel}
                    tamanho={18}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
```

- [ ] **Step 3: Verificar tipos e build**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

- [ ] **Step 4: Commit**

```bash
git add components/Painel.tsx
git commit -m "feat: add header button to reopen price change summaries"
```

---

### Task 5: Limpar o histórico no logout

**Files:**
- Modify: `lib/cache.ts`
- Modify: `components/ui/app-shell.tsx`
- Modify: `app/conta/page.tsx`
- Modify: `components/ui/shell-gate.tsx`

O `ShellGate` também precisa limpar o histórico quando a sessão cai
(`onAuthStateChange` sem sessão), não só o botão explícito de sair. Para não
repetir a limpeza em três lugares, centralize num helper.

- [ ] **Step 1: Criar o helper em `lib/cache.ts`**

Adicione o import e o helper:

```ts
import { limparHistoricoPrecos } from '@/lib/historico-precos';

// Limpa tudo o que é local da conta: cache em memória e histórico da sessão.
export const limparSessaoLocal = () => {
  limparCache();
  limparHistoricoPrecos();
};
```

O arquivo fica:

```ts
import type { Cotacao, Lancamento } from '@/lib/supabase';
import { limparHistoricoPrecos } from '@/lib/historico-precos';

// Guarda em memória o que já foi carregado, para as telas de cadastro abrirem na hora.
// Some ao sair da conta.
let dados: { lancs: Lancamento[]; cots: Cotacao[] } | null = null;

export const lerCache = () => dados;
export const guardarCache = (lancs: Lancamento[], cots: Cotacao[]) => { dados = { lancs, cots }; };
export const limparCache = () => { dados = null; };

// Limpa tudo o que é local da conta: cache em memória e histórico da sessão.
export const limparSessaoLocal = () => {
  limparCache();
  limparHistoricoPrecos();
};
```

- [ ] **Step 2: Usar o helper no AppShell**

Em `components/ui/app-shell.tsx`, troque a importação:

```ts
import { limparCache } from '@/lib/cache';
```

por:

```ts
import { limparSessaoLocal } from '@/lib/cache';
```

E dentro de `sair()`, troque `limparCache();` por:

```ts
    limparSessaoLocal();
```

- [ ] **Step 3: Usar o helper na página Conta**

Em `app/conta/page.tsx`, troque a importação:

```ts
import { limparCache } from '@/lib/cache';
```

por:

```ts
import { limparSessaoLocal } from '@/lib/cache';
```

E dentro de `sair()`, troque `limparCache();` por:

```ts
    limparSessaoLocal();
```

- [ ] **Step 4: Usar o helper no ShellGate**

Em `components/ui/shell-gate.tsx`, troque a importação:

```ts
import { limparCache } from '@/lib/cache';
```

por:

```ts
import { limparSessaoLocal } from '@/lib/cache';
```

E troque:

```ts
      if (!s) limparCache();
```

por:

```ts
      if (!s) limparSessaoLocal();
```

- [ ] **Step 5: Verificar tipos e build**

Run: `npx tsc --noEmit && npm run build`
Expected: sem erros; build conclui.

- [ ] **Step 6: Commit**

```bash
git add lib/cache.ts components/ui/app-shell.tsx app/conta/page.tsx components/ui/shell-gate.tsx
git commit -m "feat: clear price history on logout and session loss"
```

---

### Task 6: Verificação final

**Files:**
- Nenhum (apenas verificação)

- [ ] **Step 1: Rodar checagem de tipos**

Run: `npx tsc --noEmit`
Expected: sem saída de erro.

- [ ] **Step 2: Rodar build de produção**

Run: `npm run build`
Expected: build conclui e a lista de rotas inclui `/`, `/analise`, `/conta`, `/assistente`, `/nova`.

- [ ] **Step 3: Teste manual (roteiro)**

Com `npm run dev`:

1. Abra a Carteira e espere a sincronização de preços (ou force mudança de cotação no Supabase).
2. Feche o modal “Preços atualizados”.
3. Confirme que o botão de histórico aparece no header ao lado de “Atualizado em” e reabre o resumo mais recente.
4. Recarregue a página: o botão continua e não abre o modal sozinho.
5. Navegue para `/analise` e volte: o botão continua.
6. Em Conta → Alertas de preço, silencie por 30 min; gere nova mudança e confirme que nenhum modal/toast aparece, mas o botão de histórico passa a mostrar o novo resumo.
7. Saia da conta e entre de novo: o botão de histórico não deve reaparecer (histórico limpo).

- [ ] **Step 4: Commit final (somente se algo mudou na verificação)**

```bash
git status --short
```

Se não houver alterações pendentes, nada a commitar.
