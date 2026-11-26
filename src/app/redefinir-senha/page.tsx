'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bitcoin } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function RedefinirSenha() {
  const router = useRouter();
  const senhaRef = useRef<HTMLInputElement>(null);
  const confRef = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<'verificando' | 'ok' | 'invalido'>('verificando');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [feito, setFeito] = useState(false);

  // O link do e-mail traz um token que o Supabase transforma em sessão temporária.
  // Sem sessão, o link é inválido ou expirou.
  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (vivo) setEstado(data.session ? 'ok' : 'invalido');
    });
    return () => { vivo = false; };
  }, []);

  async function salvar() {
    setAviso('');
    const s1 = senhaRef.current?.value ?? '';
    const s2 = confRef.current?.value ?? '';
    if (s1.length < 8) { setAviso('A senha precisa ter pelo menos 8 caracteres.'); return; }
    if (s1 !== s2) { setAviso('As senhas não conferem.'); return; }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    if (error) { setAviso('Não foi possível alterar: ' + error.message); setSalvando(false); return; }
    setFeito(true);
    setTimeout(() => router.push('/'), 1500);
  }

  if (estado === 'verificando') return null;

  return (
    <div className='login'>
      <div className='marca'><div className='logo'><Bitcoin size={22} /></div><h1>MyWallet</h1></div>
      <div className='sub'>Redefinir senha</div>

      {estado === 'invalido' && (
        <div className='card'>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>Este link é inválido ou já expirou. Volte ao login e peça um novo em “Esqueci minha senha”.</p>
          <div className='linha-botoes'>
            <button onClick={() => router.push('/')}>Voltar ao login</button>
          </div>
        </div>
      )}

      {estado === 'ok' && (
        <div className='card'>
          <div className='campo'>
            <label>Nova senha (mínimo 8 caracteres)</label>
            <input ref={senhaRef} type='password' autoComplete='new-password' />
          </div>
          <div className='campo'>
            <label>Repita a nova senha</label>
            <input ref={confRef} type='password' autoComplete='new-password' />
          </div>
          <div className='aviso'>{aviso}</div>
          {feito && <div className='info'>Senha alterada! Entrando...</div>}
          <div className='linha-botoes'>
            <button onClick={salvar} disabled={salvando || feito}>{salvando ? 'Salvando...' : 'Salvar nova senha'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
