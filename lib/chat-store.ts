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
