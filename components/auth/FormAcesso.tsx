'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LIMITE_CONTAS, useContas } from '@/lib/contas';
import { entrarComPasskey, erroCancelado, suportaPasskey } from '@/lib/passkeys';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { Spinner } from '@/components/ui/spinner';

type Acao = 'entrar' | 'criar' | 'link' | 'passkey';

export function FormAcesso({ modo = 'entrar', aoEntrar, bloqueado = false, onOcupado, resetKey = 0 }: {
  modo?: 'entrar' | 'adicionar';
  aoEntrar?: () => void;
  bloqueado?: boolean;
  onOcupado?: (ocupado: boolean) => void;
  resetKey?: number;
}) {
  const router = useRouter();
  const { contas, ativa } = useContas();
  const nomeRef = useRef<HTMLInputElement>(null);
  const sobrenomeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState('');
  const [info, setInfo] = useState('');
  const [acao, setAcao] = useState<Acao | null>(null);
  const [passkey, setPasskey] = useState(false);
  const [criando, setCriando] = useState(false);

  const ocupado = !!acao || bloqueado;
  const concluir = () => (aoEntrar ? aoEntrar() : router.replace('/'));

  function trocarModo(novo: boolean) {
    setCriando(novo);
    setAviso('');
    setInfo('');
  }

  useEffect(() => {
    setPasskey(suportaPasskey());
  }, []);

  useEffect(() => {
    onOcupado?.(!!acao);
  }, [acao, onOcupado]);

  useEffect(() => {
    setAviso('');
    setInfo('');
  }, [resetKey]);

  function limiteDeContas(email: string) {
    // Sem sessão ativa, entrar é sempre permitido (não existe "conta atual").
    if (modo !== 'adicionar' || ativa === null) return false;
    if (contas.length < LIMITE_CONTAS) return false;
    // Entrar de novo numa conta já salva atualiza a entrada, não cria outra.
    const alvo = email.trim().toLowerCase();
    return !contas.some((c) => c.email.toLowerCase() === alvo);
  }

  // Lê direto do campo (funciona também com preenchimento automático do navegador)
  function valores() {
    const email = (emailRef.current?.value ?? '').trim();
    const senha = senhaRef.current?.value ?? '';
    if (!email || !senha) { setAviso('Preencha o e-mail e a senha.'); return null; }
    return { email, senha };
  }

  function avisoLimite() {
    setAviso(`Limite de ${LIMITE_CONTAS} contas neste navegador. Saia de uma conta para adicionar outra.`);
  }

  async function entrar() {
    if (ocupado) return;
    setAviso(''); setInfo('');
    const emailDigitado = (emailRef.current?.value ?? '').trim();
    if (emailDigitado && limiteDeContas(emailDigitado)) { avisoLimite(); return; }
    const v = valores();
    if (!v) return;
    setAcao('entrar');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: v.email, password: v.senha });
      if (error) setAviso('Não foi possível entrar: ' + error.message);
      else concluir();
    } finally {
      setAcao(null);
    }
  }

  async function entrarComPasskeyAcao() {
    if (ocupado) return;
    setAviso(''); setInfo('');
    setAcao('passkey');
    try {
      await entrarComPasskey();
      concluir();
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
    if (ocupado) return;
    setAviso(''); setInfo('');
    const nome = (nomeRef.current?.value ?? '').trim();
    const sobrenome = (sobrenomeRef.current?.value ?? '').trim();
    if (nome.length < 2 || sobrenome.length < 2) {
      setAviso('Preencha nome e sobrenome.');
      return;
    }
    if (nome.length > 60 || sobrenome.length > 60) {
      setAviso('Nome e sobrenome devem ter no máximo 60 caracteres.');
      return;
    }
    const emailDigitado = (emailRef.current?.value ?? '').trim();
    if (emailDigitado && limiteDeContas(emailDigitado)) { avisoLimite(); return; }
    const v = valores();
    if (!v) return;
    if (v.senha.length < 8) { setAviso('Para criar a conta, use uma senha com pelo menos 8 caracteres.'); return; }
    setAcao('criar');
    try {
      const { data, error } = await supabase.auth.signUp({
        email: v.email,
        password: v.senha,
        options: { data: { nome, sobrenome } },
      });
      if (error) setAviso('Erro ao criar conta: ' + error.message);
      else if (!data.session) setInfo('Conta criada. Confirme o e-mail recebido e depois entre.');
      else concluir();
    } finally {
      setAcao(null);
    }
  }

  async function esqueciSenha() {
    if (ocupado) return;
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
    <>
      {criando ? (
        <div className='flex flex-col gap-4'>
          <Input ref={nomeRef} label='Nome' autoComplete='given-name' placeholder='Seu nome' />
          <Input ref={sobrenomeRef} label='Sobrenome' autoComplete='family-name' placeholder='Seu sobrenome' />
        </div>
      ) : null}
      <div className={criando ? 'mt-4 flex flex-col gap-4' : 'flex flex-col gap-4'}>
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
          autoComplete={criando ? 'new-password' : 'current-password'}
          placeholder='Sua senha'
        />
      </div>

      {aviso && (
        <div role='alert' className='mt-4 rounded-xl border border-border-error-default/40 bg-background-tertiary-error px-3 py-2 text-body-2-regular text-text-error-primary'>
          {aviso}
        </div>
      )}
      {info && (
        <div role='status' className='mt-4 rounded-xl border border-border-button-default bg-background-tertiary-default px-3 py-2 text-body-2-regular text-text-secondary'>
          {info}
        </div>
      )}

      {!criando ? (
        <>
          <Button onClick={entrar} disabled={ocupado} aria-busy={acao === 'entrar'} className='mt-6 w-full'>
            {acao === 'entrar' ? <><Spinner className='me-1.5' /> Entrando…</> : 'Entrar'}
          </Button>

          {passkey && (
            <Button
              variant='secondary'
              onClick={entrarComPasskeyAcao}
              disabled={ocupado}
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

          <Button variant='secondary' onClick={() => trocarModo(true)} disabled={ocupado} className='w-full'>
            Criar conta
          </Button>

          <div className='mt-5 text-center'>
            <LinkButton variant='secondary' size='small' onClick={esqueciSenha} disabled={ocupado} className='bg-transparent hover:bg-transparent'>
              {acao === 'link' ? 'Enviando…' : 'Esqueci minha senha'}
            </LinkButton>
          </div>
        </>
      ) : (
        <>
          <Button onClick={criarConta} disabled={ocupado} aria-busy={acao === 'criar'} className='mt-6 w-full'>
            {acao === 'criar' ? <><Spinner className='me-1.5' /> Criando…</> : 'Criar conta'}
          </Button>

          <div className='mt-5 text-center'>
            <LinkButton variant='secondary' size='small' onClick={() => trocarModo(false)} disabled={ocupado} className='bg-transparent hover:bg-transparent'>
              Já tenho conta
            </LinkButton>
          </div>
        </>
      )}
    </>
  );
}
