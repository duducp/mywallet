'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAccounts, type SavedAccount } from '@/lib/accounts';
import { AccessForm } from '@/components/auth/AccessForm';
import { Surface } from '@/components/ui/surface';
import { AccessScreen } from '@/components/auth/access-screen';
import { Spinner } from '@/components/ui/spinner';
import { cx } from '@/utils/cx';

export default function Login() {
  const router = useRouter();
  const { accounts, active, switchTo } = useAccounts();
  const [switchingUid, setTrocandoUid] = useState<string | null>(null);
  const [formBusy, setFormOcupado] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const busy = switchingUid !== null || formBusy;

  async function choose(account: SavedAccount) {
    if (busy) return;
    if (account.uid === active) return;
    setResetKey((n) => n + 1);
    setTrocandoUid(account.uid);
    try {
      const ok = await switchTo(account.uid);
      if (ok) router.replace('/');
    } finally {
      setTrocandoUid(null);
    }
  }

  return (
    <AccessScreen title='MyWallet' description='Acompanhe sua carteira de criptomoedas'>
      <Surface className='p-6 sm:p-7'>
          <h2 className='text-title-3-semibold text-text-primary'>Entrar na conta</h2>
          <p className='mt-1 text-body-2-regular text-text-secondary'>Use seu e-mail e senha para continuar.</p>

          {accounts.length > 0 ? (
            <>
              <div className='mt-5 flex flex-col gap-2'>
                <p className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>
                  Continuar como
                </p>
                {accounts.map((account) => {
                  const current = account.uid === active;
                  const loading = switchingUid === account.uid;
                  return (
                    <button
                      key={account.uid}
                      type='button'
                      onClick={() => choose(account)}
                      disabled={current || busy}
                      aria-busy={loading}
                      title={account.email}
                      className={cx(
                        'flex items-center gap-3 rounded-xl border border-border-button-default px-3 py-2.5 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                        current
                          ? 'bg-background-tertiary-default'
                          : 'hover:bg-background-tertiary-hover disabled:opacity-60',
                      )}
                    >
                      <span className='grid size-9 shrink-0 place-items-center rounded-full bg-accent-50 text-caption-1-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
                        {(account.email[0] ?? '?').toUpperCase()}
                      </span>
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate text-body-2-medium text-text-primary'>{account.email}</span>
                        {current ? (
                          <span className='block text-caption-1-regular text-text-tertiary'>Conta atual</span>
                        ) : null}
                      </span>
                      {loading ? <Spinner className='size-4' /> : null}
                    </button>
                  );
                })}
              </div>
              <div className='my-5 h-px bg-separator-border' />
            </>
          ) : null}

          <div className='mt-6'>
            <AccessForm blocked={switchingUid !== null} onBusy={setFormOcupado} resetKey={resetKey} />
          </div>
      </Surface>
    </AccessScreen>
  );
}
