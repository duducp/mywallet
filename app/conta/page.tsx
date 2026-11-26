'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useSessao } from '@/lib/useSessao';

export default function Conta() {
  const router = useRouter();
  const pronto = useSessao();
  const atualRef = useRef<HTMLInputElement>(null);
  const novaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [aviso, setAviso] = useState('');
  const [ok, setOk] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!pronto) return;
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''));
  }, [pronto]);

  async function trocar() {
    setAviso(''); setOk('');
    const atual = atualRef.current?.value ?? '';
    const nova = novaRef.current?.value ?? '';
    const conf = confRef.current?.value ?? '';
    if (!atual || !nova || !conf) { setAviso('Preencha os três campos.'); return; }
    if (nova.length < 8) { setAviso('A nova senha precisa ter pelo menos 8 caracteres.'); return; }
    if (nova !== conf) { setAviso('A confirmação não confere com a nova senha.'); return; }
    if (nova === atual) { setAviso('A nova senha precisa ser diferente da atual.'); return; }
    if (!email) { setAviso('Não consegui identificar sua conta. Entre de novo.'); return; }

    setSalvando(true);
    // confere a senha atual antes de trocar
    const { error: eAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (eAtual) { setAviso('Senha atual incorreta.'); setSalvando(false); return; }

    const { error } = await supabase.auth.updateUser({ password: nova });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }

    // desconecta os outros aparelhos, mantendo este
    await supabase.auth.signOut({ scope: 'others' });
    [atualRef, novaRef, confRef].forEach((r) => { if (r.current) r.current.value = ''; });
    setOk('Senha alterada. Os outros aparelhos conectados foram desconectados.');
    setSalvando(false);
  }

  if (!pronto) return null;

  return (
    <div className='pagina'>
      <div className='pagina-topo'>
        <button className='sec voltar' onClick={() => router.push('/')} aria-label='Voltar'><ArrowLeft size={18} /></button>
        <div>
          <h1>Minha conta</h1>
          {email && <div className='sub'>{email}</div>}
        </div>
      </div>

      <div className='card'>
        <h3>Trocar senha</h3>
        <div className='campo'>
          <label>Senha atual</label>
          <input ref={atualRef} type='password' autoComplete='current-password' />
        </div>
        <div className='campo'>
          <label>Nova senha (mínimo 8 caracteres)</label>
          <input ref={novaRef} type='password' autoComplete='new-password' />
        </div>
        <div className='campo'>
          <label>Repita a nova senha</label>
          <input ref={confRef} type='password' autoComplete='new-password' />
        </div>
        <div className='aviso'>{aviso}</div>
        {ok && <div className='info'>{ok}</div>}
      </div>

      <div className='rodape-acoes'>
        <button onClick={trocar} disabled={salvando}>{salvando ? 'Salvando...' : 'Alterar senha'}</button>
      </div>
    </div>
  );
}
