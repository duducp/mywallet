'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AltArrowDownLinear,
  ArrowLeftLinear,
  CheckCircleLinear,
  CloseCircleLinear,
  CopyLinear,
  GalleryLinear,
  MagicStickLinear,
  MicrophoneLinear,
  PlainLinear,
  StopCircleLinear,
  TrashBinMinimalisticLinear,
} from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { hoje } from '@/lib/util';
import { cx } from '@/utils/cx';
import ChatBlocos from '@/components/ChatBlocos';
import { Button } from '@/components/base/buttons/button';
import { IconeBotao } from '@/components/ui/icone-botao';
import { TextoRico } from '@/components/ui/texto-rico';
import { useToast } from '@/components/ui/toast';
import { useMensagens, definirMensagens, limparMensagens, type Mensagem } from '@/lib/chat-store';
import type { BlocoConfirmacao } from '@/lib/chat-blocos';

const horaCurta = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function mensagemAmigavel(texto: string): string {
  if (/jwt|expected 3 parts|sess[ãa]o inv|401/i.test(texto)) return 'Sua sessão expirou. Entre de novo para continuar.';
  if (/failed to fetch|network|conex/i.test(texto)) return 'Sem conexão com o assistente. Verifique a internet e tente de novo.';
  if (/limite/i.test(texto)) return texto;
  return texto || 'Não consegui concluir agora. Tente de novo.';
}

const SUGESTOES = [
  'Comprei 0,01 BTC por R$ 3.000 na Binance hoje',
  'Vendi 0,005 BTC por R$ 1.800 na Binance ontem',
  'Ganhei 0,1 SOL de airdrop na Phantom hoje',
  'Como estou de lucro?',
];

type Uso = {
  hora: { usadas: number; limite: number };
  dia: { usadas: number; limite: number };
  imagens: { usadas: number; limite: number };
};

// Reduz a foto (máx. 1600 px) e converte para JPEG antes de enviar.
async function comprimir(file: File): Promise<string> {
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

async function lerEventos(resp: Response, aoEvento: (evento: Record<string, unknown>) => void) {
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
        aoEvento(JSON.parse(linha.slice(6)));
      } catch {
        // Evento malformado: ignora.
      }
    }
  }
}

type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
  painel?: boolean;
};

export default function Chat({ aberto = true, onFechar = () => {}, onMudou = () => {}, pagina = false, painel = false }: ChatProps) {
  const router = useRouter();
  const { mostrar } = useToast();
  const [uid, setUid] = useState<string | null>(null);
  const msgs = useMensagens(uid);
  const [copiado, setCopiado] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [imagem, setImagem] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [etapa, setEtapa] = useState('');
  const [ouvindo, setOuvindo] = useState(false);
  const [temVoz, setTemVoz] = useState(false);
  const [uso, setUso] = useState<Uso | null>(null);
  const fim = useRef<HTMLDivElement>(null);
  const msgsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const reconhecimento = useRef<any>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [noFim, setNoFim] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (noFim) fim.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, enviando, aberto]); // noFim de propósito fora: evita puxar a tela ao voltar

  useEffect(() => {
    const w = window as any;
    setTemVoz(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  async function carregarUso() {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const r = await fetch('/api/chat', { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setUso(await r.json());
    } catch {
      // Sem contador: o assistente segue funcionando.
    }
  }

  useEffect(() => {
    if (uid) void carregarUso();
  }, [uid]);

  async function usarArquivo(f: File) {
    if (!f.type.startsWith('image/')) return;
    try {
      setImagem(await comprimir(f));
    } catch (err) {
      definirMensagens((p) => [...p, { role: 'assistant', content: (err as Error).message, erro: true, hora: Date.now() }]);
    }
  }

  async function escolherImagem(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) await usarArquivo(f);
  }

  function colar(e: React.ClipboardEvent<HTMLInputElement>) {
    const item = [...e.clipboardData.items].find((i) => i.kind === 'file' && i.type.startsWith('image/'));
    if (!item) return;
    const f = item.getAsFile();
    if (!f) return;
    e.preventDefault();
    usarArquivo(f);
  }

  async function executarEnvio(historico: Mensagem[], anexo: string | null) {
    if (enviando) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setEnviando(true);
    setEtapa('Pensando…');
    definirMensagens([...historico, { role: 'assistant', content: '', hora: Date.now() }]);

    const resumo = historico.length > 14
      ? historico.slice(0, -12)
        .map((m) => `${m.role === 'user' ? 'Pedido' : 'Resposta'}: ${m.content.slice(0, 180)}`)
        .join('\n')
        .slice(-2000)
      : '';

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        signal: controller.signal,
        body: JSON.stringify({
          hoje: hoje(),
          imagem: anexo,
          resumo,
          messages: historico
            .filter((m) => !m.erro && m.content.trim())
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!resp.ok) {
        const j = await resp.json().catch(() => null);
        throw new Error(j?.erro ?? 'Falha ao falar com o assistente.');
      }

      await lerEventos(resp, (evento) => {
        if (evento.tipo === 'delta') {
          const parte = String(evento.texto ?? '');
          definirMensagens((p) => p.map((m, i) => (i === p.length - 1 ? { ...m, content: m.content + parte } : m)));
        }
        if (evento.tipo === 'etapa') setEtapa(String(evento.texto ?? ''));
        if (evento.tipo === 'erro') throw new Error(String(evento.mensagem ?? 'Falha no assistente.'));
        if (evento.tipo === 'fim') {
          definirMensagens((p) => p.map((m, i) => (i === p.length - 1
            ? { ...m, content: String(evento.resposta ?? m.content), ui: evento.ui as any, hora: Date.now() }
            : m)));
          if (evento.mudou) onMudou();
          void carregarUso();
        }
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        definirMensagens((p) => p.map((m, i) => (i === p.length - 1
          ? { ...m, content: m.content || 'Resposta interrompida.', interrompido: true, hora: Date.now() }
          : m)));
      } else {
        const mensagem = mensagemAmigavel((e as Error).message);
        definirMensagens((p) => p.map((m, i) => (i === p.length - 1
          ? { ...m, content: mensagem, erro: true, hora: Date.now() }
          : m)));
      }
    } finally {
      setEnviando(false);
      setEtapa('');
      abortRef.current = null;
      inputRef.current?.focus();
      void carregarUso();
    }
  }

  function enviar(t?: string) {
    const digitado = (t ?? texto).trim();
    const anexo = t ? null : imagem;
    if ((!digitado && !anexo) || enviando) return;
    const nova: Mensagem = { role: 'user', content: digitado || 'Segue o comprovante.', imagem: anexo ?? undefined, hora: Date.now() };
    const base = [...msgs, nova];
    setTexto('');
    setImagem(null);
    void executarEnvio(base, anexo);
  }

  function parar() {
    abortRef.current?.abort();
  }

  function tentarDeNovo(indice: number) {
    const antes = msgs.slice(0, indice);
    let idxUser = -1;
    for (let i = antes.length - 1; i >= 0; i--) {
      if (antes[i].role === 'user') { idxUser = i; break; }
    }
    if (idxUser < 0) return;
    void executarEnvio(antes.slice(0, idxUser + 1), null);
  }

  function limparConversa() {
    abortRef.current?.abort();
    limparMensagens();
    setEtapa('');
    setTexto('');
    setImagem(null);
  }

  async function desfazer(id: string) {
    const { error } = await supabase.from('lancamentos').delete().eq('id', id);
    if (error) {
      mostrar('Não consegui desfazer: ' + error.message, 'erro');
      return;
    }
    mostrar('Lançamento desfeito.', 'sucesso');
    onMudou();
  }

  function ouvir() {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;
    if (ouvindo) { reconhecimento.current?.stop(); return; }
    const r = new SR();
    r.lang = 'pt-BR';
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e: any) => {
      const fala = e.results[0][0].transcript;
      setTexto((p) => (p ? p + ' ' : '') + fala);
    };
    r.onend = () => setOuvindo(false);
    r.onerror = () => setOuvindo(false);
    reconhecimento.current = r;
    setOuvindo(true);
    r.start();
  }

  async function copiar(texto: string, i: number) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(i);
      setTimeout(() => setCopiado((atual) => (atual === i ? null : atual)), 2000);
    } catch {
      // clipboard indisponível; não quebra a mensagem
    }
  }

  async function confirmar(b: BlocoConfirmacao) {
    if (enviando) return;
    const base: Mensagem[] = [...msgs, { role: 'user', content: 'Confirmar lançamento', hora: Date.now() }];
    setEnviando(true);
    setEtapa('Registrando…');
    definirMensagens([...base, { role: 'assistant', content: '', hora: Date.now() }]);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ hoje: hoje(), confirmacao: b }),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.erro ?? 'Falha ao confirmar o lançamento.');
      definirMensagens((p) => p.map((m, i) => (i === p.length - 1
        ? { ...m, content: j.resposta, ui: j.ui, hora: Date.now() }
        : m)));
      if (j.mudou) onMudou();
    } catch (e) {
      definirMensagens((p) => p.map((m, i) => (i === p.length - 1
        ? { ...m, content: mensagemAmigavel((e as Error).message), erro: true, hora: Date.now() }
        : m)));
    } finally {
      setEnviando(false);
      setEtapa('');
      void carregarUso();
    }
  }

  function cancelar() {
    definirMensagens((p) => [
      ...p,
      { role: 'user', content: 'Não, cancelar.', hora: Date.now() },
      { role: 'assistant', content: 'Tudo bem, não registrei nada.', hora: Date.now() },
    ]);
  }

  if (!pagina && !aberto) return null;

  const raiz = pagina
    ? 'chat-entrada fixed inset-0 z-50 flex flex-col bg-background-full lg:left-60'
    : painel
      ? 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-2xl'
      : 'chat-entrada fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-2xl';

  const largura = pagina ? 'mx-auto w-full max-w-3xl' : '';
  const restanteHora = uso ? uso.hora.limite - uso.hora.usadas : null;

  return (
    <div className={raiz} data-no-ptr>
      <div className={cx('flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]', largura)}>
        <div className='flex min-w-0 items-center gap-2.5'>
          <div className='grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-white'><MagicStickLinear size={16} /></div>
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
          {msgs.length > 0 ? (
            <IconeBotao icone={TrashBinMinimalisticLinear} rotulo='Nova conversa' onClick={limparConversa} />
          ) : null}
          <IconeBotao icone={pagina ? ArrowLeftLinear : CloseCircleLinear} rotulo={pagina ? 'Voltar' : 'Fechar'} onClick={() => { abortRef.current?.abort(); onFechar(); }} />
        </div>
      </div>

      <div
        className={cx('flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4', largura)}
        role='log'
        aria-live='polite'
        aria-relevant='additions text'
        aria-busy={enviando}
        aria-label='Conversa com o assistente'
        ref={msgsRef}
        onScroll={() => {
          const el = msgsRef.current;
          if (el) setNoFim(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
      >
        {msgs.length === 0 && (
          <>
            <div className='max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'>
              Oi! Me conta o que você comprou ou vendeu, ou envie a foto de um comprovante, e eu faço o lançamento. Se faltar alguma informação, eu pergunto.
            </div>
            <div className='flex flex-col items-start gap-2'>
              {SUGESTOES.map((s) => (
                <Button key={s} variant='secondary' size='small' className='h-auto justify-start whitespace-normal py-2 text-left' onClick={() => enviar(s)}>{s}</Button>
              ))}
            </div>
            {uso ? (
              <p className='ps-1 text-caption-1-regular text-text-tertiary'>
                Uso hoje: {uso.dia.usadas}/{uso.dia.limite} · nesta hora: {uso.hora.usadas}/{uso.hora.limite}
              </p>
            ) : null}
          </>
        )}

        {msgs.map((m, i) => (
          <Fragment key={i}>
            <div className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2.5 text-body-regular ${m.role === 'user' ? 'self-end whitespace-pre-wrap rounded-br-sm bg-accent-600 text-white' : 'self-start rounded-bl-sm bg-background-tertiary-default text-text-primary'} ${m.erro ? 'bg-background-tertiary-error text-text-error-primary' : ''}`}>
              {m.imagem ? <img src={m.imagem} alt='Comprovante enviado' className='mb-1.5 block max-h-[220px] max-w-full rounded-lg' /> : null}
              {m.role === 'assistant' && !m.erro ? <TextoRico texto={m.content || (enviando && i === msgs.length - 1 ? '…' : '')} /> : m.content}
            </div>

            <div className={`flex items-center gap-2 text-caption-1-regular text-text-tertiary ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.hora ? <time>{horaCurta(m.hora)}</time> : null}
              {m.interrompido ? <span>interrompido</span> : null}
              {m.role === 'assistant' && m.erro ? (
                <button className='inline-flex items-center gap-1 text-text-error-primary hover:underline' onClick={() => tentarDeNovo(i)}>
                  Tentar de novo
                </button>
              ) : null}
              {m.role === 'assistant' && !m.erro && m.content ? (
                <button className='inline-flex items-center gap-1 text-text-tertiary transition hover:text-text-primary' onClick={() => copiar(m.content, i)} aria-label='Copiar resposta'>
                  {copiado === i ? <CheckCircleLinear size={13} /> : <CopyLinear size={13} />}
                  {copiado === i ? 'Copiado' : 'Copiar'}
                </button>
              ) : null}
            </div>

            {m.ui?.length ? (
              <ChatBlocos
                blocos={m.ui}
                onAcao={(texto) => enviar(texto)}
                onNavegar={(destino) => router.push(destino)}
                onConfirmar={confirmar}
                onCancelar={cancelar}
                onDesfazer={desfazer}
                ocupado={enviando}
              />
            ) : null}
          </Fragment>
        ))}

        {enviando && !msgs.some((m, i) => i === msgs.length - 1 && m.content) && (
          <div className='max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5'>
            <span className='flex items-center gap-2'>
              <span className='flex items-center gap-1' aria-label='Assistente digitando'>
                <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
                <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
                <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
              </span>
              {etapa ? <span className='text-caption-1-regular text-text-tertiary'>{etapa}</span> : null}
            </span>
          </div>
        )}

        <div ref={fim} />
      </div>

      {imagem && (
        <div className={cx('flex items-center gap-2.5 border-t border-separator-border px-3 py-2 text-body-2-regular text-text-tertiary', largura)}>
          <img src={imagem} alt='Comprovante anexado' className='size-11 rounded-lg border border-border-button-default object-cover' />
          <span className='flex-1'>Comprovante anexado</span>
          <Button variant='secondary' size='small' iconOnly leadingIcon={CloseCircleLinear} onClick={() => setImagem(null)} aria-label='Remover imagem' />
        </div>
      )}

      {!noFim && (
        <button
          className='absolute bottom-[4.5rem] right-3 z-10 grid size-9 place-items-center rounded-full border border-border-button-default bg-background-primary-default shadow-lg'
          onClick={() => fim.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label='Ir para o fim'
        >
          <AltArrowDownLinear size={16} />
        </button>
      )}

      <div className={cx('flex items-center gap-2 border-t border-separator-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]', largura)}>
        <input ref={arquivoRef} type='file' accept='image/*' hidden onChange={escolherImagem} />
        <IconeBotao icone={GalleryLinear} rotulo='Anexar comprovante' onClick={() => arquivoRef.current?.click()} disabled={enviando} />
        {temVoz && (
          <IconeBotao
            icone={MicrophoneLinear}
            rotulo='Falar'
            onClick={ouvir}
            className={ouvindo ? 'bg-background-tertiary-error text-text-error-primary' : ''}
          />
        )}
        <input
          ref={inputRef}
          className='h-10 min-w-0 flex-1 rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent placeholder:text-text-tertiary focus-visible:ring-border-focus-ring'
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onPaste={colar}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }}
          placeholder={imagem ? 'Mensagem (opcional)' : 'Ex.: comprei 0,5 ETH na Binance por 6 mil'}
          title='Você também pode colar uma imagem (Ctrl+V)'
          disabled={enviando}
        />
        {enviando ? (
          <button
            type='button'
            onClick={parar}
            aria-label='Parar resposta'
            title='Parar'
            className='grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-white shadow-sm transition hover:opacity-90 active:scale-95'
          >
            <StopCircleLinear size={20} aria-hidden />
          </button>
        ) : (
          <button
            type='button'
            onClick={() => enviar()}
            disabled={!texto.trim() && !imagem}
            aria-label='Enviar'
            title='Enviar'
            className='grid size-10 shrink-0 place-items-center rounded-full bg-accent-600 text-white shadow-sm transition hover:opacity-90 active:scale-95 disabled:pointer-events-none disabled:opacity-40'
          >
            <PlainLinear size={20} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
