'use client';

import {
  ExportedMessageRepository,
  type ThreadHistoryAdapter,
  type ThreadMessage,
  type ThreadMessageLike,
} from '@assistant-ui/react';
import type { Block } from '@/lib/chat-blocks';
import { previewOf } from '@/lib/chat-preview';

const MAX = 60;
const itemKey = (uid: string) => `mywallet:chat:v2:${uid}`;
const legacyKey = (uid: string) => `mywallet:chat:${uid}`;

type StoredItem = { parentId: string | null; message: ThreadMessage };
export type StoredHistory = { headId: string | null; messages: StoredItem[] };

const SAFE = new Set(['text', 'data', 'tool-call', 'image']);
// Precisa ficar abaixo de MAX_PREVIEWS (24) em lib/chat-preview.ts para que as
// imagens persistidas tenham miniatura; o guarda de tamanho abaixo cobre um
// eventual descarte do mapa.
const MAX_STORED_IMAGES = 16;
// Orçamento total das imagens no localStorage (base64), em caracteres. Fica
// abaixo dos ~5 MB do navegador, que ainda guardam contas, tema e outros dados.
const MAX_IMAGE_CHARS = 1_500_000;
// Sem miniatura registrada, uma imagem acima disso é a imagem completa: não
// pode ir para o localStorage.
const STORED_IMAGE_LIMIT = 300_000;
const OLD_IMAGE = '📷 Comprovante antigo (imagem liberada para economizar espaço).';

type LegacyMessage = {
  role: 'user' | 'assistant';
  content: string;
  erro?: boolean;
  interrompido?: boolean;
  hora?: number;
  ui?: Block[];
};

function withoutMedia(message: ThreadMessage): ThreadMessage {
  const fromContent = Array.isArray(message.content)
    ? message.content.filter(
        (p) => SAFE.has(p.type) && !(p.type === 'data' && p.name === 'etapa'),
      )
    : message.content;

  const withoutImage = Array.isArray(fromContent)
    ? fromContent.filter((p) => p.type !== 'image')
    : fromContent;

  const pictures: { type: 'image'; image: string }[] = [];
  const seen = new Set<string>();
  let discarded = false;
  const add = (p: { type?: string; image?: unknown }) => {
    if (p.type !== 'image' || typeof p.image !== 'string' || seen.has(p.image)) return;
    seen.add(p.image);
    const preview = previewOf(p.image);
    if (!preview && p.image.length > STORED_IMAGE_LIMIT) {
      discarded = true;
      return;
    }
    pictures.push({ type: 'image', image: preview ?? p.image });
  };

  if (Array.isArray(fromContent)) {
    for (const p of fromContent) add(p as { type?: string; image?: unknown });
  }
  for (const attachment of message.attachments ?? []) {
    for (const p of attachment.content ?? []) {
      add(p as { type?: string; image?: unknown });
    }
  }

  const hasText = Array.isArray(withoutImage)
    && withoutImage.some((p) => p.type === 'text' && p.text);

  // Um turno só com imagem mantém o placeholder para o reload e para o
  // contexto enviado ao modelo.
  const hasNotice = Array.isArray(withoutImage)
    && withoutImage.some((p) => p.type === 'text' && p.text === OLD_IMAGE);
  const placeholder = pictures.length > 0 ? 'Segue o comprovante.' : OLD_IMAGE;
  const content = [
    ...(message.role === 'user' && (pictures.length > 0 || discarded) && !hasText
      ? [{ type: 'text' as const, text: placeholder }]
      : []),
    ...(Array.isArray(withoutImage) ? withoutImage : []),
    ...(discarded && hasText && !hasNotice
      ? [{ type: 'text' as const, text: OLD_IMAGE }]
      : []),
    ...pictures,
  ];

  return { ...message, content, attachments: undefined } as ThreadMessage;
}

function serialize(message: ThreadMessage) {
  const createdAt = Number.isNaN(message.createdAt.getTime())
    ? new Date().toISOString()
    : message.createdAt.toISOString();
  return { ...withoutMedia(message), createdAt };
}

function deserialize(raw: { createdAt?: string } & Record<string, unknown>): ThreadMessage {
  return { ...raw, createdAt: new Date(raw.createdAt ?? Date.now()) } as ThreadMessage;
}

export function readHistory(uid: string): StoredHistory {
  if (typeof window === 'undefined') return { headId: null, messages: [] };
  try {
    const raw = localStorage.getItem(itemKey(uid));
    if (!raw) return { headId: null, messages: [] };
    const parsed = JSON.parse(raw) as { headId?: string | null; messages?: { parentId?: string | null; message: Record<string, unknown> }[] };
    const messages = (parsed.messages ?? []).map((i) => ({
      parentId: i.parentId ?? null,
      message: deserialize(i.message),
    }));
    return { headId: parsed.headId ?? messages.at(-1)?.message.id ?? null, messages };
  } catch {
    return { headId: null, messages: [] };
  }
}

function withImageLimit(messages: StoredItem[]): StoredItem[] {
  let remainingItems = MAX_STORED_IMAGES;
  let chars = 0;
  const expenseValue = new Array<StoredItem>(messages.length);
  for (let i = messages.length - 1; i >= 0; i--) {
    const item = messages[i];
    const original = Array.isArray(item.message.content) ? item.message.content : null;
    const content = original ? [...original] : null;
    let changed = false;

    if (content) {
      for (let n = 0; n < content.length; n++) {
        const p = content[n];
        if (p.type !== 'image') continue;
        const persisted = typeof p.image === 'string' ? (previewOf(p.image) ?? p.image) : '';
        const dimension = persisted.length;
        if (remainingItems > 0 && chars + dimension <= MAX_IMAGE_CHARS) {
          remainingItems--;
          chars += dimension;
          continue;
        }
        content[n] = { type: 'text', text: OLD_IMAGE };
        changed = true;
      }
    }

    const attachments = (item.message.attachments ?? [])
      .map((attachment) => {
        if (!Array.isArray(attachment.content)) return attachment;
        let removed = false;
        const pieces = attachment.content.filter((p) => {
          if (p.type !== 'image') return true;
          const dimension = typeof p.image === 'string' ? (previewOf(p.image) ?? p.image).length : 0;
          if (remainingItems > 0 && chars + dimension <= MAX_IMAGE_CHARS) {
            remainingItems--;
            chars += dimension;
            return true;
          }
          removed = true;
          return false;
        });
        if (!removed) return attachment;
        changed = true;
        return { ...attachment, content: pieces };
      })
      .filter((attachment) => (attachment.content?.length ?? 0) > 0);

    if (changed && content && !content.some((p) => p.type === 'text' && p.text === OLD_IMAGE)) {
      content.push({ type: 'text' as const, text: OLD_IMAGE });
    }

    // No máximo um aviso por mensagem, mesmo que várias imagens tenham caído.
    if (content) {
      let notice = false;
      for (let n = 0; n < content.length; n++) {
        const p = content[n];
        if (p.type !== 'text' || p.text !== OLD_IMAGE) continue;
        if (notice) {
          content.splice(n, 1);
          n--;
          changed = true;
        } else {
          notice = true;
        }
      }
    }

    expenseValue[i] = changed
      ? {
          ...item,
          message: {
            ...item.message,
            content: content ?? item.message.content,
            attachments: attachments.length ? attachments : undefined,
          } as ThreadMessage,
        }
      : item;
  }
  return expenseValue;
}

function removeOldestImage(messages: StoredItem[]): boolean {
  for (const item of messages) {
    if (Array.isArray(item.message.content)) {
      const position = item.message.content.findIndex((p) => p.type === 'image');
      if (position >= 0) {
        const content = item.message.content.map((p, i) => i === position
          ? { type: 'text' as const, text: OLD_IMAGE }
          : p);
        item.message = { ...item.message, content } as ThreadMessage;
        return true;
      }
    }
    if ((item.message.attachments?.length ?? 0) > 0) {
      item.message = { ...item.message, attachments: undefined } as ThreadMessage;
      return true;
    }
  }
  return false;
}

function removeAllImages(messages: StoredItem[]): boolean {
  let removed = false;
  for (const item of messages) {
    const hasAttachment = (item.message.attachments?.length ?? 0) > 0;
    if (!Array.isArray(item.message.content)) {
      if (hasAttachment) {
        item.message = { ...item.message, attachments: undefined } as ThreadMessage;
        removed = true;
      }
      continue;
    }
    if (!hasAttachment && !item.message.content.some((p) => p.type === 'image')) continue;
    const content = item.message.content.map((p) => p.type === 'image'
      ? { type: 'text' as const, text: OLD_IMAGE }
      : p);
    item.message = { ...item.message, content, attachments: undefined } as ThreadMessage;
    removed = true;
  }
  return removed;
}

function write(uid: string, savedValue: StoredHistory) {
  if (typeof window === 'undefined') return false;

  const recent = savedValue.messages.slice(-MAX).map((i) => ({
    parentId: i.parentId,
    message: { ...i.message } as ThreadMessage,
  }));
  const messages = withImageLimit(recent);
  const kept = new Set(messages.map((i) => i.message.id));
  for (const item of messages) {
    if (item.parentId !== null && !kept.has(item.parentId)) item.parentId = null;
  }

  const headId = savedValue.headId && kept.has(savedValue.headId)
    ? savedValue.headId
    : messages.at(-1)?.message.id ?? null;

  const body = () => JSON.stringify({
    headId,
    messages: messages.map((i) => ({ parentId: i.parentId, message: serialize(i.message) })),
  });

  // 7 tentativas: 5 removendo uma imagem por vez, 1 removendo todas e 1
  // gravando o estado sem imagens (o fallback precisa de nova tentativa).
  for (let attempt = 0; attempt < 7; attempt++) {
    try {
      localStorage.setItem(itemKey(uid), body());
      return true;
    } catch {
      if (attempt >= 6) return false;
      if (attempt < 5) {
        if (!removeOldestImage(messages) && !removeAllImages(messages)) {
          return false;
        }
      } else if (!removeAllImages(messages)) {
        return false;
      }
    }
  }
  return false;
}

export function clearHistory(uid: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(itemKey(uid));
    localStorage.removeItem(legacyKey(uid));
  } catch {
    // Sem espaço ou storage bloqueado: a conversa segue em memória.
  }
}

function migrateLegacy(uid: string) {
  if (typeof window === 'undefined') return;
  try {
    const old = localStorage.getItem(legacyKey(uid));
    if (!old) return;
    const list = JSON.parse(old) as LegacyMessage[];
    const likes: ThreadMessageLike[] = list.map((m) => ({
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
    if (write(uid, repo as StoredHistory)) {
      localStorage.removeItem(legacyKey(uid));
    }
  } catch {
    // Conversão falhou ou storage bloqueado: mantém a chave antiga intacta.
  }
}

export function createHistory(uid: string): ThreadHistoryAdapter {
  const upsert = (item: { parentId: string | null; message: ThreadMessage }, moveHead: boolean) => {
    const savedValue = readHistory(uid);
    const messages = [
      ...savedValue.messages.filter((i) => i.message.id !== item.message.id),
      { parentId: item.parentId, message: item.message },
    ];
    write(uid, { headId: moveHead ? item.message.id : savedValue.headId ?? item.message.id, messages });
  };

  return {
    scopeId: uid,
    async load() {
      migrateLegacy(uid);
      const savedValue = readHistory(uid);
      return { headId: savedValue.headId, messages: savedValue.messages };
    },
    async append(item) {
      upsert(item, true);
    },
    async update(item) {
      upsert(item, false);
    },
    async delete(items) {
      const ids = new Set(items.map((i) => i.message.id));
      const savedValue = readHistory(uid);
      const messages = savedValue.messages
        .filter((i) => !ids.has(i.message.id))
        .map((i) => ({
          ...i,
          // Quem perdeu o pai na exclusão passa a ser raiz.
          parentId: i.parentId !== null && ids.has(i.parentId) ? null : i.parentId,
        }));
      const headId = savedValue.headId && !ids.has(savedValue.headId)
        ? savedValue.headId
        : messages.at(-1)?.message.id ?? null;
      write(uid, { headId, messages });
    },
  };
}

export function subscribeHistory(uid: string, onChanged: (savedValue: StoredHistory) => void) {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key === itemKey(uid) || e.key === null) onChanged(readHistory(uid));
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
