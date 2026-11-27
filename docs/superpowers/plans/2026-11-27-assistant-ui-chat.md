# Assistente com assistant-ui — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o miolo do chat pelo assistant-ui (`@assistant-ui/react`), preservando `/api/chat`, os blocos de UI, a persistência por usuário, anexos, voz, contador de uso e os três modos de exibição.

**Architecture:** `useLocalRuntime` + `ChatModelAdapter` que fala o SSE atual. Histórico, anexos e ditado entram como adapters. Os componentes do `Thread` são source-owned em `components/chat/`, re-estilizados com tokens BoardUI. `components/Chat.tsx` fica só com o shell.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind v4 + tokens BoardUI, `@assistant-ui/react@^0.15`, Supabase.

**Testes:** o projeto não tem suíte automatizada e o `AGENTS.md` proíbe inventar uma. A verificação de cada tarefa é `npx tsc --noEmit`, `npm run build` e o checklist manual da tarefa 9.

**Spec:** `docs/superpowers/specs/2026-11-27-assistant-ui-chat-design.md`

---

### Task 1: Baseline e dependência

**Files:**
- Modify: `package.json`, `package-lock.json`

- [ ] **Step 1: Medir o build atual**

Run: `npm run build 2>&1 | tail -40`

Anote o `First Load JS` das rotas `/` e `/assistente` para comparar depois.

- [ ] **Step 2: Instalar o assistant-ui**

Run: `npm install @assistant-ui/react@^0.15.38`

- [ ] **Step 3: Conferir os exports que o plano usa**

Run:

```sh
grep -n "useLocalRuntime\|AssistantRuntimeProvider\|ExportedMessageRepository\|ThreadMessageLike\|AttachmentAdapter\|ThreadHistoryAdapter\|WebSpeechDictationAdapter" node_modules/@assistant-ui/react/dist/index.d.ts | head -20
```

Esperado: todos os nomes presentes. Se algum não estiver exportado no pacote `react`, ele vem de `@assistant-ui/core` e o import deve ser ajustado (a dependência transitiva está instalada).

- [ ] **Step 4: Conferir os nomes dos primitives**

Run:

```sh
grep -n "AddAttachment\|Attachments\|AttachmentDropzone\|Dictate\|StopDictation\|ScrollToBottom\|RefreshRun\|canCancel\|capabilities" node_modules/@assistant-ui/react/dist/index.d.ts | head -20
```

Esperado: os primitives citados existem em `ComposerPrimitive`, `ThreadPrimitive` e `ActionBarPrimitive`.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add assistant-ui react package"
```

---

### Task 2: Extrair a compressão de imagem

**Files:**
- Create: `lib/imagem.ts`
- Modify: `components/Chat.tsx` (remove a função local; ela deixa de ser usada na tarefa 8)

- [ ] **Step 1: Criar o helper**

```ts
// lib/imagem.ts
'use client';

// Reduz a foto (máx. 1600 px) e converte para JPEG antes de enviar.
export async function comprimirImagem(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error('Não consegui abrir essa imagem. Tente uma foto ou print em JPG ou PNG.'));
      i.src = url;
    });
    const esc = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * esc));
    c.height = Math.max(1, Math.round(img.height * esc));
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Não consegui processar a imagem.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let q = 0.85;
    let data = c.toDataURL('image/jpeg', q);
    while (data.length > 3000000 && q > 0.4) {
      q -= 0.15;
      data = c.toDataURL('image/jpeg', q);
    }
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
```

- [ ] **Step 2: Apontar o `Chat.tsx` para o helper**

No topo do arquivo, adicione `import { comprimirImagem } from '@/lib/imagem';` e troque a chamada `await comprimir(f)` por `await comprimirImagem(f)`. Remova a função `comprimir` local inteira (linhas 51–86 do arquivo atual).

- [ ] **Step 3: Verificar**

Run: `npx tsc --noEmit`

Esperado: sem erros.

- [ ] **Step 4: Commit**

```bash
git add lib/imagem.ts components/Chat.tsx
git commit -m "refactor: extract image compression helper"
```

---

### Task 3: Histórico por usuário e migração

**Files:**
- Rewrite: `lib/chat-store.ts`

- [ ] **Step 1: Substituir o store pelo repositório do assistant-ui**

```ts
// lib/chat-store.ts
'use client';

import {
  ExportedMessageRepository,
  type ThreadHistoryAdapter,
  type ThreadMessage,
  type ThreadMessageLike,
} from '@assistant-ui/react';
import type { Bloco } from '@/lib/chat-blocos';

const MAX = 60;
const chave = (uid: string) => `mywallet:chat:v2:${uid}`;
const chaveAntiga = (uid: string) => `mywallet:chat:${uid}`;

type ItemSalvo = { parentId: string | null; message: ThreadMessage };
type Salvo = { headId: string | null; messages: ItemSalvo[] };

type MensagemAntiga = {
  role: 'user' | 'assistant';
  content: string;
  erro?: boolean;
  interrompido?: boolean;
  hora?: number;
  ui?: Bloco[];
};

function semImagens(message: ThreadMessage): ThreadMessage {
  return {
    ...message,
    content: Array.isArray(message.content)
      ? message.content.filter((p) => p.type !== 'image')
      : message.content,
    attachments: undefined,
  } as ThreadMessage;
}

function serializar(message: ThreadMessage) {
  return { ...semImagens(message), createdAt: message.createdAt.toISOString() };
}

function desserializar(bruto: { createdAt?: string } & Record<string, unknown>): ThreadMessage {
  return { ...bruto, createdAt: new Date(bruto.createdAt ?? Date.now()) } as ThreadMessage;
}

export function lerHistorico(uid: string): Salvo {
  if (typeof window === 'undefined') return { headId: null, messages: [] };
  try {
    const bruto = localStorage.getItem(chave(uid));
    if (!bruto) return { headId: null, messages: [] };
    const lido = JSON.parse(bruto) as { headId?: string | null; messages?: { parentId?: string | null; message: Record<string, unknown> }[] };
    const messages = (lido.messages ?? []).map((i) => ({
      parentId: i.parentId ?? null,
      message: desserializar(i.message),
    }));
    return { headId: lido.headId ?? messages.at(-1)?.message.id ?? null, messages };
  } catch {
    return { headId: null, messages: [] };
  }
}

function gravar(uid: string, salvo: Salvo) {
  if (typeof window === 'undefined') return;
  const messages = salvo.messages.slice(-MAX).map((i) => ({ ...i }));
  // Ao podar, o primeiro item pode apontar para um pai que não existe mais.
  if (messages.length && !messages.some((i) => i.message.id === messages[0].parentId)) {
    messages[0].parentId = null;
  }
  localStorage.setItem(chave(uid), JSON.stringify({
    headId: salvo.headId ?? messages.at(-1)?.message.id ?? null,
    messages: messages.map((i) => ({ parentId: i.parentId, message: serializar(i.message) })),
  }));
}

export function limparHistorico(uid: string) {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(chave(uid));
  localStorage.removeItem(chaveAntiga(uid));
}

function migrarLegado(uid: string) {
  if (typeof window === 'undefined') return;
  const antigo = localStorage.getItem(chaveAntiga(uid));
  if (!antigo) return;
  try {
    const lista = JSON.parse(antigo) as MensagemAntiga[];
    const likes: ThreadMessageLike[] = lista.map((m) => ({
      role: m.role,
      createdAt: new Date(m.hora ?? Date.now()),
      content: [
        ...(m.content ? [{ type: 'text' as const, text: m.content }] : []),
        ...(m.ui?.length ? [{ type: 'data' as const, name: 'ui', data: { blocos: m.ui } }] : []),
      ],
      ...(m.role === 'assistant'
        ? {
            status: m.erro
              ? { type: 'incomplete' as const, reason: 'error' as const }
              : { type: 'complete' as const, reason: 'stop' as const },
          }
        : {}),
    }));
    const repo = ExportedMessageRepository.fromArray(likes);
    gravar(uid, repo as Salvo);
    localStorage.removeItem(chaveAntiga(uid));
  } catch {
    // Conversão falhou: mantém a chave antiga intacta.
  }
}

export function criarHistorico(uid: string): ThreadHistoryAdapter {
  const upsert = (item: { parentId: string | null; message: ThreadMessage }) => {
    const salvo = lerHistorico(uid);
    const messages = [
      ...salvo.messages.filter((i) => i.message.id !== item.message.id),
      { parentId: item.parentId, message: item.message },
    ];
    gravar(uid, { headId: item.message.id, messages });
  };

  return {
    scopeId: uid,
    async load() {
      migrarLegado(uid);
      const salvo = lerHistorico(uid);
      return { headId: salvo.headId, messages: salvo.messages };
    },
    async append(item) {
      upsert(item);
    },
    async update(item) {
      upsert(item);
    },
    async delete(items) {
      const ids = new Set(items.map((i) => i.message.id));
      const salvo = lerHistorico(uid);
      const messages = salvo.messages.filter((i) => !ids.has(i.message.id));
      gravar(uid, { headId: messages.at(-1)?.message.id ?? null, messages });
    },
  };
}

export function assinarHistorico(uid: string, aoMudar: () => void) {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === chave(uid) || e.key === null) aoMudar();
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
```

- [ ] **Step 2: Verificar que ninguém mais usa o store antigo**

Run: `grep -rn "useMensagens\|definirMensagens\|carregarMensagens\|limparMensagens\|Mensagem" app components lib --include=*.ts --include=*.tsx | grep -v "chat-store.ts"`

Esperado: apenas `components/Chat.tsx` (que será reescrito na tarefa 8). Nenhum outro consumidor.

- [ ] **Step 3: Verificar tipos**

Run: `npx tsc --noEmit`

Esperado: pode falhar apenas em `components/Chat.tsx` por causa dos imports removidos. Anote os erros que sobrarem; eles somem na tarefa 8.

- [ ] **Step 4: Commit**

```bash
git add lib/chat-store.ts
git commit -m "feat: persist chat history per user with assistant-ui"
```

---

### Task 4: Adapter do modelo e anexos

**Files:**
- Create: `lib/chat-runtime.ts`

- [ ] **Step 1: Implementar o adapter**

```ts
// lib/chat-runtime.ts
'use client';

import type {
  AttachmentAdapter,
  ChatModelAdapter,
  ChatModelRunResult,
  ThreadMessage,
} from '@assistant-ui/react';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { fetchComSessao } from '@/lib/api';
import { comprimirImagem } from '@/lib/imagem';
import { hoje } from '@/lib/util';

type Evento = Record<string, unknown>;

function mensagemAmigavel(texto: string): string {
  if (/jwt|expected 3 parts|sess[ãa]o inv|401/i.test(texto)) return 'Sua sessão expirou. Entre de novo para continuar.';
  if (/failed to fetch|network|conex/i.test(texto)) return 'Sem conexão com o assistente. Verifique a internet e tente de novo.';
  if (/limite/i.test(texto)) return texto;
  return texto || 'Não consegui concluir agora. Tente de novo.';
}

async function* lerEventos(resp: Response): AsyncGenerator<Evento> {
  const reader = resp.body?.getReader();
  if (!reader) throw new Error('O assistente não devolveu uma resposta válida.');
  const dec = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += dec.decode(value, { stream: true });
    const partes = buffer.split('\n\n');
    buffer = partes.pop() ?? '';
    for (const parte of partes) {
      const linha = parte.split('\n').find((l) => l.startsWith('data: '));
      if (!linha) continue;
      try {
        yield JSON.parse(linha.slice(6)) as Evento;
      } catch {
        // Evento malformado: ignora.
      }
    }
  }
}

function textoDe(message: ThreadMessage): string {
  return message.content
    .map((p) => (p.type === 'text' ? p.text : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
}

function montarPedido(messages: readonly ThreadMessage[]) {
  const conversa = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: textoDe(m) }))
    .filter((m) => m.content);

  const resumo = conversa.length > 14
    ? conversa
        .slice(0, -12)
        .map((m) => `${m.role === 'user' ? 'Pedido' : 'Resposta'}: ${m.content.slice(0, 180)}`)
        .join('\n')
        .slice(-2000)
    : '';

  return { resumo, conversa };
}

function conteudo(texto: string, etapa?: string): ChatModelRunResult['content'] {
  return [
    ...(etapa && !texto ? [{ type: 'data' as const, name: 'etapa', data: { texto: etapa } }] : []),
    ...(texto ? [{ type: 'text' as const, text: texto }] : []),
  ];
}

function comBlocos(texto: string, ui: unknown): ChatModelRunResult['content'] {
  const blocos = Array.isArray(ui) ? (ui as Bloco[]) : [];
  return [
    { type: 'text' as const, text: texto },
    ...(blocos.length ? [{ type: 'data' as const, name: 'ui', data: { blocos } }] : []),
  ];
}

export function criarModelAdapter({
  onMudou,
  onUso,
}: {
  onMudou: () => void;
  onUso: () => void;
}): ChatModelAdapter {
  return {
    async *run({ messages, abortSignal }) {
      const ultima = messages.at(-1);
      const custom = (ultima?.metadata?.custom ?? {}) as Record<string, unknown>;

      if (custom.cancelar === true) {
        yield { content: [{ type: 'text', text: 'Tudo bem, não registrei nada.' }] };
        return;
      }

      const confirmacao = custom.confirmacao as BlocoConfirmacao | undefined;
      if (confirmacao) {
        yield { content: conteudo('', 'Registrando…') };
        const resp = await fetchComSessao('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: abortSignal,
          body: JSON.stringify({ hoje: hoje(), confirmacao }),
        });
        const j = await resp.json().catch(() => null);
        if (!resp.ok) throw new Error(j?.erro ?? 'Falha ao confirmar o lançamento.');
        if (j?.mudou) onMudou();
        onUso();
        yield { content: comBlocos(String(j?.resposta ?? 'Lançamento confirmado.'), j?.ui) };
        return;
      }

      const { resumo, conversa } = montarPedido(messages);
      const parteImagem = ultima?.role === 'user'
        ? ultima.content.find((p): p is { type: 'image'; image: string } => p.type === 'image')
        : undefined;
      const imagem = parteImagem?.image ?? null;

      let resp: Response;
      try {
        resp = await fetchComSessao('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: abortSignal,
          body: JSON.stringify({ hoje: hoje(), imagem, resumo, messages: conversa }),
        });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        throw new Error(mensagemAmigavel((e as Error).message));
      }

      if (!resp.ok) {
        const j = await resp.json().catch(() => null);
        throw new Error(mensagemAmigavel(j?.erro ?? 'Falha ao falar com o assistente.'));
      }

      let acumulado = '';
      let etapa = 'Pensando…';

      try {
        for await (const evento of lerEventos(resp)) {
          if (abortSignal.aborted) return;

          if (evento.tipo === 'delta') {
            acumulado += String(evento.texto ?? '');
            yield { content: conteudo(acumulado) };
          }
          if (evento.tipo === 'etapa') {
            etapa = String(evento.texto ?? 'Pensando…');
            yield { content: conteudo(acumulado, etapa) };
          }
          if (evento.tipo === 'erro') {
            throw new Error(mensagemAmigavel(String(evento.mensagem ?? 'Falha no assistente.')));
          }
          if (evento.tipo === 'fim') {
            const resposta = String(evento.resposta ?? acumulado);
            if (evento.mudou) onMudou();
            onUso();
            yield { content: comBlocos(resposta, evento.ui) };
            return;
          }
        }

        if (acumulado) {
          onUso();
          yield { content: comBlocos(acumulado, undefined) };
          return;
        }
        throw new Error('Não consegui concluir agora. Tente de novo.');
      } catch (e) {
        if ((e as Error).name === 'AbortError' || abortSignal.aborted) return;
        throw new Error(mensagemAmigavel((e as Error).message));
      }
    },
  };
}

export function criarAnexos(): AttachmentAdapter {
  const comprimidos = new Map<string, string>();

  return {
    accept: 'image/*',
    async add({ file }) {
      const id = crypto.randomUUID();
      comprimidos.set(id, await comprimirImagem(file));
      return {
        id,
        type: 'image',
        name: file.name || 'comprovante.jpg',
        contentType: 'image/jpeg',
        file,
        status: { type: 'requires-action' as const, reason: 'composer-send' as const },
      };
    },
    async send(attachment) {
      const image = comprimidos.get(attachment.id);
      comprimidos.delete(attachment.id);
      if (!image) throw new Error('Não consegui preparar essa imagem.');
      return {
        ...attachment,
        status: { type: 'complete' as const },
        content: [{ type: 'image' as const, image }],
      };
    },
    async remove(attachment) {
      comprimidos.delete(attachment.id);
    },
  };
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`

Esperado: sem erros novos em `lib/chat-runtime.ts`. Se `PendingAttachment.status.reason` divergir, rode `grep -n "requires-action" node_modules/@assistant-ui/core/dist/types/attachment.d.ts` e ajuste o literal para o valor aceito.

- [ ] **Step 3: Commit**

```bash
git add lib/chat-runtime.ts
git commit -m "feat: bridge the chat SSE endpoint to assistant-ui"
```

---

### Task 5: Provider do runtime e ações do chat

**Files:**
- Create: `components/chat/runtime-provider.tsx`
- Create: `components/chat/acoes.tsx`

- [ ] **Step 1: Criar o provider**

```tsx
// components/chat/runtime-provider.tsx
'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  AssistantRuntimeProvider,
  useAui,
  useLocalRuntime,
  WebSpeechDictationAdapter,
  type ThreadMessageLike,
} from '@assistant-ui/react';
import { assinarHistorico, criarHistorico, lerHistorico } from '@/lib/chat-store';
import { criarAnexos, criarModelAdapter } from '@/lib/chat-runtime';

type Props = {
  uid: string;
  onMudou: () => void;
  onUso: () => void;
  children: ReactNode;
};

function SincroniaAbas({ uid }: { uid: string }) {
  const aui = useAui();

  useEffect(
    () => assinarHistorico(uid, () => {
      const salvo = lerHistorico(uid);
      aui.thread.reset(salvo.messages.map((i) => i.message) as unknown as ThreadMessageLike[]);
    }),
    [aui, uid],
  );

  return null;
}

export function ChatRuntimeProvider({ uid, onMudou, onUso, children }: Props) {
  const callbacks = useRef({ onMudou, onUso });
  callbacks.current = { onMudou, onUso };

  const adapter = useMemo(
    () => criarModelAdapter({
      onMudou: () => callbacks.current.onMudou(),
      onUso: () => callbacks.current.onUso(),
    }),
    [],
  );
  const historico = useMemo(() => criarHistorico(uid), [uid]);
  const anexos = useMemo(() => criarAnexos(), []);

  const runtime = useLocalRuntime(adapter, {
    adapters: {
      history: historico,
      attachments: anexos,
      dictation: WebSpeechDictationAdapter.isSupported()
        ? new WebSpeechDictationAdapter({ language: 'pt-BR', interimResults: false })
        : undefined,
    },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SincroniaAbas uid={uid} />
      {children}
    </AssistantRuntimeProvider>
  );
}
```

- [ ] **Step 2: Criar o contexto de ações**

```tsx
// components/chat/acoes.tsx
'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAui } from '@assistant-ui/react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/ui/toast';
import { limparHistorico } from '@/lib/chat-store';
import type { BlocoConfirmacao } from '@/lib/chat-blocos';

type Uso = {
  hora: { usadas: number; limite: number };
  dia: { usadas: number; limite: number };
  imagens: { usadas: number; limite: number };
};

type Acoes = {
  confirmar: (b: BlocoConfirmacao) => void;
  cancelar: () => void;
  desfazer: (id: string) => Promise<void>;
  navegar: (destino: string) => void;
  novaConversa: () => void;
  enviarSugestao: (texto: string) => void;
  uso: Uso | null;
  uid: string;
};

const Ctx = createContext<Acoes | null>(null);

export function AcoesProvider({
  uid,
  uso,
  onMudou,
  children,
}: {
  uid: string;
  uso: Uso | null;
  onMudou: () => void;
  children: ReactNode;
}) {
  const aui = useAui();
  const router = useRouter();
  const { mostrar } = useToast();

  const acoes: Acoes = {
    confirmar: (b) => {
      aui.thread.append({
        role: 'user',
        content: 'Confirmar lançamento',
        metadata: { custom: { confirmacao: b } },
      });
    },
    cancelar: () => {
      aui.thread.append({
        role: 'user',
        content: 'Não, cancelar.',
        metadata: { custom: { cancelar: true } },
      });
    },
    desfazer: async (id) => {
      const { error } = await supabase.from('lancamentos').delete().eq('id', id);
      if (error) {
        mostrar('Não consegui desfazer: ' + error.message, 'erro');
        return;
      }
      mostrar('Lançamento desfeito.', 'sucesso');
      onMudou();
    },
    navegar: (destino) => router.push(destino),
    novaConversa: () => {
      limparHistorico(uid);
      aui.thread.reset();
    },
    enviarSugestao: (texto) => {
      aui.thread.append({ role: 'user', content: texto });
    },
    uso,
    uid,
  };

  return <Ctx.Provider value={acoes}>{children}</Ctx.Provider>;
}

export function useAcoes(): Acoes {
  const acoes = useContext(Ctx);
  if (!acoes) throw new Error('useAcoes precisa estar dentro de AcoesProvider');
  return acoes;
}
```

- [ ] **Step 3: Verificar tipos**

Run: `npx tsc --noEmit`

Esperado: sem erros novos. Se `aui.thread.append` reclamar do `metadata`, confira `CreateAppendMessage` em `node_modules/@assistant-ui/core/dist/types/message.d.ts` e passe `metadata: { custom: ... }` no formato aceito.

- [ ] **Step 4: Commit**

```bash
git add components/chat/runtime-provider.tsx components/chat/acoes.tsx
git commit -m "feat: add assistant-ui runtime provider for the chat"
```

---

### Task 6: Componentes do thread

**Files:**
- Create: `components/chat/thread.tsx`
- Create: `components/chat/blocos-ui.tsx`
- Create: `components/chat/erro.tsx`

- [ ] **Step 1: Criar o renderer dos blocos**

```tsx
// components/chat/blocos-ui.tsx
'use client';

import { useAuiState } from '@assistant-ui/react';
import ChatBlocos from '@/components/ChatBlocos';
import { useAcoes } from '@/components/chat/acoes';
import type { Bloco } from '@/lib/chat-blocos';

export function ParteBloco({ blocos }: { blocos: Bloco[] }) {
  const { confirmar, cancelar, desfazer, navegar } = useAcoes();
  const ocupado = useAuiState((s) => s.thread.isRunning);

  return (
    <ChatBlocos
      blocos={blocos}
      onNavegar={navegar}
      onConfirmar={confirmar}
      onCancelar={cancelar}
      onDesfazer={(id) => void desfazer(id)}
      ocupado={ocupado}
    />
  );
}

export function ParteEtapa({ texto }: { texto: string }) {
  return (
    <span className='flex items-center gap-2 self-start rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5'>
      <span className='flex items-center gap-1' aria-label='Assistente digitando'>
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
        <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
      </span>
      <span className='text-caption-1-regular text-text-tertiary'>{texto}</span>
    </span>
  );
}
```

- [ ] **Step 2: Criar o thread**

```tsx
// components/chat/thread.tsx
'use client';

import {
  ActionBarPrimitive,
  AuiIf,
  BranchPickerPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAuiState,
  type AssistantState,
} from '@assistant-ui/react';
import { ArrowDownLinear, CheckCircleLinear, CopyLinear, RefreshCircleLinear } from 'solar-icon-set';
import { TextoRico } from '@/components/ui/texto-rico';
import { useAcoes } from '@/components/chat/acoes';
import { Composer } from '@/components/chat/composer';
import { Erro } from '@/components/chat/erro';
import { ParteBloco, ParteEtapa } from '@/components/chat/blocos-ui';

const SUGESTOES = [
  'Comprei 0,01 BTC por R$ 3.000 na Binance hoje',
  'Vendi 0,005 BTC por R$ 1.800 na Binance ontem',
  'Ganhei 0,1 SOL de airdrop na Phantom hoje',
  'Como estou de lucro?',
];

const vazio = (s: AssistantState) => s.thread.messages.length === 0 && (!s.thread.isLoading || s.threads.isLoading);

type ParteLike = {
  type: string;
  text?: string;
  image?: string;
  name?: string;
  data?: { texto?: string; blocos?: unknown };
};

function Parte({ part }: { part: ParteLike }) {
  if (part.type === 'text') return <TextoRico texto={part.text ?? ''} />;
  if (part.type === 'image') return <img src={part.image} alt='Comprovante enviado' className='mb-1.5 block max-h-[220px] max-w-full rounded-lg' />;
  if (part.type === 'data') {
    if (part.name === 'etapa') return <ParteEtapa texto={part.data?.texto ?? 'Pensando…'} />;
    if (part.name === 'ui' && Array.isArray(part.data?.blocos)) return <ParteBloco blocos={part.data.blocos as never} />;
  }
  return null;
}

function BotaoAcao({ rotulo, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      type='button'
      aria-label={rotulo}
      title={rotulo}
      className='inline-flex items-center gap-1 text-caption-1-regular text-text-tertiary transition hover:text-text-primary'
      {...props}
    >
      {children}
    </button>
  );
}

function RolarParaFim() {
  return (
    <ThreadPrimitive.ScrollToBottom asChild>
      <button
        type='button'
        aria-label='Ir para o fim'
        className='absolute end-3 bottom-2 z-10 grid size-9 place-items-center rounded-full border border-border-button-default bg-background-primary-default shadow-lg disabled:invisible'
      >
        <ArrowDownLinear size={16} aria-hidden />
      </button>
    </ThreadPrimitive.ScrollToBottom>
  );
}

function MensagemUsuario() {
  return (
    <MessagePrimitive.Root className='flex max-w-[85%] flex-col items-end gap-1 self-end'>
      <div className='w-full break-words whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent-600 px-3.5 py-2.5 text-body-regular text-white'>
        <MessagePrimitive.Parts>{({ part }) => <Parte part={part as unknown as ParteLike} />}</MessagePrimitive.Parts>
      </div>
    </MessagePrimitive.Root>
  );
}

function MensagemAssistente() {
  return (
    <MessagePrimitive.Root className='flex max-w-[85%] flex-col gap-1 self-start'>
      <div className='w-full break-words rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'>
        <MessagePrimitive.Parts>{({ part }) => <Parte part={part as unknown as ParteLike} />}</MessagePrimitive.Parts>
        <Erro />
      </div>
      <div className='flex items-center gap-2 text-caption-1-regular text-text-tertiary'>
        <ActionBarPrimitive.Root hideWhenRunning autohide='not-last' className='flex items-center gap-2'>
          <ActionBarPrimitive.Copy asChild>
            <BotaoAcao rotulo='Copiar resposta'>
              <AuiIf condition={(s) => s.message.isCopied}>
                <CheckCircleLinear size={13} aria-hidden /> Copiado
              </AuiIf>
              <AuiIf condition={(s) => !s.message.isCopied}>
                <CopyLinear size={13} aria-hidden /> Copiar
              </AuiIf>
            </BotaoAcao>
          </ActionBarPrimitive.Copy>
          <ActionBarPrimitive.Reload asChild>
            <BotaoAcao rotulo='Regenerar resposta'>
              <RefreshCircleLinear size={13} aria-hidden /> Regenerar
            </BotaoAcao>
          </ActionBarPrimitive.Reload>
        </ActionBarPrimitive.Root>
        <BranchPickerPrimitive.Root hideWhenSingleBranch className='flex items-center gap-1'>
          <BranchPickerPrimitive.Previous asChild>
            <button type='button' aria-label='Versão anterior' className='text-text-tertiary hover:text-text-primary'>‹</button>
          </BranchPickerPrimitive.Previous>
          <span>
            <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
          </span>
          <BranchPickerPrimitive.Next asChild>
            <button type='button' aria-label='Próxima versão' className='text-text-tertiary hover:text-text-primary'>›</button>
          </BranchPickerPrimitive.Next>
        </BranchPickerPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

function Mensagem() {
  const role = useAuiState((s) => s.message.role);
  const editando = useAuiState((s) => s.message.composer.isEditing);

  if (editando) {
    return (
      <ComposerPrimitive.Root className='flex flex-col gap-2 rounded-2xl border border-border-button-default p-2'>
        <ComposerPrimitive.Input className='min-h-10 w-full resize-none bg-transparent text-body-regular text-text-primary outline-none' rows={2} />
        <div className='flex justify-end gap-2'>
          <ComposerPrimitive.Cancel asChild>
            <button type='button' className='text-body-2-medium text-text-tertiary'>Cancelar</button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <button type='button' className='text-body-2-medium text-accent-600'>Salvar</button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    );
  }

  if (role === 'user') return <MensagemUsuario />;
  return <MensagemAssistente />;
}

function Vazio() {
  const { uso, enviarSugestao } = useAcoes();
  return (
    <div className='flex flex-col gap-2.5'>
      <div className='max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'>
        Oi! Me conta o que você comprou ou vendeu, ou envie a foto de um comprovante, e eu faço o lançamento. Se faltar alguma informação, eu pergunto.
      </div>
      <div className='flex flex-col items-start gap-2'>
        {SUGESTOES.map((s) => (
          <button
            key={s}
            type='button'
            className='h-auto justify-start whitespace-normal rounded-xl border border-border-button-default px-3 py-2 text-left text-body-2-regular text-text-primary transition hover:bg-background-tertiary-hover'
            onClick={() => enviarSugestao(s)}
          >
            {s}
          </button>
        ))}
      </div>
      {uso ? (
        <p className='ps-1 text-caption-1-regular text-text-tertiary'>
          Uso hoje: {uso.dia.usadas}/{uso.dia.limite} · nesta hora: {uso.hora.usadas}/{uso.hora.limite}
        </p>
      ) : null}
    </div>
  );
}

export function Thread() {
  return (
    <ThreadPrimitive.Root className='flex h-full min-h-0 flex-col'>
      <ThreadPrimitive.Viewport turnAnchor='top' className='relative flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4'>
        <AuiIf condition={vazio}>
          <Vazio />
        </AuiIf>
        <ThreadPrimitive.Messages>
          {() => <Mensagem />}
        </ThreadPrimitive.Messages>
        <RolarParaFim />
      </ThreadPrimitive.Viewport>
      <Composer />
    </ThreadPrimitive.Root>
  );
}
```

- [ ] **Step 3: Criar o bloco de erro**

```tsx
// components/chat/erro.tsx
'use client';

import { ActionBarPrimitive, ErrorPrimitive, MessagePrimitive } from '@assistant-ui/react';
import { RefreshCircleLinear } from 'solar-icon-set';

export function Erro() {
  return (
    <MessagePrimitive.Error>
      <div className='mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-border-error-default bg-background-tertiary-error p-3 text-body-2-regular text-text-error-primary'>
        <ErrorPrimitive.Message className='min-w-0 flex-1' />
        <ActionBarPrimitive.RefreshRun asChild>
          <button
            type='button'
            className='inline-flex items-center gap-1 text-caption-1-regular text-text-error-primary transition hover:opacity-80'
          >
            <RefreshCircleLinear size={14} aria-hidden /> Tentar de novo
          </button>
        </ActionBarPrimitive.RefreshRun>
      </div>
    </MessagePrimitive.Error>
  );
}
```

- [ ] **Step 4: Verificar tipos**

Run: `npx tsc --noEmit`

Esperado: erros apenas de `components/chat/composer.tsx` (ainda não existe) e de `components/Chat.tsx`. Se `s.thread.capabilities` ou `s.composer.canCancel` divergirem, consulte `node_modules/@assistant-ui/react/dist/index.d.ts` e ajuste o seletor.

- [ ] **Step 5: Commit**

```bash
git add components/chat/thread.tsx components/chat/blocos-ui.tsx components/chat/erro.tsx components/chat/acoes.tsx
git commit -m "feat: add assistant-ui thread components"
```

---

### Task 7: Composer

**Files:**
- Create: `components/chat/composer.tsx`

- [ ] **Step 1: Implementar o composer**

```tsx
// components/chat/composer.tsx
'use client';

import {
  AuiIf,
  AttachmentPrimitive,
  ComposerPrimitive,
  useAuiState,
} from '@assistant-ui/react';
import { CloseCircleLinear, GalleryLinear, MicrophoneLinear, PlainLinear, StopCircleLinear } from 'solar-icon-set';

function BotaoIcone({
  icone: Icone,
  rotulo,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icone: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  rotulo: string;
}) {
  return (
    <button
      type='button'
      aria-label={rotulo}
      title={rotulo}
      className={
        'grid size-10 shrink-0 place-items-center rounded-full text-text-secondary transition-[background-color,color,transform] duration-150 hover:bg-background-tertiary-hover hover:text-text-primary active:scale-95 active:bg-background-tertiary-default disabled:pointer-events-none disabled:opacity-40 ' +
        (className ?? '')
      }
      {...props}
    >
      <Icone size={20} aria-hidden />
    </button>
  );
}

function Anexo({ children }: { children: React.ReactNode }) {
  return <div className='grid size-11 place-items-center overflow-hidden rounded-lg border border-border-button-default'>{children}</div>;
}

function Anexos() {
  return (
    <ComposerPrimitive.Attachments>
      {() => (
        <div className='flex flex-wrap items-center gap-2 px-1 pt-1'>
          <AttachmentPrimitive.Root className='relative'>
            <Anexo>
              <AttachmentPrimitive.unstable_Thumb className='size-full object-cover' />
            </Anexo>
            <AttachmentPrimitive.Remove asChild>
              <button
                type='button'
                aria-label='Remover imagem'
                className='absolute -end-1 -top-1 grid size-5 place-items-center rounded-full bg-background-primary-default text-text-secondary shadow'
              >
                <CloseCircleLinear size={14} aria-hidden />
              </button>
            </AttachmentPrimitive.Remove>
          </AttachmentPrimitive.Root>
        </div>
      )}
    </ComposerPrimitive.Attachments>
  );
}

export function Composer() {
  const ditando = useAuiState((s) => s.composer.dictation != null);
  const podeCancelar = useAuiState((s) => s.composer.canCancel);

  return (
    <ComposerPrimitive.Root className='flex flex-col border-t border-separator-border'>
      <ComposerPrimitive.AttachmentDropzone asChild>
        <div className='flex flex-col'>
          <Anexos />
          <div className='flex items-end gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'>
            <ComposerPrimitive.AddAttachment asChild>
              <BotaoIcone icone={GalleryLinear} rotulo='Anexar comprovante' />
            </ComposerPrimitive.AddAttachment>

            <ComposerPrimitive.Input
              className='max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-2lg bg-background-tertiary-default px-3 py-2 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent placeholder:text-text-tertiary focus-visible:ring-border-focus-ring'
              placeholder='Ex.: comprei 0,5 ETH na Binance por 6 mil'
              rows={1}
              aria-label='Mensagem para o assistente'
              enterKeyHint='send'
            />

            <AuiIf condition={(s) => s.thread.capabilities.dictation}>
              <AuiIf condition={(s) => !ditando}>
                <ComposerPrimitive.Dictate asChild>
                  <BotaoIcone icone={MicrophoneLinear} rotulo='Falar' />
                </ComposerPrimitive.Dictate>
              </AuiIf>
              <AuiIf condition={(s) => ditando}>
                <ComposerPrimitive.StopDictation asChild>
                  <BotaoIcone icone={StopCircleLinear} rotulo='Parar ditado' className='bg-background-tertiary-error text-text-error-primary' />
                </ComposerPrimitive.StopDictation>
              </AuiIf>
            </AuiIf>

            <AuiIf condition={(s) => !podeCancelar}>
              <ComposerPrimitive.Send asChild>
                <button
                  type='button'
                  aria-label='Enviar'
                  title='Enviar'
                  className='grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-white shadow-sm transition hover:opacity-90 active:scale-95 disabled:pointer-events-none disabled:opacity-40'
                >
                  <PlainLinear size={20} aria-hidden />
                </button>
              </ComposerPrimitive.Send>
            </AuiIf>
            <AuiIf condition={(s) => s.composer.canCancel}>
              <ComposerPrimitive.Cancel asChild>
                <button
                  type='button'
                  aria-label='Parar resposta'
                  title='Parar'
                  className='grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-white shadow-sm transition hover:opacity-90 active:scale-95'
                >
                  <StopCircleLinear size={20} aria-hidden />
                </button>
              </ComposerPrimitive.Cancel>
            </AuiIf>
          </div>
        </div>
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );
}
```

- [ ] **Step 2: Conferir os primitives de anexo**

Run:

```sh
grep -n "unstable_Thumb\|Thumb\|AttachmentPrimitive" node_modules/@assistant-ui/react/dist/primitives/attachment.d.ts | head
```

Esperado: `unstable_Thumb` exportado (ele renderiza a miniatura da imagem). Se o nome mudou na versão instalada, troque pela alternativa listada no arquivo e mantenha o `AttachmentPrimitive.Root`/`Remove`.

- [ ] **Step 3: Verificar tipos**

Run: `npx tsc --noEmit`

Esperado: só erros de `components/Chat.tsx` (tarefa 8).

- [ ] **Step 4: Commit**

```bash
git add components/chat/composer.tsx
git commit -m "feat: add assistant-ui composer with attachments and dictation"
```

---

### Task 8: Reescrever o shell do Chat

**Files:**
- Rewrite: `components/Chat.tsx`

- [ ] **Step 1: Escrever o shell novo**

```tsx
// components/Chat.tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftLinear, CloseCircleLinear, MagicStickLinear, TrashBinMinimalisticLinear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { cx } from '@/utils/cx';
import { IconeBotao } from '@/components/ui/icone-botao';
import { ChatRuntimeProvider } from '@/components/chat/runtime-provider';
import { AcoesProvider, useAcoes } from '@/components/chat/acoes';
import { Thread } from '@/components/chat/thread';

type Uso = {
  hora: { usadas: number; limite: number };
  dia: { usadas: number; limite: number };
  imagens: { usadas: number; limite: number };
};

type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
  painel?: boolean;
};

function Topo({ pagina, onFechar }: { pagina: boolean; onFechar: () => void }) {
  const { uso, novaConversa } = useAcoes();
  const restanteHora = uso ? uso.hora.limite - uso.hora.usadas : null;

  return (
    <div className='flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]'>
      <div className='flex min-w-0 items-center gap-2.5'>
        <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-white'>
          <MagicStickLinear size={16} />
        </div>
        <div className='min-w-0'>
          <strong className='block text-body-medium text-text-primary'>Assistente</strong>
          <div className='truncate text-caption-1-regular text-text-tertiary'>
            {restanteHora != null && restanteHora <= 8
              ? `Restam ${restanteHora} mensagens nesta hora`
              : 'Lançamentos e dúvidas'}
          </div>
        </div>
      </div>
      <div className='flex shrink-0 items-center gap-1'>
        <IconeBotao icone={TrashBinMinimalisticLinear} rotulo='Nova conversa' onClick={novaConversa} />
        <IconeBotao
          icone={pagina ? ArrowLeftLinear : CloseCircleLinear}
          rotulo={pagina ? 'Voltar' : 'Fechar'}
          onClick={onFechar}
        />
      </div>
    </div>
  );
}

export default function Chat({ aberto = true, onFechar = () => {}, onMudou = () => {}, pagina = false, painel = false }: ChatProps) {
  const [uid, setUid] = useState<string | null>(null);
  const [uso, setUso] = useState<Uso | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
  }, []);

  const carregarUso = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const r = await fetch('/api/chat', { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setUso(await r.json());
    } catch {
      // Sem contador: o assistente segue funcionando.
    }
  }, []);

  useEffect(() => {
    if (uid) void carregarUso();
  }, [uid, carregarUso]);

  if (!pagina && !aberto) return null;
  if (!uid) return null;

  const raiz = pagina
    ? 'chat-entrada fixed inset-0 z-50 flex flex-col bg-background-full lg:left-60'
    : painel
      ? 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-2xl'
      : 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-2xl';

  const largura = pagina ? 'mx-auto w-full max-w-3xl' : '';

  return (
    <ChatRuntimeProvider uid={uid} onMudou={onMudou} onUso={() => void carregarUso()}>
      <AcoesProvider uid={uid} uso={uso} onMudou={onMudou}>
        <div className={raiz} data-no-ptr>
          <div className={cx('flex min-h-0 flex-1 flex-col', largura)}>
            <Topo pagina={pagina} onFechar={() => { onFechar(); }} />
            <Thread />
          </div>
        </div>
      </AcoesProvider>
    </ChatRuntimeProvider>
  );
}
```

- [ ] **Step 2: Ajustar o layout do header**

O `Topo` não recebe mais o contador de largura do `Chat`; se `pagina` precisar centralizar header e thread em telas largas, envolva os dois no wrapper `largura` como no código acima. Confirme que o header continua sticky/safe-area igual ao atual.

- [ ] **Step 3: Verificar tipos e build**

Run: `npx tsc --noEmit && npm run build 2>&1 | tail -30`

Esperado: build sem erros e `/assistente` presente na lista de rotas.

- [ ] **Step 4: Commit**

```bash
git add components/Chat.tsx
git commit -m "refactor: hand chat shell and state to the assistant-ui runtime"
```

---

### Task 9: Limpeza, docs e validação manual

**Files:**
- Modify: `AGENTS.md`
- Maybe modify: `components/ChatBlocos.tsx` (nenhuma mudança esperada)

- [ ] **Step 1: Remover sobras**

Run:

```sh
grep -rn "lerEventos\|comprimir(\|useMensagens\|definirMensagens\|limparMensagens" app components lib --include=*.ts --include=*.tsx
```

Esperado: nenhuma ocorrência fora de `lib/chat-runtime.ts` (que tem o próprio `lerEventos`). Se houver, remova o código morto.

- [ ] **Step 2: Atualizar o `AGENTS.md`**

Na seção **Assistente (chat)**, substitua as menções ao store local por:

```md
- Estado, streaming, retry e cancelamento vêm do assistant-ui
  (`useLocalRuntime` + `ChatModelAdapter`) em `components/chat` e
  `lib/chat-runtime.ts`; o store em `lib/chat-store.ts` é só o histórico em
  localStorage (`mywallet:chat:v2:<uid>`, últimas 60 mensagens, sem imagens)
- Blocos de UI do modelo continuam em `lib/chat-blocos.ts` e são renderizados
  como `data` parts (`name: 'ui'`) pelo `ChatBlocos`
- Confirmação/cancelamento de lançamento viajam em `metadata.custom` da
  mensagem, não como tool call
- Anexos usam o `AttachmentAdapter` (compressão em `lib/imagem.ts`); ditado usa
  `WebSpeechDictationAdapter` (`pt-BR`)
```

- [ ] **Step 3: Verificação final**

Run:

```sh
npx tsc --noEmit
npm run build 2>&1 | tail -30
```

Esperado: zero erros; rotas incluem `/`, `/assistente`, `/nova`, `/editar/[id]`, `/analise`, `/conta`, `/redefinir-senha`.

- [ ] **Step 4: Checklist manual (dev ou preview)**

Run: `npm run dev`

- [ ] Enviar mensagem e ver texto surgindo + etapa "Pensando…"
- [ ] Parar no meio e usar **Regenerar**
- [ ] **Copiar** resposta
- [ ] Confirmar lançamento, cancelar e **Desfazer**
- [ ] Anexar imagem pelo botão e colar imagem no input
- [ ] Ditar por voz (Chrome/Android) e conferir que o microfone some sem suporte
- [ ] Forçar 429 (ou usar conta no limite) e ver a mensagem amigável
- [ ] Recarregar: histórico preservado; trocar de usuário: conversa isolada
- [ ] Duas abas: mensagem em uma aparece na outra
- [ ] Painel, flutuante e `/assistente`, desktop e mobile
- [ ] Teclado virtual, safe-area, `data-no-ptr` e PWA

- [ ] **Step 5: Comparar o bundle**

Run: `npm run build 2>&1 | grep -E "First Load JS|/assistente"`

Compare com o baseline da tarefa 1. Anote a diferença no commit ou no PR.

- [ ] **Step 6: Commit final**

```bash
git add AGENTS.md
git commit -m "docs: document the assistant-ui chat architecture"
```

---

## Notas de execução

- Se o `tsc` acusar nomes de primitives diferentes, consulte `node_modules/@assistant-ui/react/dist/index.d.ts` e `dist/primitives/*.d.ts` antes de improvisar. Os nomes usados aqui vieram do registry oficial `https://r.assistant-ui.com/base/thread.json`.
- Não copie os arquivos do registry literalmente: eles importam `@/components/ui/button`, `@/lib/utils` e `lucide-react`, que não existem neste projeto. O registry serve como referência de composição; os componentes aqui usam BoardUI e `solar-icon-set`.
- Não use `dangerouslySetInnerHTML`; `TextoRico` continua sendo o único renderer de markdown.
- Imagens nunca vão para o localStorage e permanecem só na mensagem em memória.
