'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftLinear } from 'solar-icon-set';
import { LogoMyWallet } from '@/components/ui/logo';
import { supabase } from '@/lib/supabase';
import { LIMITE_CONTAS, useContas, type ContaSalva } from '@/lib/contas';
import { entrarComPasskey, erroCancelado, suportaPasskey } from '@/lib/passkeys';
import { Button } from '@/components/base/buttons/button';
import { LinkButton } from '@/components/base/buttons/link-button';
import { Input } from '@/components/base/input/input';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { TemaControl } from '@/components/ui/tema-control';
import { IconeBotao } from '@/components/ui/icone-botao';
import { cx } from '@/utils/cx';

export default function Login({ modo = 'entrar' }: { modo?: 'entrar' | 'adicionar' }) {
  const router = useRouter();
  const { contas, ativa, trocar } = useContas();
  const emailRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState('');
  const [info, setInfo] = useState('');
  const [acao, setAcao] = useState<'entrar' | 'criar' | 'link' | 'passkey' | null>(null);
  const [trocandoUid, setTrocandoUid] = useState<string | null>(null);
  const [passkey, setPasskey] = useState(false);

  const ocupado = !!acao || trocandoUid !== null;

  useEffect(() => {
    setPasskey(suportaPasskey());
  }, []);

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

  async function escolher(conta: ContaSalva) {
    if (ocupado) return;
    if (conta.uid === ativa) return;
    setAviso(''); setInfo('');
    setTrocandoUid(conta.uid);
    try {
      const ok = await trocar(conta.uid);
      if (ok) router.replace('/');
    } finally {
      setTrocandoUid(null);
    }
  }

  async function entrar() {
    if (ocupado) return;
    setAviso(''); setInfo('');
    const emailDigitado = (emailRef.current?.value ?? '').trim();
    if (emailDigitado && limiteDeContas(emailDigitado)) {
      setAviso(`Limite de ${LIMITE_CONTAS} contas neste navegador. Remova uma em Minha conta.`);
      return;
    }
    const v = valores();
    if (!v) return;
    setAcao('entrar');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: v.email, password: v.senha });
      if (error) setAviso('Não foi possível entrar: ' + error.message);
      else router.replace('/');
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
      router.replace('/');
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
    const emailDigitado = (emailRef.current?.value ?? '').trim();
    if (emailDigitado && limiteDeContas(emailDigitado)) {
      setAviso(`Limite de ${LIMITE_CONTAS} contas neste navegador. Remova uma em Minha conta.`);
      return;
    }
    const v = valores();
    if (!v) return;
    if (v.senha.length < 8) { setAviso('Para criar a conta, use uma senha com pelo menos 8 caracteres.'); return; }
    setAcao('criar');
    try {
      const { data, error } = await supabase.auth.signUp({ email: v.email, password: v.senha });
      if (error) setAviso('Erro ao criar conta: ' + error.message);
      else if (!data.session) setInfo('Conta criada. Confirme o e-mail recebido e depois clique em Entrar.');
      else router.replace('/');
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
      {modo === 'adicionar' ? (
        <div className='fixed left-2 top-[calc(0.5rem+env(safe-area-inset-top))] z-10'>
          <IconeBotao
            icone={ArrowLeftLinear}
            rotulo='Voltar'
            disabled={ocupado}
            onClick={() => {
              if (window.history.length > 1) router.back();
              else router.replace('/');
            }}
          />
        </div>
      ) : null}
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
            <h2 className='text-title-3-semibold text-text-primary'>
              {modo === 'adicionar' ? 'Adicionar conta' : 'Entrar na conta'}
            </h2>
            <p className='mt-1 text-body-2-regular text-text-secondary'>
              {modo === 'adicionar'
                ? (ativa
                  ? 'Entre com outra conta. A conta atual continua salva neste navegador.'
                  : 'Entre com sua conta para continuar.')
                : passkey
                  ? 'Use seu e-mail e senha ou uma passkey para continuar.'
                  : 'Use seu e-mail e senha para continuar.'}
            </p>

            {contas.length > 0 ? (
              <>
                <div className='mt-5 flex flex-col gap-2'>
                  <p className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>
                    {modo === 'adicionar' ? 'Contas neste navegador' : 'Continuar como'}
                  </p>
                  {contas.map((conta) => {
                    const atual = conta.uid === ativa;
                    const carregando = trocandoUid === conta.uid;
                    return (
                      <button
                        key={conta.uid}
                        type='button'
                        onClick={() => escolher(conta)}
                        disabled={atual || ocupado}
                        aria-busy={carregando}
                        title={conta.email}
                        className={cx(
                          'flex items-center gap-3 rounded-xl border border-border-button-default px-3 py-2.5 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                          atual
                            ? 'bg-background-tertiary-default'
                            : 'hover:bg-background-tertiary-hover disabled:opacity-60',
                        )}
                      >
                        <span className='grid size-9 shrink-0 place-items-center rounded-full bg-accent-50 text-caption-1-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
                          {(conta.email[0] ?? '?').toUpperCase()}
                        </span>
                        <span className='min-w-0 flex-1'>
                          <span className='block truncate text-body-2-medium text-text-primary'>{conta.email}</span>
                          {atual ? (
                            <span className='block text-caption-1-regular text-text-tertiary'>Conta atual</span>
                          ) : null}
                        </span>
                        {carregando ? <Spinner className='size-4' /> : null}
                      </button>
                    );
                  })}
                </div>
                <div className='my-5 h-px bg-separator-border' />
              </>
            ) : null}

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

            <Button onClick={entrar} disabled={ocupado} className='mt-6 w-full'>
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

            <Button variant='secondary' onClick={criarConta} disabled={ocupado} className='w-full'>
              {acao === 'criar' ? <><Spinner className='me-1.5' /> Criando…</> : 'Criar conta'}
            </Button>

            <div className='mt-5 text-center'>
              <LinkButton variant='secondary' size='small' onClick={esqueciSenha} disabled={ocupado} className='bg-transparent hover:bg-transparent'>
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
    </>
  );
}
