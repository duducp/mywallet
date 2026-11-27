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
