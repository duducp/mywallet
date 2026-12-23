'use client';

import type {
  AttachmentAdapter,
  ChatModelAdapter,
  ChatModelRunResult,
  ThreadMessage,
} from '@assistant-ui/react';
import type { Block, ConfirmationBlock } from '@/lib/chat-blocks';
import { fetchComSessao } from '@/lib/api';
import { compressImage, shrinkImage } from '@/lib/image';
import { rememberPreview } from '@/lib/chat-preview';
import { today } from '@/lib/format';

type StreamEvent = Record<string, unknown>;

// Manter em sincronia com MAX_IMAGES em app/api/chat/route.ts.
const MAX_IMAGES = 4;

// Confirmações já aplicadas nesta sessão. Este Set vive só em memória: ele
// impede que o mesmo pedido de confirmação gere um lançamento duplicado quando
// o assistant-ui reexecuta o adapter (ex.: botão "Recarregar"/Reload). Como um
// recarregamento de página zera o módulo, o guard que sobrevive a isso é a
// supressão do botão na UI (metadata.custom.confirmacao, consumida na Task 6).
const confirmedIds = new Set<string>();

function friendlyMessage(text: string): string {
  if (/jwt|expected 3 parts|sess[ãa]o inv|401/i.test(text)) return 'Sua sessão expirou. Entre de novo para continuar.';
  if (/failed to fetch|network|conex/i.test(text)) return 'Sem conexão com o assistente. Verifique a internet e tente de novo.';
  if (/limite/i.test(text)) return text;
  return text || 'Não consegui concluir agora. Tente de novo.';
}

function blockEvent(block: string): StreamEvent | null {
  const payloadData = block
    .split(/\r?\n/)
    .filter((row) => row.startsWith('data:'))
    .map((row) => row.replace(/^data:\s?/, ''))
    .join('\n');
  if (!payloadData) return null;
  try {
    return JSON.parse(payloadData) as StreamEvent;
  } catch {
    // Evento malformado: ignora.
    return null;
  }
}

async function* readEvents(resp: Response): AsyncGenerator<StreamEvent> {
  const reader = resp.body?.getReader();
  if (!reader) throw new Error('O assistente não devolveu uma resposta válida.');
  const dec = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += dec.decode(value, { stream: true });
      const pieces = buffer.split(/\r?\n\r?\n/);
      buffer = pieces.pop() ?? '';
      for (const piece of pieces) {
        const event = blockEvent(piece);
        if (event) yield event;
      }
    }

    // O stream fechou sem o separador final: aproveita o que sobrou.
    const remaining = blockEvent(buffer);
    if (remaining) yield remaining;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function imageFromPart(p: unknown): string | null {
  if (!p || typeof p !== 'object') return null;
  const piece = p as { type?: string; image?: unknown };
  return piece.type === 'image' && typeof piece.image === 'string' ? piece.image : null;
}

function imagesOf(message: ThreadMessage | undefined): string[] {
  if (!message || message.role !== 'user') return [];
  const list: string[] = [];
  for (const p of message.content) {
    const img = imageFromPart(p);
    if (img) list.push(img);
  }
  for (const attachment of message.attachments ?? []) {
    for (const p of attachment.content ?? []) {
      const img = imageFromPart(p);
      if (img) list.push(img);
    }
  }
  return [...new Set(list)].slice(0, MAX_IMAGES);
}

function hasImage(message: ThreadMessage | undefined): boolean {
  if (!message || message.role !== 'user') return false;
  for (const p of message.content) {
    if (imageFromPart(p)) return true;
  }
  for (const attachment of message.attachments ?? []) {
    for (const p of attachment.content ?? []) {
      if (imageFromPart(p)) return true;
    }
  }
  return false;
}

function textOf(message: ThreadMessage): string {
  const text = message.content
    .map((p) => (p.type === 'text' ? p.text : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
  if (text) return text;
  if (message.role === 'user' && hasImage(message)) return 'Segue o comprovante.';
  return '';
}

function failed(m: ThreadMessage): boolean {
  return m.role === 'assistant' && m.status.type === 'incomplete' && m.status.reason === 'error';
}

function buildRequest(messages: readonly ThreadMessage[]) {
  const conversation = messages
    .filter((m) => !failed(m))
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: textOf(m) }))
    .filter((m) => m.content);

  const summary = conversation.length > 14
    ? conversation
        .slice(0, -12)
        .map((m) => `${m.role === 'user' ? 'Pedido' : 'Resposta'}: ${m.content.slice(0, 180)}`)
        .join('\n')
        .slice(-2000)
    : '';

  return { resumo: summary, conversa: conversation };
}

function body(text: string, step?: string): ChatModelRunResult['content'] {
  if (!text && !step) return undefined;
  return [
    ...(step && !text ? [{ type: 'data' as const, name: 'etapa', data: { texto: step } }] : []),
    ...(text ? [{ type: 'text' as const, text }] : []),
  ];
}

function withBlocks(text: string, ui: unknown): ChatModelRunResult['content'] {
  const blocks = Array.isArray(ui) ? (ui as Block[]) : [];
  return [
    { type: 'text' as const, text },
    ...(blocks.length ? [{ type: 'data' as const, name: 'ui', data: { blocos: blocks } }] : []),
  ];
}

async function* confirmBatch(
  blocks: ConfirmationBlock[],
  onDataChanged: () => void,
  onUsage: () => void,
  abortSignal?: AbortSignal,
): AsyncGenerator<ChatModelRunResult, void, unknown> {
  const ok: string[] = [];
  const failed: string[] = [];
  const failures: string[] = [];
  const ui: Block[] = [];
  let changed = false;

  try {
    for (let i = 0; i < blocks.length; i++) {
      if (abortSignal?.aborted) break;
      const b = blocks[i];
      if (!b.id) {
        failures.push(`Falha em ${b.simbolo}: confirme este lançamento individualmente.`);
        continue;
      }
      yield { content: body('', `Confirmando ${i + 1} de ${blocks.length}…`) };

      if (confirmedIds.has(b.id)) {
        ok.push(b.id);
        continue;
      }

      let resp: Response | undefined;
      let j: {
        error?: string;
        reply?: string;
        changed?: boolean;
        alreadyConfirmed?: boolean;
        ui?: unknown;
      } | null = null;

      try {
        resp = await fetchComSessao('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hoje: today(), confirmacao: b }),
        });
        j = await resp.json().catch(() => null);
      } catch (e) {
        failed.push(b.id);
        failures.push(`Falha em ${b.simbolo}: ${friendlyMessage((e as Error).message)}`);
        continue;
      }

      if (!resp?.ok || (!j?.changed && !j?.alreadyConfirmed)) {
        failed.push(b.id);
        failures.push(`Falha em ${b.simbolo}: ${friendlyMessage(String(j?.error ?? j?.reply ?? 'não foi possível confirmar.'))}`);
        continue;
      }

      confirmedIds.add(b.id);
      ok.push(b.id);
      if (j.changed) changed = true;
      if (Array.isArray(j.ui)) ui.push(...(j.ui as Block[]));
    }
  } finally {
    if (changed) onDataChanged();
    onUsage();
  }

  if (abortSignal?.aborted) return;

  const total = blocks.length;
  const summary = ok.length === total
    ? `${ok.length} ${ok.length === 1 ? 'lançamento confirmado' : 'lançamentos confirmados'}.`
    : `${ok.length} de ${total} ${total === 1 ? 'lançamento confirmado' : 'lançamentos confirmados'}.`;
  const reply = [summary, ...failures].join('\n');

  yield {
    content: withBlocks(reply, ui),
    metadata: {
      custom: {
        confirmacao: true,
        confirmacoesOk: [...new Set(ok)],
        confirmacoesFalhou: failed,
      },
    },
  };
}

export function createModelAdapter({
  onDataChanged,
  onUsage,
}: {
  onDataChanged: () => void;
  onUsage: () => void;
}): ChatModelAdapter {
  return {
    async *run({ messages, abortSignal }) {
      const lastItem = messages.at(-1);
      const custom = (lastItem?.metadata?.custom ?? {}) as Record<string, unknown>;

      if (custom.cancelar === true) {
        yield { content: [{ type: 'text', text: 'Tudo bem, não registrei nada.' }] };
        return;
      }

      if (Array.isArray(custom.confirmacoes) && custom.confirmacoes.length > 0) {
        const seen = new Set<string>();
        const blocks = (custom.confirmacoes as unknown[])
          .filter((b): b is ConfirmationBlock => Boolean(b)
            && typeof b === 'object'
            && (b as ConfirmationBlock).tipo === 'confirmacao')
          .filter((b) => {
            if (!b.id) return true;
            if (seen.has(b.id)) return false;
            seen.add(b.id);
            return true;
          });
        yield* confirmBatch(blocks, onDataChanged, onUsage, abortSignal);
        return;
      }

      const confirmation = custom.confirmacao as ConfirmationBlock | undefined;
      if (confirmation && lastItem) {
        if (confirmedIds.has(lastItem.id)) {
          yield {
            content: [{ type: 'text', text: 'Este lançamento já foi confirmado.' }],
            metadata: { custom: { confirmacao: true } },
          };
          return;
        }

        yield { content: body('', 'Registrando…') };

        const failedId = (text: string) => ({
          content: [{ type: 'text' as const, text }],
          metadata: {
            custom: {
              confirmacao: true,
              confirmacoesFalhou: confirmation.id ? [confirmation.id] : [],
            },
          },
        });

        let resp: Response | undefined;
        let j: { error?: string; reply?: string; changed?: boolean; alreadyConfirmed?: boolean; ui?: unknown } | null = null;
        try {
          // Sem abortSignal: é uma escrita. Parar não pode interromper no meio
          // e deixar onDataChanged/onUsage sem disparar (o servidor já pode ter gravado).
          resp = await fetchComSessao('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hoje: today(), confirmacao: confirmation }),
          });
          j = await resp.json().catch(() => null);
        } catch (e) {
          onUsage();
          yield failedId(friendlyMessage((e as Error).message));
          return;
        }

        if (!resp?.ok) {
          onUsage();
          yield failedId(friendlyMessage(j?.error ?? 'Falha ao confirmar o lançamento.'));
          return;
        }
        if (!j?.changed && !j?.alreadyConfirmed) {
          onUsage();
          yield failedId(friendlyMessage(String(j?.reply ?? 'Não foi possível confirmar o lançamento.')));
          return;
        }

        confirmedIds.add(lastItem.id);
        if (j?.changed) onDataChanged();
        onUsage();
        yield {
          content: withBlocks(String(j?.reply ?? 'Lançamento confirmado.'), j?.ui),
          metadata: { custom: { confirmacao: true } },
        };
        return;
      }

      const { resumo: summary, conversa: conversation } = buildRequest(messages);
      const pictures = imagesOf(lastItem);

      try {
        let resp: Response;
        try {
          resp = await fetchComSessao('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: abortSignal,
            body: JSON.stringify({ hoje: today(), imagens: pictures, resumo: summary, messages: conversation }),
          });
        } catch (e) {
          if ((e as Error).name === 'AbortError') return;
          throw new Error(friendlyMessage((e as Error).message));
        }

        if (!resp.ok) {
          const j = await resp.json().catch(() => null);
          throw new Error(friendlyMessage(j?.erro ?? 'Falha ao falar com o assistente.'));
        }

        let accumulated = '';
        let step = 'Pensando…';

        try {
          for await (const event of readEvents(resp)) {
            if (abortSignal.aborted) return;

            if (event.tipo === 'delta') {
              accumulated += String(event.texto ?? '');
              yield { content: body(accumulated) };
            }
            if (event.tipo === 'etapa') {
              step = String(event.texto ?? 'Pensando…');
              yield { content: body(accumulated, step) };
            }
            if (event.tipo === 'erro') {
              throw new Error(friendlyMessage(String(event.mensagem ?? 'Falha no assistente.')));
            }
            if (event.tipo === 'fim') {
              const reply = String(event.resposta ?? accumulated);
              if (event.mudou) onDataChanged();
              yield { content: withBlocks(reply, event.ui) };
              return;
            }
          }
        } catch (e) {
          if ((e as Error).name === 'AbortError' || abortSignal.aborted) return;
          throw new Error(friendlyMessage((e as Error).message));
        }

        if (accumulated) {
          yield { content: withBlocks(accumulated, undefined) };
          return;
        }
        throw new Error('Não consegui concluir agora. Tente de novo.');
      } finally {
        // Atualiza o contador também quando o usuário para ou algo falha.
        onUsage();
      }
    },
  };
}

export function createAttachments({
  onFailure,
}: {
  onFailure?: (error: unknown) => void;
} = {}): AttachmentAdapter {
  const compressed = new Map<string, string>();
  // O assistant-ui cancela adds em andamento sem chamar remove(); sem TTL um
  // id cancelado bloquearia uma vaga para sempre. O prazo também limpa o
  // data URL comprimido correspondente.
  const assets = new Map<string, number>();
  const ASSET_TTL = 120_000;

  const pruneExpiredAssets = () => {
    const now = Date.now();
    for (const [id, when] of assets) {
      if (now - when <= ASSET_TTL) continue;
      assets.delete(id);
      compressed.delete(id);
    }
  };

  return {
    accept: '*',
    async add({ file }) {
      const looksLikeImage =
        file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(file.name);
      if (!looksLikeImage) {
        const error = new Error('Só consigo anexar imagens. Tente uma foto ou print.');
        onFailure?.(error);
        throw error;
      }
      pruneExpiredAssets();
      if (assets.size >= MAX_IMAGES) {
        const error = new Error('Você pode anexar até 4 imagens por mensagem.');
        onFailure?.(error);
        throw error;
      }
      const id = crypto.randomUUID();
      assets.set(id, Date.now());
      try {
        const complete = await compressImage(file);
        compressed.set(id, complete);
        try {
          const preview = await shrinkImage(complete);
          rememberPreview(complete, preview);
        } catch {
          // Sem miniatura: o chat-store guarda a imagem só se ela for pequena.
        }
        return {
          id,
          type: 'image',
          name: file.name || 'comprovante.jpg',
          contentType: 'image/jpeg',
          file,
          status: { type: 'requires-action' as const, reason: 'composer-send' as const },
        };
      } catch (error) {
        assets.delete(id);
        onFailure?.(error);
        throw error;
      }
    },
    async send(attachment) {
      let image = compressed.get(attachment.id);
      compressed.delete(attachment.id);
      assets.delete(attachment.id);
      if (!image) {
        // A varredura por TTL pode ter liberado a imagem de um rascunho longo:
        // recompressa do arquivo original em vez de falhar.
        if (!attachment.file) throw new Error('Não consegui preparar essa imagem.');
        image = await compressImage(attachment.file);
        try {
          const preview = await shrinkImage(image);
          rememberPreview(image, preview);
        } catch {
          // Sem miniatura: o chat-store guarda a imagem só se ela for pequena.
        }
      }
      return {
        ...attachment,
        status: { type: 'complete' as const },
        content: [{ type: 'image' as const, image }],
      };
    },
    async remove(attachment) {
      compressed.delete(attachment.id);
      assets.delete(attachment.id);
    },
  };
}
