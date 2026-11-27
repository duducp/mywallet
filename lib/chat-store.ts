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
export type Salvo = { headId: string | null; messages: ItemSalvo[] };

const SEGUROS = new Set(['text', 'data', 'tool-call']);

type MensagemAntiga = {
  role: 'user' | 'assistant';
  content: string;
  erro?: boolean;
  interrompido?: boolean;
  hora?: number;
  ui?: Bloco[];
};

function semMidia(message: ThreadMessage): ThreadMessage {
  const tinhaImagem =
    (Array.isArray(message.content) && message.content.some((p) => p.type === 'image')) ||
    (message.attachments?.length ?? 0) > 0;

  const conteudo = Array.isArray(message.content)
    ? message.content.filter(
        (p) => SEGUROS.has(p.type) && !(p.type === 'data' && p.name === 'etapa'),
      )
    : message.content;

  const temTexto =
    Array.isArray(conteudo) && conteudo.some((p) => p.type === 'text' && p.text);

  // Um turno só com imagem perderia o conteúdo ao persistir: guarda o
  // placeholder para o reload e para o contexto enviado ao modelo.
  const content =
    message.role === 'user' && tinhaImagem && !temTexto
      ? [{ type: 'text' as const, text: 'Segue o comprovante.' }, ...(Array.isArray(conteudo) ? conteudo : [])]
      : conteudo;

  return { ...message, content, attachments: undefined } as ThreadMessage;
}

function serializar(message: ThreadMessage) {
  const createdAt = Number.isNaN(message.createdAt.getTime())
    ? new Date().toISOString()
    : message.createdAt.toISOString();
  return { ...semMidia(message), createdAt };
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
  if (typeof window === 'undefined') return false;
  const messages = salvo.messages.slice(-MAX).map((i) => ({ ...i }));
  const mantidos = new Set(messages.map((i) => i.message.id));
  for (const item of messages) {
    if (item.parentId !== null && !mantidos.has(item.parentId)) item.parentId = null;
  }
  try {
    localStorage.setItem(chave(uid), JSON.stringify({
      headId: salvo.headId ?? messages.at(-1)?.message.id ?? null,
      messages: messages.map((i) => ({ parentId: i.parentId, message: serializar(i.message) })),
    }));
    return true;
  } catch {
    // Sem espaço ou storage bloqueado: a conversa segue em memória.
    return false;
  }
}

export function limparHistorico(uid: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(chave(uid));
    localStorage.removeItem(chaveAntiga(uid));
  } catch {
    // Sem espaço ou storage bloqueado: a conversa segue em memória.
  }
}

function migrarLegado(uid: string) {
  if (typeof window === 'undefined') return;
  try {
    const antigo = localStorage.getItem(chaveAntiga(uid));
    if (!antigo) return;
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
              ? { type: 'incomplete' as const, reason: 'error' as const, error: m.content }
              : m.interrompido
                ? { type: 'incomplete' as const, reason: 'cancelled' as const }
                : { type: 'complete' as const, reason: 'stop' as const },
          }
        : {}),
    }));
    const repo = ExportedMessageRepository.fromArray(likes);
    if (gravar(uid, repo as Salvo)) {
      localStorage.removeItem(chaveAntiga(uid));
    }
  } catch {
    // Conversão falhou ou storage bloqueado: mantém a chave antiga intacta.
  }
}

export function criarHistorico(uid: string): ThreadHistoryAdapter {
  const upsert = (item: { parentId: string | null; message: ThreadMessage }, moverHead: boolean) => {
    const salvo = lerHistorico(uid);
    const messages = [
      ...salvo.messages.filter((i) => i.message.id !== item.message.id),
      { parentId: item.parentId, message: item.message },
    ];
    gravar(uid, { headId: moverHead ? item.message.id : salvo.headId ?? item.message.id, messages });
  };

  return {
    scopeId: uid,
    async load() {
      migrarLegado(uid);
      const salvo = lerHistorico(uid);
      return { headId: salvo.headId, messages: salvo.messages };
    },
    async append(item) {
      upsert(item, true);
    },
    async update(item) {
      upsert(item, false);
    },
    async delete(items) {
      const ids = new Set(items.map((i) => i.message.id));
      const salvo = lerHistorico(uid);
      const messages = salvo.messages
        .filter((i) => !ids.has(i.message.id))
        .map((i) => ({
          ...i,
          // Quem perdeu o pai na exclusão passa a ser raiz.
          parentId: i.parentId !== null && ids.has(i.parentId) ? null : i.parentId,
        }));
      const headId = salvo.headId && !ids.has(salvo.headId)
        ? salvo.headId
        : messages.at(-1)?.message.id ?? null;
      gravar(uid, { headId, messages });
    },
  };
}

export function assinarHistorico(uid: string, aoMudar: (salvo: Salvo) => void) {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === chave(uid) || e.key === null) aoMudar(lerHistorico(uid));
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
