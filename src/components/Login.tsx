'use client';

import { useRef, useState } from 'react';
import { Bitcoin } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const emailRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState('');
  const [info, setInfo] = useState('');

  // Lê direto do campo (funciona também com preenchimento automático do navegador)
  function valores() {
    const email = (emailRef.current?.value ?? '').trim();
    const senha = senhaRef.current?.value ?? '';
    if (!email || !senha) { setAviso('Preencha o e-mail e a senha.'); return null; }
    return { email, senha };
  }

  async function entrar() {
    setAviso(''); setInfo('');
    const v = valores();
    if (!v) return;
    const { error } = await supabase.auth.signInWithPassword({ email: v.email, password: v.senha });
    if (error) setAviso('Não foi possível entrar: ' + error.message);
  }

  async function criarConta() {
    setAviso(''); setInfo('');
    const v = valores();
    if (!v) return;
    if (v.senha.length < 8) { setAviso('Para criar a conta, use uma senha com pelo menos 8 caracteres.'); return; }
    const { data, error } = await supabase.auth.signUp({ email: v.email, password: v.senha });
    if (error) setAviso('Erro ao criar conta: ' + error.message);
    else if (!data.session) setInfo('Conta criada. Confirme o e-mail recebido e depois clique em Entrar.');
  }

  async function esqueciSenha() {
    setAviso(''); setInfo('');
    const email = (emailRef.current?.value ?? '').trim();
    if (!email) { setAviso('Digite seu e-mail acima para receber o link.'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    if (error) setAviso('Não foi possível enviar: ' + error.message);
    else setInfo('Se esse e-mail tiver conta, enviamos um link para redefinir a senha. Confira também o spam.');
  }

  return (
    <div className='login'>
      <div className='marca'><div className='logo'><Bitcoin size={22} /></div><h1>MyWallet</h1></div>
      <div className='sub'>Entre ou crie sua conta</div>
      <div className='card'>
        <div className='campo'>
          <label>E-mail</label>
          <input ref={emailRef} type='email' autoComplete='email' autoCapitalize='none' />
        </div>
        <div className='campo'>
          <label>Senha</label>
          <input ref={senhaRef} type='password' autoComplete='current-password' />
        </div>
        <div className='aviso'>{aviso}</div>
        {info && <div className='info'>{info}</div>}
        <div className='linha-botoes'>
          <button onClick={entrar}>Entrar</button>
          <button className='sec' onClick={criarConta}>Criar conta</button>
        </div>
        <div className='esqueci'>
          <button className='link' onClick={esqueciSenha}>Esqueci minha senha</button>
        </div>
      </div>
    </div>
  );
}
