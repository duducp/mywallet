'use client';

import { useEffect, useRef, useState } from 'react';
import { LogoMyWallet } from '@/components/ui/logo';
import { supabase } from '@/lib/supabase';
import { entrarComPasskey, erroCancelado, suportaPasskey } from '@/lib/passkeys';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { TemaControl } from '@/components/ui/tema-control';

export default function Login() {
  const emailRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState('');
  const [info, setInfo] = useState('');
  const [acao, setAcao] = useState<'entrar' | 'criar' | 'link' | 'passkey' | null>(null);
  const [passkey, setPasskey] = useState(false);

  useEffect(() => {
    setPasskey(suportaPasskey());
  }, []);

  // Lê direto do campo (funciona também com preenchimento automático do navegador)
  function valores() {
    const email = (emailRef.current?.value ?? '').trim();
    const senha = senhaRef.current?.value ?? '';
    if (!email || !senha) { setAviso('Preencha o e-mail e a senha.'); return null; }
    return { email, senha };
  }

  async function entrar() {
    if (acao) return;
    setAviso(''); setInfo('');
    const v = valores();
    if (!v) return;
    setAcao('entrar');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: v.email, password: v.senha });
      if (error) setAviso('Não foi possível entrar: ' + error.message);
    } finally {
      setAcao(null);
    }
  }

  async function entrarComPasskeyAcao() {
    if (acao) return;
    setAviso(''); setInfo('');
    setAcao('passkey');
    try {
      await entrarComPasskey();
    } catch (erro) {
      if (erroCancelado(erro)) {
        setInfo('Entrada com passkey cancelada.');
      } else {
        setAviso(erro instanceof Error ? erro.message : 'Não foi possível entrar com passkey.');
      }
    } finally {
      setAcao(null);
    }
  }

  async function criarConta() {
    if (acao) return;
    setAviso(''); setInfo('');
    const v = valores();
    if (!v) return;
    if (v.senha.length < 8) { setAviso('Para criar a conta, use uma senha com pelo menos 8 caracteres.'); return; }
    setAcao('criar');
    try {
      const { data, error } = await supabase.auth.signUp({ email: v.email, password: v.senha });
      if (error) setAviso('Erro ao criar conta: ' + error.message);
      else if (!data.session) setInfo('Conta criada. Confirme o e-mail recebido e depois clique em Entrar.');
    } finally {
      setAcao(null);
    }
  }

  async function esqueciSenha() {
    if (acao) return;
    setAviso(''); setInfo('');
    const email = (emailRef.current?.value ?? '').trim();
    if (!email) { setAviso('Digite seu e-mail acima para receber o link.'); return; }
    setAcao('link');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (error) setAviso('Não foi possível enviar: ' + error.message);
      else setInfo('Se esse e-mail tiver conta, enviamos um link para redefinir a senha. Confira também o spam.');
    } finally {
      setAcao(null);
    }
  }

  return (
    <div className='flex min-h-dvh w-full items-center justify-center px-4 pb-[calc(2.5rem_+_env(safe-area-inset-bottom))] pt-[calc(2.5rem_+_env(safe-area-inset-top))]'>
      <div className='w-full max-w-[400px]'>
        <div className='mb-8 flex flex-col items-center text-center'>
          <div className='mb-4 grid size-12 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={24} />
          </div>
          <h1 className='text-title-2-semibold text-text-primary'>MyWallet</h1>
          <p className='mt-1 text-body-regular text-text-secondary'>Acompanhe sua carteira de criptomoedas</p>
        </div>

        <Surface className='p-6 sm:p-7'>
          <h2 className='text-title-3-semibold text-text-primary'>Entrar na conta</h2>
          <p className='mt-1 text-body-2-regular text-text-tertiary'>
            {passkey ? 'Use seu e-mail e senha ou uma passkey para continuar.' : 'Use seu e-mail e senha para continuar.'}
          </p>

          <div className='mt-6 flex flex-col gap-4'>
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

          {aviso && (
            <div role='alert' className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
              {aviso}
            </div>
          )}
          {info && (
            <div className='mt-4 rounded-xl border border-border-button-default bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
              {info}
            </div>
          )}

          <Button onClick={entrar} disabled={!!acao} className='mt-6 w-full'>
            {acao === 'entrar' ? <><Spinner className='me-1.5' /> Entrando…</> : 'Entrar'}
          </Button>

          {passkey && (
            <Button
              variant='secondary'
              onClick={entrarComPasskeyAcao}
              disabled={!!acao}
              aria-busy={acao === 'passkey'}
              className='mt-3 w-full'
            >
              {acao === 'passkey' ? <><Spinner className='me-1.5' /> Verificando…</> : 'Entrar com passkey'}
            </Button>
          )}

          <div className='my-5 flex items-center gap-3'>
            <span className='h-px flex-1 bg-separator-border' />
            <span className='text-body-2-medium text-text-tertiary'>ou</span>
            <span className='h-px flex-1 bg-separator-border' />
          </div>

          <Button variant='secondary' onClick={criarConta} disabled={!!acao} className='w-full'>
            {acao === 'criar' ? <><Spinner className='me-1.5' /> Criando…</> : 'Criar conta'}
          </Button>

          <div className='mt-5 text-center'>
            <LinkButton variant='secondary' size='small' onClick={esqueciSenha} disabled={!!acao} className='bg-transparent hover:bg-transparent'>
              {acao === 'link' ? 'Enviando…' : 'Esqueci minha senha'}
            </LinkButton>
          </div>
        </Surface>

        <p className='mt-6 text-center text-body-2-regular text-text-tertiary'>
          Seus dados ficam no seu projeto Supabase.
        </p>

        <div className='mt-6'>
          <TemaControl expandir />
        </div>
      </div>
    </div>
  );
}
