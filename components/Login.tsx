'use client';

import { useRef, useState } from 'react';
import { Bitcoin } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';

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
    <div className='mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-sm flex-col justify-center gap-6'>
      <div className='flex items-center gap-3'>
        <div className='grid size-11 place-items-center rounded-xl bg-accent-600 text-white'>
          <Bitcoin size={22} />
        </div>
        <h1 className='text-title-2-semibold text-text-primary'>MyWallet</h1>
      </div>
      <p className='text-body-regular text-text-tertiary'>Entre ou crie sua conta</p>

      <div className='rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-card'>
        <div className='flex flex-col gap-4'>
          <Input
            ref={emailRef}
            label='E-mail'
            type='email'
            autoComplete='email'
            placeholder='voce@exemplo.com'
          />
          <Input
            ref={senhaRef}
            label='Senha'
            type='password'
            autoComplete='current-password'
            placeholder='Sua senha'
          />
        </div>

        {aviso && <p className='mt-4 text-body-2-regular text-text-error-primary'>{aviso}</p>}
        {info && <p className='mt-4 text-body-2-regular text-text-secondary'>{info}</p>}

        <div className='mt-6 flex gap-2'>
          <Button onClick={entrar} className='flex-1'>Entrar</Button>
          <Button variant='secondary' onClick={criarConta} className='flex-1'>Criar conta</Button>
        </div>
        <Button variant='ghost' size='small' onClick={esqueciSenha} className='mt-3'>
          Esqueci minha senha
        </Button>
      </div>
    </div>
  );
}
