'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AltArrowDownLinear, ArrowLeftLinear, CheckCircleLinear, CloseCircleLinear, CopyLinear, GalleryLinear, MagicStickLinear, MicrophoneLinear, PlainLinear } from 'solar-icon-set';
import { supabase } from '@/lib/supabase';
import { hoje } from '@/lib/util';
import ChatBlocos from '@/components/ChatBlocos';
import { Button } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';
import type { Bloco, BlocoConfirmacao } from '@/lib/chat-blocos';

type Msg = { role: 'user' | 'assistant'; content: string; erro?: boolean; imagem?: string; ui?: Bloco[]; hora?: number };

const horaCurta = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const SUGESTOES = [
  'Comprei 0,01 BTC por R$ 3.000 na Binance hoje',
  'Vendi 0,005 BTC por R$ 1.800 na Binance ontem',
  'Ganhei 0,1 SOL de airdrop na Phantom hoje',
  'Como estou de lucro?',
];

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

type ChatProps = {
  aberto?: boolean;
  onFechar?: () => void;
  onMudou?: () => void;
  pagina?: boolean;
  painel?: boolean;
};

export default function Chat({ aberto = true, onFechar = () => {}, onMudou = () => {}, pagina = false, painel = false }: ChatProps) {
  const router = useRouter();
  const [copiado, setCopiado] = useState<number | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState('');
  const [imagem, setImagem] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [temVoz, setTemVoz] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const msgsRef = useRef<HTMLDivElement>(null);
  const [noFim, setNoFim] = useState(true);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const reconhecimento = useRef<any>(null);

  useEffect(() => {
    if (noFim) fim.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, enviando, aberto]); // noFim de propósito fora: evita puxar a tela ao voltar
  useEffect(() => {
    const w = window as any;
    setTemVoz(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  async function usarArquivo(f: File) {
    if (!f.type.startsWith('image/')) return;
    try {
      setImagem(await comprimir(f));
    } catch (err) {
      setMsgs((p) => [...p, { role: 'assistant', content: (err as Error).message, erro: true }]);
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

  async function enviar(t?: string) {
    const digitado = (t ?? texto).trim();
    const anexo = t ? null : imagem;
    if ((!digitado && !anexo) || enviando) return;
    const nova: Msg = { role: 'user', content: digitado || 'Segue o comprovante.', imagem: anexo ?? undefined, hora: Date.now() };
    const novas: Msg[] = [...msgs, nova];
    setMsgs(novas);
    setTexto('');
    setImagem(null);
    setEnviando(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          hoje: hoje(),
          imagem: anexo,
          messages: novas
            .filter((m) => !m.erro)
            .map((m) => ({ role: m.role, content: m.imagem && m !== nova ? m.content + ' [imagem enviada antes]' : m.content })),
        }),
      });
      const j = await resp.json();
      if (!resp.ok) throw new Error(j.erro ?? 'Falha ao falar com o assistente.');
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta, ui: j.ui, hora: Date.now() }]);
      if (j.mudou) onMudou();
    } catch (e) {
      setMsgs((p) => [...p, { role: 'assistant', content: (e as Error).message, erro: true }]);
    } finally {
      setEnviando(false);
    }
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
    setMsgs((p) => [...p, { role: 'user', content: 'Confirmar lançamento', hora: Date.now() }]);
    setEnviando(true);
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
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta, ui: j.ui, hora: Date.now() }]);
      if (j.mudou) onMudou();
    } catch (e) {
      setMsgs((p) => [...p, { role: 'assistant', content: (e as Error).message, erro: true, hora: Date.now() }]);
    } finally {
      setEnviando(false);
    }
  }

  function cancelar() {
    setMsgs((p) => [
      ...p,
      { role: 'user', content: 'Não, cancelar.', hora: Date.now() },
      { role: 'assistant', content: 'Tudo bem, não registrei nada.', hora: Date.now() },
    ]);
  }

  if (!pagina && !aberto) return null;

  const raiz = pagina
    ? 'fixed inset-0 z-50 flex flex-col bg-background-full lg:left-60'
    : painel
      ? 'fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-separator-border sm:shadow-2xl'
      : 'fixed inset-0 z-[60] flex flex-col bg-background-primary-default sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border-button-default sm:shadow-2xl';

  const largura = pagina ? 'mx-auto w-full max-w-3xl' : '';

  return (
    <div className={raiz} data-no-ptr>
      <div className={cx('flex items-center justify-between gap-3 border-b border-separator-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]', largura)}>
        <div className='flex items-center gap-2.5'>
          <div className='grid size-8 place-items-center rounded-lg bg-accent-600 text-white'><MagicStickLinear size={16} /></div>
          <div>
            <strong className='text-body-medium text-text-primary'>Assistente</strong>
            <div className='text-caption-1-regular text-text-tertiary'>Seus lançamentos e dúvidas sobre cripto</div>
          </div>
        </div>
        <Button variant='secondary' size='small' iconOnly leadingIcon={pagina ? ArrowLeftLinear : CloseCircleLinear} onClick={onFechar} aria-label={pagina ? 'Voltar' : 'Fechar'} />
      </div>

      <div
        className={cx('flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4', largura)}
        role='log'
        aria-label='Conversa com o assistente'
        ref={msgsRef}
        onScroll={() => {
          const el = msgsRef.current;
          if (el) setNoFim(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
      >
        {msgs.length === 0 && (
          <>
            <div className='max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5 text-body-regular text-text-primary'>Oi! Me conta o que você comprou ou vendeu, ou envie a foto de um comprovante, e eu faço o lançamento. Se faltar alguma informação, eu pergunto.</div>
            <div className='flex flex-col items-start gap-2'>
              {SUGESTOES.map((s) => (
                <Button key={s} variant='secondary' size='small' className='h-auto justify-start whitespace-normal py-2 text-left' onClick={() => enviar(s)}>{s}</Button>
              ))}
            </div>
          </>
        )}
        {msgs.map((m, i) => (
          <Fragment key={i}>
            <div className={cx(
              'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-body-regular',
              m.role === 'user' ? 'self-end rounded-br-sm bg-accent-600 text-white' : 'self-start rounded-bl-sm bg-background-tertiary-default text-text-primary',
              m.erro && 'bg-background-tertiary-error text-text-error-primary',
            )}>
              {m.imagem && <img src={m.imagem} alt='Comprovante enviado' className='mb-1.5 block max-h-[220px] max-w-full rounded-lg' />}
              {m.content}
            </div>
            <div className={cx('flex items-center gap-2 text-caption-1-regular text-text-tertiary', m.role === 'user' && 'justify-end')}>
              {m.hora ? <time>{horaCurta(m.hora)}</time> : null}
              {m.role === 'assistant' && !m.erro ? (
                <button className='inline-flex items-center gap-1 text-text-tertiary transition hover:text-text-primary' onClick={() => copiar(m.content, i)} aria-label='Copiar resposta'>
                  {copiado === i ? <CheckCircleLinear size={13} /> : <CopyLinear size={13} />}
                  {copiado === i ? 'Copiado' : 'Copiar'}
                </button>
              ) : null}
            </div>
            {m.ui?.length ? (
              <ChatBlocos
                blocos={m.ui}
                onAcao={enviar}
                onNavegar={(destino) => router.push(destino)}
                onConfirmar={confirmar}
                onCancelar={cancelar}
                ocupado={enviando}
              />
            ) : null}
          </Fragment>
        ))}
        {enviando && (
          <div className='max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-background-tertiary-default px-3.5 py-2.5'>
            <span className='flex items-center gap-1' aria-label='Assistente digitando'>
              <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:0ms]' />
              <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:150ms]' />
              <i className='size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:300ms]' />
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
        <Button variant='secondary' size='small' iconOnly leadingIcon={GalleryLinear} onClick={() => arquivoRef.current?.click()} disabled={enviando} aria-label='Anexar comprovante' />
        {temVoz && (
          <Button
            variant='secondary' size='small' iconOnly leadingIcon={MicrophoneLinear} onClick={ouvir} aria-label='Falar'
            className={ouvindo ? 'bg-background-tertiary-error text-text-error-primary' : ''}
          />
        )}
        <input
          className='h-9 min-w-0 flex-1 rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary outline-none ring-2 ring-inset ring-transparent placeholder:text-text-tertiary focus-visible:ring-border-focus-ring'
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onPaste={colar}
          onKeyDown={(e) => { if (e.key === 'Enter') enviar(); }}
          placeholder={imagem ? 'Mensagem (opcional)' : 'Ex.: comprei 0,5 ETH na Binance por 6 mil'}
          title='Você também pode colar uma imagem (Ctrl+V)'
          disabled={enviando}
        />
        <Button size='small' iconOnly leadingIcon={PlainLinear} onClick={() => enviar()} disabled={enviando} aria-label='Enviar' />
      </div>
    </div>
  );
}
