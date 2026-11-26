'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ImagePlus, Mic, Send, Sparkles, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { hoje } from '@/lib/util';
import ChatBlocos from '@/components/ChatBlocos';
import type { Bloco } from '@/lib/chat-blocos';

type Msg = { role: 'user' | 'assistant'; content: string; erro?: boolean; imagem?: string; ui?: Bloco[] };

const SUGESTOES = [
  'Comprei 0,01 BTC por R$ 3.000 na Binance hoje',
  'Vendi 0,005 BTC por R$ 1.800 na Binance ontem',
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
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState('');
  const [imagem, setImagem] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [temVoz, setTemVoz] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const reconhecimento = useRef<any>(null);

  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, enviando, aberto]);
  useEffect(() => {
    const w = window as any;
    setTemVoz(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  async function escolherImagem(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setImagem(await comprimir(f));
    } catch (err) {
      setMsgs((p) => [...p, { role: 'assistant', content: (err as Error).message, erro: true }]);
    }
  }

  async function enviar(t?: string) {
    const digitado = (t ?? texto).trim();
    const anexo = t ? null : imagem;
    if ((!digitado && !anexo) || enviando) return;
    const nova: Msg = { role: 'user', content: digitado || 'Segue o comprovante.', imagem: anexo ?? undefined };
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
      setMsgs((p) => [...p, { role: 'assistant', content: j.resposta, ui: j.ui }]);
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

      <div className='chat-msgs'>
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
            {m.ui?.length ? (
              <ChatBlocos
                blocos={m.ui}
                onAcao={enviar}
                onNavegar={(destino) => router.push(destino)}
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

      <div className='chat-entrada'>
        <input ref={arquivoRef} type='file' accept='image/*' hidden onChange={escolherImagem} />
        <button className='sec' onClick={() => arquivoRef.current?.click()} disabled={enviando} aria-label='Anexar comprovante'><ImagePlus size={16} /></button>
        {temVoz && (
          <button className={`sec ${ouvindo ? 'gravando' : ''}`} onClick={ouvir} aria-label='Falar'><Mic size={16} /></button>
        )}
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') enviar(); }}
          placeholder={imagem ? 'Mensagem (opcional)' : 'Ex.: comprei 0,5 ETH na Binance por 6 mil'}
          disabled={enviando}
        />
        <button onClick={() => enviar()} disabled={enviando} aria-label='Enviar'><Send size={16} /></button>
      </div>
    </div>
  );
}
