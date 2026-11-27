'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogoMyWallet } from '@/components/ui/logo';
import { useContas, type ContaSalva } from '@/lib/contas';
import { FormAcesso } from '@/components/FormAcesso';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';
import { TemaControl } from '@/components/ui/tema-control';
import { cx } from '@/utils/cx';

export default function Login() {
  const router = useRouter();
  const { contas, ativa, trocar } = useContas();
  const [trocandoUid, setTrocandoUid] = useState<string | null>(null);
  const [formOcupado, setFormOcupado] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const ocupado = trocandoUid !== null || formOcupado;

  async function escolher(conta: ContaSalva) {
    if (ocupado) return;
    if (conta.uid === ativa) return;
    setResetKey((n) => n + 1);
    setTrocandoUid(conta.uid);
    try {
      const ok = await trocar(conta.uid);
      if (ok) router.replace('/');
    } finally {
      setTrocandoUid(null);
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
          <p className='mt-1 text-body-2-regular text-text-secondary'>Use seu e-mail e senha para continuar.</p>

          {contas.length > 0 ? (
            <>
              <div className='mt-5 flex flex-col gap-2'>
                <p className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>
                  Continuar como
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

          <div className='mt-6'>
            <FormAcesso bloqueado={trocandoUid !== null} onOcupado={setFormOcupado} resetKey={resetKey} />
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
