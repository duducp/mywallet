'use client';

import {
  ExportedMessageRepository,
  type ThreadHistoryAdapter,
  type ThreadMessage,
  type ThreadMessageLike,
} from '@assistant-ui/react';
import type { Bloco } from '@/lib/chat-blocos';
import { previaDe } from '@/lib/chat-preview';

const MAX = 60;
const chave = (uid: string) => `mywallet:chat:v2:${uid}`;
const chaveAntiga = (uid: string) => `mywallet:chat:${uid}`;

type ItemSalvo = { parentId: string | null; message: ThreadMessage };
export type Salvo = { headId: string | null; messages: ItemSalvo[] };

const SEGUROS = new Set(['text', 'data', 'tool-call', 'image']);
// Precisa ficar abaixo de MAX_PREVIAS (24) em lib/chat-preview.ts para que as
// imagens persistidas tenham miniatura; o guarda de tamanho abaixo cobre um
// eventual descarte do mapa.
const MAX_IMAGENS_SALVAS = 16;
// Orçamento total das imagens no localStorage (base64), em caracteres. Fica
// abaixo dos ~5 MB do navegador, que ainda guardam contas, tema e outros dados.
const MAX_CHARS_IMAGENS = 1_500_000;
// Sem miniatura registrada, uma imagem acima disso é a imagem completa: não
// pode ir para o localStorage.
const LIMITE_IMAGEM_SALVA = 300_000;
const IMAGEM_ANTIGA = '📷 Comprovante antigo (imagem liberada para economizar espaço).';

type MensagemAntiga = {
  role: 'user' | 'assistant';
  content: string;
  erro?: boolean;
  interrompido?: boolean;
  hora?: number;
  ui?: Bloco[];
};

function semMidia(message: ThreadMessage): ThreadMessage {
  const doConteudo = Array.isArray(message.content)
    ? message.content.filter(
        (p) => SEGUROS.has(p.type) && !(p.type === 'data' && p.name === 'etapa'),
      )
    : message.content;

  const semImagem = Array.isArray(doConteudo)
    ? doConteudo.filter((p) => p.type !== 'image')
    : doConteudo;

  const imagens: { type: 'image'; image: string }[] = [];
  const vistos = new Set<string>();
  let descartou = false;
  const adicionar = (p: { type?: string; image?: unknown }) => {
    if (p.type !== 'image' || typeof p.image !== 'string' || vistos.has(p.image)) return;
    vistos.add(p.image);
    const previa = previaDe(p.image);
    if (!previa && p.image.length > LIMITE_IMAGEM_SALVA) {
      descartou = true;
      return;
    }
    imagens.push({ type: 'image', image: previa ?? p.image });
  };

  if (Array.isArray(doConteudo)) {
    for (const p of doConteudo) adicionar(p as { type?: string; image?: unknown });
  }
  for (const anexo of message.attachments ?? []) {
    for (const p of anexo.content ?? []) {
      adicionar(p as { type?: string; image?: unknown });
    }
  }

  const temTexto = Array.isArray(semImagem)
    && semImagem.some((p) => p.type === 'text' && p.text);

  // Um turno só com imagem mantém o placeholder para o reload e para o
  // contexto enviado ao modelo.
  const jaTemAviso = Array.isArray(semImagem)
    && semImagem.some((p) => p.type === 'text' && p.text === IMAGEM_ANTIGA);
  const placeholder = imagens.length > 0 ? 'Segue o comprovante.' : IMAGEM_ANTIGA;
  const content = [
    ...(message.role === 'user' && (imagens.length > 0 || descartou) && !temTexto
      ? [{ type: 'text' as const, text: placeholder }]
      : []),
    ...(Array.isArray(semImagem) ? semImagem : []),
    ...(descartou && temTexto && !jaTemAviso
      ? [{ type: 'text' as const, text: IMAGEM_ANTIGA }]
      : []),
    ...imagens,
  ];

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

function comLimiteDeImagens(messages: ItemSalvo[]): ItemSalvo[] {
  let restantes = MAX_IMAGENS_SALVAS;
  let chars = 0;
  const saida = new Array<ItemSalvo>(messages.length);
  for (let i = messages.length - 1; i >= 0; i--) {
    const item = messages[i];
    const original = Array.isArray(item.message.content) ? item.message.content : null;
    const content = original ? [...original] : null;
    let mudou = false;

    if (content) {
      for (let n = 0; n < content.length; n++) {
        const p = content[n];
        if (p.type !== 'image') continue;
        const persistida = typeof p.image === 'string' ? (previaDe(p.image) ?? p.image) : '';
        const tamanho = persistida.length;
        if (restantes > 0 && chars + tamanho <= MAX_CHARS_IMAGENS) {
          restantes--;
          chars += tamanho;
          continue;
        }
        content[n] = { type: 'text', text: IMAGEM_ANTIGA };
        mudou = true;
      }
    }

    const anexos = (item.message.attachments ?? [])
      .map((anexo) => {
        if (!Array.isArray(anexo.content)) return anexo;
        let removeu = false;
        const partes = anexo.content.filter((p) => {
          if (p.type !== 'image') return true;
          const tamanho = typeof p.image === 'string' ? (previaDe(p.image) ?? p.image).length : 0;
          if (restantes > 0 && chars + tamanho <= MAX_CHARS_IMAGENS) {
            restantes--;
            chars += tamanho;
            return true;
          }
          removeu = true;
          return false;
        });
        if (!removeu) return anexo;
        mudou = true;
        return { ...anexo, content: partes };
      })
      .filter((anexo) => (anexo.content?.length ?? 0) > 0);

    if (mudou && content && !content.some((p) => p.type === 'text' && p.text === IMAGEM_ANTIGA)) {
      content.push({ type: 'text' as const, text: IMAGEM_ANTIGA });
    }

    // No máximo um aviso por mensagem, mesmo que várias imagens tenham caído.
    if (content) {
      let aviso = false;
      for (let n = 0; n < content.length; n++) {
        const p = content[n];
        if (p.type !== 'text' || p.text !== IMAGEM_ANTIGA) continue;
        if (aviso) {
          content.splice(n, 1);
          n--;
          mudou = true;
        } else {
          aviso = true;
        }
      }
    }

    saida[i] = mudou
      ? {
          ...item,
          message: {
            ...item.message,
            content: content ?? item.message.content,
            attachments: anexos.length ? anexos : undefined,
          } as ThreadMessage,
        }
      : item;
  }
  return saida;
}

function removerImagemMaisAntiga(messages: ItemSalvo[]): boolean {
  for (const item of messages) {
    if (Array.isArray(item.message.content)) {
      const indice = item.message.content.findIndex((p) => p.type === 'image');
      if (indice >= 0) {
        const content = item.message.content.map((p, i) => i === indice
          ? { type: 'text' as const, text: IMAGEM_ANTIGA }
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

function removerTodasAsImagens(messages: ItemSalvo[]): boolean {
  let removeu = false;
  for (const item of messages) {
    const temAnexo = (item.message.attachments?.length ?? 0) > 0;
    if (!Array.isArray(item.message.content)) {
      if (temAnexo) {
        item.message = { ...item.message, attachments: undefined } as ThreadMessage;
        removeu = true;
      }
      continue;
    }
    if (!temAnexo && !item.message.content.some((p) => p.type === 'image')) continue;
    const content = item.message.content.map((p) => p.type === 'image'
      ? { type: 'text' as const, text: IMAGEM_ANTIGA }
      : p);
    item.message = { ...item.message, content, attachments: undefined } as ThreadMessage;
    removeu = true;
  }
  return removeu;
}

function gravar(uid: string, salvo: Salvo) {
  if (typeof window === 'undefined') return false;

  const recentes = salvo.messages.slice(-MAX).map((i) => ({
    parentId: i.parentId,
    message: { ...i.message } as ThreadMessage,
  }));
  const messages = comLimiteDeImagens(recentes);
  const mantidos = new Set(messages.map((i) => i.message.id));
  for (const item of messages) {
    if (item.parentId !== null && !mantidos.has(item.parentId)) item.parentId = null;
  }

  const headId = salvo.headId && mantidos.has(salvo.headId)
    ? salvo.headId
    : messages.at(-1)?.message.id ?? null;

  const conteudo = () => JSON.stringify({
    headId,
    messages: messages.map((i) => ({ parentId: i.parentId, message: serializar(i.message) })),
  });

  // 7 tentativas: 5 removendo uma imagem por vez, 1 removendo todas e 1
  // gravando o estado sem imagens (o fallback precisa de nova tentativa).
  for (let tentativa = 0; tentativa < 7; tentativa++) {
    try {
      localStorage.setItem(chave(uid), conteudo());
      return true;
    } catch {
      if (tentativa >= 6) return false;
      if (tentativa < 5) {
        if (!removerImagemMaisAntiga(messages) && !removerTodasAsImagens(messages)) {
          return false;
        }
      } else if (!removerTodasAsImagens(messages)) {
        return false;
      }
    }
  }
  return false;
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
