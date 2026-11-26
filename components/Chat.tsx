'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowLeft, Check, Copy, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { hoje } from '@/lib/util';
import ChatBlocos from '@/components/ChatBlocos';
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
};

export default function Chat({ aberto = true, onFechar = () => {}, onMudou = () => {}, pagina = false }: ChatProps) {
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

  return (
    <div className={`chat${pagina ? ' pagina' : ''}${!pagina && !aberto ? ' oculto' : ''}`}>
      <div className='chat-topo'>
        <div className='titulo'>
          <div className='selo'><Sparkles size={16} /></div>
          <div><strong>Assistente</strong><div className='sub'>Seus lançamentos e dúvidas sobre cripto</div></div>
        </div>
        <button className='sec fechar' onClick={onFechar} aria-label={pagina ? 'Voltar' : 'Fechar'}>
          {pagina ? <ArrowLeft size={16} /> : <X size={16} />}
        </button>
      </div>

      <div
        className='chat-msgs'
        ref={msgsRef}
        onScroll={() => {
          const el = msgsRef.current;
          if (el) setNoFim(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
        }}
      >
        {msgs.length === 0 && (
          <>
            <div className='bolha ia'>Oi! Me conta o que você comprou ou vendeu, ou envie a foto de um comprovante, e eu faço o lançamento. Se faltar alguma informação, eu pergunto.</div>
            <div className='sugestoes'>
              {SUGESTOES.map((s) => <button key={s} className='sec' onClick={() => enviar(s)}>{s}</button>)}
            </div>
          </>
        )}
        {msgs.map((m, i) => (
          <Fragment key={i}>
            <div className={`bolha ${m.role === 'user' ? 'eu' : 'ia'} ${m.erro ? 'erro' : ''}`}>
              {m.imagem && <img src={m.imagem} alt='Comprovante enviado' />}
              {m.content}
            </div>
            <div className={`msg-meta${m.role === 'user' ? ' direita' : ''}`}>
              {m.hora ? <time>{horaCurta(m.hora)}</time> : null}
              {m.role === 'assistant' && !m.erro ? (
                <button className='copiar' onClick={() => copiar(m.content, i)} aria-label='Copiar resposta'>
                  {copiado === i ? <Check size={13} /> : <Copy size={13} />}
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
        {enviando && <div className='bolha ia'><span className='digitando'><i /><i /><i /></span></div>}
        <div ref={fim} />
      </div>

      {imagem && (
        <div className='anexo'>
          <img src={imagem} alt='Comprovante anexado' />
          <span>Comprovante anexado</span>
          <button className='sec' onClick={() => setImagem(null)} aria-label='Remover imagem'><X size={14} /></button>
        </div>
      )}

      {!noFim && (
        <button
          className='ir-fim'
          onClick={() => fim.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label='Ir para o fim'
        >
          <ArrowDown size={16} />
        </button>
      )}

      <div className='chat-entrada'>
        <input ref={arquivoRef} type='file' accept='image/*' hidden onChange={escolherImagem} />
        <button className='sec' onClick={() => arquivoRef.current?.click()} disabled={enviando} aria-label='Anexar comprovante'><ImagePlus size={16} /></button>
        {temVoz && (
          <button className={`sec ${ouvindo ? 'gravando' : ''}`} onClick={ouvir} aria-label='Falar'><Mic size={16} /></button>
        )}
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onPaste={colar}
          onKeyDown={(e) => { if (e.key === 'Enter') enviar(); }}
          placeholder={imagem ? 'Mensagem (opcional)' : 'Ex.: comprei 0,5 ETH na Binance por 6 mil'}
          title='Você também pode colar uma imagem (Ctrl+V)'
          disabled={enviando}
        />
        <button onClick={() => enviar()} disabled={enviando} aria-label='Enviar'><Send size={16} /></button>
      </div>
    </div>
  );
}
