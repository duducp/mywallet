'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ACCOUNT_LIMIT, useAccounts } from '@/lib/accounts';
import { signInWithPasskey, cancelledError, supportsPasskey } from '@/lib/passkeys';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { LoadingLabel } from '@/components/ui/spinner';
import { ErrorAlert } from '@/components/ui/error-alert';

type Action = 'entrar' | 'criar' | 'link' | 'passkey';

export function AccessForm({ mode = 'entrar', onSignedIn, blocked = false, onBusy, resetKey = 0 }: {
  mode?: 'entrar' | 'adicionar';
  onSignedIn?: () => void;
  blocked?: boolean;
  onBusy?: (busy: boolean) => void;
  resetKey?: number;
}) {
  const router = useRouter();
  const { accounts, active } = useAccounts();
  const nameRef = useRef<HTMLInputElement>(null);
  const surnameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [notice, setAviso] = useState('');
  const [info, setInfo] = useState('');
  const [action, setAcao] = useState<Action | null>(null);
  const [passkey, setPasskey] = useState(false);
  const [creating, setCriando] = useState(false);

  const busy = !!action || blocked;
  const finish = () => (onSignedIn ? onSignedIn() : router.replace('/'));

  function switchMode(next: boolean) {
    setCriando(next);
    setAviso('');
    setInfo('');
  }

  useEffect(() => {
    setPasskey(supportsPasskey());
  }, []);

  useEffect(() => {
    onBusy?.(!!action);
  }, [action, onBusy]);

  useEffect(() => {
    setAviso('');
    setInfo('');
  }, [resetKey]);

  function accountLimit(email: string) {
    // Sem sessão ativa, entrar é sempre permitido (não existe "conta atual").
    if (mode !== 'adicionar' || active === null) return false;
    if (accounts.length < ACCOUNT_LIMIT) return false;
    // Entrar de novo numa conta já salva atualiza a entrada, não cria outra.
    const target = email.trim().toLowerCase();
    return !accounts.some((c) => c.email.toLowerCase() === target);
  }

  // Lê direto do campo (funciona também com preenchimento automático do navegador)
  function values() {
    const email = (emailRef.current?.value ?? '').trim();
    const password = passwordRef.current?.value ?? '';
    if (!email || !password) { setAviso('Preencha o e-mail e a senha.'); return null; }
    return { email, senha: password };
  }

  function limitNotice() {
    setAviso(`Limite de ${ACCOUNT_LIMIT} contas neste navegador. Saia de uma conta para adicionar outra.`);
  }

  async function signIn() {
    if (busy) return;
    setAviso(''); setInfo('');
    const typedEmail = (emailRef.current?.value ?? '').trim();
    if (typedEmail && accountLimit(typedEmail)) { limitNotice(); return; }
    const v = values();
    if (!v) return;
    setAcao('entrar');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: v.email, password: v.senha });
      if (error) setAviso('Não foi possível entrar: ' + error.message);
      else finish();
    } finally {
      setAcao(null);
    }
  }

  async function passkeySignInAction() {
    if (busy) return;
    setAviso(''); setInfo('');
    setAcao('passkey');
    try {
      await signInWithPasskey();
      finish();
    } catch (error) {
      if (cancelledError(error)) {
        setInfo('Entrada com passkey cancelada.');
      } else {
        setAviso(error instanceof Error ? error.message : 'Não foi possível entrar com passkey.');
      }
    } finally {
      setAcao(null);
    }
  }

  async function createAccount() {
    if (busy) return;
    setAviso(''); setInfo('');
    const name = (nameRef.current?.value ?? '').trim();
    const surname = (surnameRef.current?.value ?? '').trim();
    if (name.length < 2 || surname.length < 2) {
      setAviso('Preencha nome e sobrenome.');
      return;
    }
    if (name.length > 60 || surname.length > 60) {
      setAviso('Nome e sobrenome devem ter no máximo 60 caracteres.');
      return;
    }
    const typedEmail = (emailRef.current?.value ?? '').trim();
    if (typedEmail && accountLimit(typedEmail)) { limitNotice(); return; }
    const v = values();
    if (!v) return;
    if (v.senha.length < 8) { setAviso('Para criar a conta, use uma senha com pelo menos 8 caracteres.'); return; }
    setAcao('criar');
    try {
      const { data, error } = await supabase.auth.signUp({
        email: v.email,
        password: v.senha,
        options: { data: { nome: name, sobrenome: surname } },
      });
      if (error) setAviso('Erro ao criar conta: ' + error.message);
      else if (!data.session) setInfo('Conta criada. Confirme o e-mail recebido e depois entre.');
      else finish();
    } finally {
      setAcao(null);
    }
  }

  async function forgotPassword() {
    if (busy) return;
    setAviso(''); setInfo('');
    const email = (emailRef.current?.value ?? '').trim();
    if (!email) { setAviso('Digite seu e-mail acima para receber o link.'); return; }
    setAcao('link');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) setAviso('Não foi possível enviar: ' + error.message);
      else setInfo('Se esse e-mail tiver conta, enviamos um link para redefinir a senha. Confira também o spam.');
    } finally {
      setAcao(null);
    }
  }

  return (
    <>
      {creating ? (
        <div className='flex flex-col gap-4'>
          <Input ref={nameRef} label='Nome' autoComplete='given-name' placeholder='Seu nome' />
          <Input ref={surnameRef} label='Sobrenome' autoComplete='family-name' placeholder='Seu sobrenome' />
        </div>
      ) : null}
      <div className={creating ? 'mt-4 flex flex-col gap-4' : 'flex flex-col gap-4'}>
        <Input
          ref={emailRef}
          label='E-mail'
          type='email'
          autoComplete='email'
          placeholder='voce@exemplo.com'
        />
        <Input
          ref={passwordRef}
          label='Senha'
          type='password'
          autoComplete={creating ? 'new-password' : 'current-password'}
          placeholder='Sua senha'
        />
      </div>

      {notice && (
        <ErrorAlert className='mt-4'>
          {notice}
        </ErrorAlert>
      )}
      {info && (
        <div role='status' className='mt-4 rounded-xl border border-border-button-default bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
          {info}
        </div>
      )}

      {!creating ? (
        <>
          <Button onClick={signIn} disabled={busy} aria-busy={action === 'entrar'} className='mt-6 w-full'>
            <LoadingLabel loading={action === 'entrar'} text='Entrando…'>Entrar</LoadingLabel>
          </Button>

          {passkey && (
            <Button
              variant='secondary'
              onClick={passkeySignInAction}
              disabled={busy}
              aria-busy={action === 'passkey'}
              className='mt-3 w-full'
            >
              <LoadingLabel loading={action === 'passkey'} text='Verificando…'>Entrar com passkey</LoadingLabel>
            </Button>
          )}

          <div className='my-5 flex items-center gap-3'>
            <span className='h-px flex-1 bg-separator-border' />
            <span className='text-body-2-medium text-text-tertiary'>ou</span>
            <span className='h-px flex-1 bg-separator-border' />
          </div>

          <Button variant='secondary' onClick={() => switchMode(true)} disabled={busy} className='w-full'>
            Criar conta
          </Button>

          <div className='mt-5 text-center'>
            <LinkButton variant='secondary' size='small' onClick={forgotPassword} disabled={busy} className='bg-transparent hover:bg-transparent'>
              {action === 'link' ? 'Enviando…' : 'Esqueci minha senha'}
            </LinkButton>
          </div>
        </>
      ) : (
        <>
          <Button onClick={createAccount} disabled={busy} aria-busy={action === 'criar'} className='mt-6 w-full'>
            <LoadingLabel loading={action === 'criar'} text='Criando…'>Criar conta</LoadingLabel>
          </Button>

          <div className='mt-5 text-center'>
            <LinkButton variant='secondary' size='small' onClick={() => switchMode(false)} disabled={busy} className='bg-transparent hover:bg-transparent'>
              Já tenho conta
            </LinkButton>
          </div>
        </>
      )}
    </>
  );
}
