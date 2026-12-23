'use client';

import type {
  AttachmentAdapter,
  ChatModelAdapter,
  ChatModelRunResult,
  ThreadMessage,
} from '@assistant-ui/react';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';
import { fetchComSessao } from '@/lib/api';
import { comprimirImagem, reduzirImagem } from '@/lib/imagem';
import { lembrarPrevia } from '@/lib/chat-preview';
import { hoje } from '@/lib/formato';

type Evento = Record<string, unknown>;

// Manter em sincronia com MAX_IMAGENS em app/api/chat/route.ts.
const MAX_IMAGENS = 4;

// Confirmações já aplicadas nesta sessão. Este Set vive só em memória: ele
// impede que o mesmo pedido de confirmação gere um lançamento duplicado quando
// o assistant-ui reexecuta o adapter (ex.: botão "Recarregar"/Reload). Como um
// recarregamento de página zera o módulo, o guard que sobrevive a isso é a
// supressão do botão na UI (metadata.custom.confirmacao, consumida na Task 6).
const confirmados = new Set<string>();

function mensagemAmigavel(texto: string): string {
  if (/jwt|expected 3 parts|sess[ãa]o inv|401/i.test(texto)) return 'Sua sessão expirou. Entre de novo para continuar.';
  if (/failed to fetch|network|conex/i.test(texto)) return 'Sem conexão com o assistente. Verifique a internet e tente de novo.';
  if (/limite/i.test(texto)) return texto;
  return texto || 'Não consegui concluir agora. Tente de novo.';
}

function eventoDeBloco(bloco: string): Evento | null {
  const dados = bloco
    .split(/\r?\n/)
    .filter((linha) => linha.startsWith('data:'))
    .map((linha) => linha.replace(/^data:\s?/, ''))
    .join('\n');
  if (!dados) return null;
  try {
    return JSON.parse(dados) as Evento;
  } catch {
    // Evento malformado: ignora.
    return null;
  }
}

async function* lerEventos(resp: Response): AsyncGenerator<Evento> {
  const reader = resp.body?.getReader();
  if (!reader) throw new Error('O assistente não devolveu uma resposta válida.');
  const dec = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += dec.decode(value, { stream: true });
      const partes = buffer.split(/\r?\n\r?\n/);
      buffer = partes.pop() ?? '';
      for (const parte of partes) {
        const evento = eventoDeBloco(parte);
        if (evento) yield evento;
      }
    }

    // O stream fechou sem o separador final: aproveita o que sobrou.
    const restante = eventoDeBloco(buffer);
    if (restante) yield restante;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function imagemDeParte(p: unknown): string | null {
  if (!p || typeof p !== 'object') return null;
  const parte = p as { type?: string; image?: unknown };
  return parte.type === 'image' && typeof parte.image === 'string' ? parte.image : null;
}

function imagensDe(message: ThreadMessage | undefined): string[] {
  if (!message || message.role !== 'user') return [];
  const lista: string[] = [];
  for (const p of message.content) {
    const img = imagemDeParte(p);
    if (img) lista.push(img);
  }
  for (const anexo of message.attachments ?? []) {
    for (const p of anexo.content ?? []) {
      const img = imagemDeParte(p);
      if (img) lista.push(img);
    }
  }
  return [...new Set(lista)].slice(0, MAX_IMAGENS);
}

function temImagem(message: ThreadMessage | undefined): boolean {
  if (!message || message.role !== 'user') return false;
  for (const p of message.content) {
    if (imagemDeParte(p)) return true;
  }
  for (const anexo of message.attachments ?? []) {
    for (const p of anexo.content ?? []) {
      if (imagemDeParte(p)) return true;
    }
  }
  return false;
}

function textoDe(message: ThreadMessage): string {
  const texto = message.content
    .map((p) => (p.type === 'text' ? p.text : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
  if (texto) return texto;
  if (message.role === 'user' && temImagem(message)) return 'Segue o comprovante.';
  return '';
}

function falhou(m: ThreadMessage): boolean {
  return m.role === 'assistant' && m.status.type === 'incomplete' && m.status.reason === 'error';
}

function montarPedido(messages: readonly ThreadMessage[]) {
  const conversa = messages
    .filter((m) => !falhou(m))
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
  if (!texto && !etapa) return undefined;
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

async function* confirmarLote(
  blocos: BlocoConfirmacao[],
  onMudou: () => void,
  onUso: () => void,
  abortSignal?: AbortSignal,
): AsyncGenerator<ChatModelRunResult, void, unknown> {
  const ok: string[] = [];
  const falhou: string[] = [];
  const falhas: string[] = [];
  const ui: Bloco[] = [];
  let mudou = false;

  try {
    for (let i = 0; i < blocos.length; i++) {
      if (abortSignal?.aborted) break;
      const b = blocos[i];
      if (!b.id) {
        falhas.push(`Falha em ${b.simbolo}: confirme este lançamento individualmente.`);
        continue;
      }
      yield { content: conteudo('', `Confirmando ${i + 1} de ${blocos.length}…`) };

      if (confirmados.has(b.id)) {
        ok.push(b.id);
        continue;
      }

      let resp: Response | undefined;
      let j: {
        erro?: string;
        resposta?: string;
        mudou?: boolean;
        jaConfirmado?: boolean;
        ui?: unknown;
      } | null = null;

      try {
        resp = await fetchComSessao('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hoje: hoje(), confirmacao: b }),
        });
        j = await resp.json().catch(() => null);
      } catch (e) {
        falhou.push(b.id);
        falhas.push(`Falha em ${b.simbolo}: ${mensagemAmigavel((e as Error).message)}`);
        continue;
      }

      if (!resp?.ok || (!j?.mudou && !j?.jaConfirmado)) {
        falhou.push(b.id);
        falhas.push(`Falha em ${b.simbolo}: ${mensagemAmigavel(String(j?.erro ?? j?.resposta ?? 'não foi possível confirmar.'))}`);
        continue;
      }

      confirmados.add(b.id);
      ok.push(b.id);
      if (j.mudou) mudou = true;
      if (Array.isArray(j.ui)) ui.push(...(j.ui as Bloco[]));
    }
  } finally {
    if (mudou) onMudou();
    onUso();
  }

  if (abortSignal?.aborted) return;

  const total = blocos.length;
  const resumo = ok.length === total
    ? `${ok.length} ${ok.length === 1 ? 'lançamento confirmado' : 'lançamentos confirmados'}.`
    : `${ok.length} de ${total} ${total === 1 ? 'lançamento confirmado' : 'lançamentos confirmados'}.`;
  const resposta = [resumo, ...falhas].join('\n');

  yield {
    content: comBlocos(resposta, ui),
    metadata: {
      custom: {
        confirmacao: true,
        confirmacoesOk: [...new Set(ok)],
        confirmacoesFalhou: falhou,
      },
    },
  };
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

      if (Array.isArray(custom.confirmacoes) && custom.confirmacoes.length > 0) {
        const vistos = new Set<string>();
        const blocos = (custom.confirmacoes as unknown[])
          .filter((b): b is BlocoConfirmacao => Boolean(b)
            && typeof b === 'object'
            && (b as BlocoConfirmacao).tipo === 'confirmacao')
          .filter((b) => {
            if (!b.id) return true;
            if (vistos.has(b.id)) return false;
            vistos.add(b.id);
            return true;
          });
        yield* confirmarLote(blocos, onMudou, onUso, abortSignal);
        return;
      }

      const confirmacao = custom.confirmacao as BlocoConfirmacao | undefined;
      if (confirmacao && ultima) {
        if (confirmados.has(ultima.id)) {
          yield {
            content: [{ type: 'text', text: 'Este lançamento já foi confirmado.' }],
            metadata: { custom: { confirmacao: true } },
          };
          return;
        }

        yield { content: conteudo('', 'Registrando…') };

        const falhouId = (texto: string) => ({
          content: [{ type: 'text' as const, text: texto }],
          metadata: {
            custom: {
              confirmacao: true,
              confirmacoesFalhou: confirmacao.id ? [confirmacao.id] : [],
            },
          },
        });

        let resp: Response | undefined;
        let j: { erro?: string; resposta?: string; mudou?: boolean; jaConfirmado?: boolean; ui?: unknown } | null = null;
        try {
          // Sem abortSignal: é uma escrita. Parar não pode interromper no meio
          // e deixar onMudou/onUso sem disparar (o servidor já pode ter gravado).
          resp = await fetchComSessao('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hoje: hoje(), confirmacao }),
          });
          j = await resp.json().catch(() => null);
        } catch (e) {
          onUso();
          yield falhouId(mensagemAmigavel((e as Error).message));
          return;
        }

        if (!resp?.ok) {
          onUso();
          yield falhouId(mensagemAmigavel(j?.erro ?? 'Falha ao confirmar o lançamento.'));
          return;
        }
        if (!j?.mudou && !j?.jaConfirmado) {
          onUso();
          yield falhouId(mensagemAmigavel(String(j?.resposta ?? 'Não foi possível confirmar o lançamento.')));
          return;
        }

        confirmados.add(ultima.id);
        if (j?.mudou) onMudou();
        onUso();
        yield {
          content: comBlocos(String(j?.resposta ?? 'Lançamento confirmado.'), j?.ui),
          metadata: { custom: { confirmacao: true } },
        };
        return;
      }

      const { resumo, conversa } = montarPedido(messages);
      const imagens = imagensDe(ultima);

      try {
        let resp: Response;
        try {
          resp = await fetchComSessao('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: abortSignal,
            body: JSON.stringify({ hoje: hoje(), imagens, resumo, messages: conversa }),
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
              yield { content: comBlocos(resposta, evento.ui) };
              return;
            }
          }
        } catch (e) {
          if ((e as Error).name === 'AbortError' || abortSignal.aborted) return;
          throw new Error(mensagemAmigavel((e as Error).message));
        }

        if (acumulado) {
          yield { content: comBlocos(acumulado, undefined) };
          return;
        }
        throw new Error('Não consegui concluir agora. Tente de novo.');
      } finally {
        // Atualiza o contador também quando o usuário para ou algo falha.
        onUso();
      }
    },
  };
}

export function criarAnexos({
  onErro,
}: {
  onErro?: (erro: unknown) => void;
} = {}): AttachmentAdapter {
  const comprimidos = new Map<string, string>();
  // O assistant-ui cancela adds em andamento sem chamar remove(); sem TTL um
  // id cancelado bloquearia uma vaga para sempre. O prazo também limpa o
  // data URL comprimido correspondente.
  const ativos = new Map<string, number>();
  const TTL_ATIVO = 120_000;

  const limparAtivosVencidos = () => {
    const agora = Date.now();
    for (const [id, quando] of ativos) {
      if (agora - quando <= TTL_ATIVO) continue;
      ativos.delete(id);
      comprimidos.delete(id);
    }
  };

  return {
    accept: '*',
    async add({ file }) {
      const pareceImagem =
        file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(file.name);
      if (!pareceImagem) {
        const erro = new Error('Só consigo anexar imagens. Tente uma foto ou print.');
        onErro?.(erro);
        throw erro;
      }
      limparAtivosVencidos();
      if (ativos.size >= MAX_IMAGENS) {
        const erro = new Error('Você pode anexar até 4 imagens por mensagem.');
        onErro?.(erro);
        throw erro;
      }
      const id = crypto.randomUUID();
      ativos.set(id, Date.now());
      try {
        const completa = await comprimirImagem(file);
        comprimidos.set(id, completa);
        try {
          const previa = await reduzirImagem(completa);
          lembrarPrevia(completa, previa);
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
      } catch (erro) {
        ativos.delete(id);
        onErro?.(erro);
        throw erro;
      }
    },
    async send(attachment) {
      let image = comprimidos.get(attachment.id);
      comprimidos.delete(attachment.id);
      ativos.delete(attachment.id);
      if (!image) {
        // A varredura por TTL pode ter liberado a imagem de um rascunho longo:
        // recompressa do arquivo original em vez de falhar.
        if (!attachment.file) throw new Error('Não consegui preparar essa imagem.');
        image = await comprimirImagem(attachment.file);
        try {
          const previa = await reduzirImagem(image);
          lembrarPrevia(image, previa);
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
      comprimidos.delete(attachment.id);
      ativos.delete(attachment.id);
    },
  };
}
