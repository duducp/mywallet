'use client';

import { useRef, useState } from 'react';
import { AddCircleLinear } from 'solar-icon-set';
import { ACCOUNT_LIMIT, useAccounts } from '@/lib/accounts';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { AccountRow } from '@/components/auth/account-list';
import { AddAccountForm } from '@/components/auth/add-account-form';

export function AccountsSection() {
  const { accounts, active, switchTo: switchSavedAccount } = useAccounts();
  const email = accounts.find((c) => c.uid === active)?.email ?? '';
  const switchingRef = useRef(false);
  const [switchingAccount, setTrocandoConta] = useState<string | null>(null);
  const [adding, setAdicionando] = useState(false);
  const [formBusy, setFormOcupado] = useState(false);
  const [resetForm, setResetForm] = useState(0);

  const otherItems = accounts.filter((c) => c.uid !== active);
  const limitReached = accounts.length >= ACCOUNT_LIMIT;

  async function switchToAccount(uid: string) {
    if (switchingRef.current || switchingAccount) return;
    switchingRef.current = true;
    setTrocandoConta(uid);
    try {
      await switchSavedAccount(uid);
    } finally {
      switchingRef.current = false;
      setTrocandoConta(null);
    }
  }

  function cancelAdd() {
    setAdicionando(false);
    setResetForm((n) => n + 1);
  }

  return (
    <Surface className='p-6'>
      <div className='flex items-center gap-3'>
        <span className='grid size-11 shrink-0 place-items-center rounded-full bg-accent-50 text-body-2-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
          {(email[0] ?? '?').toUpperCase()}
        </span>
        <div className='min-w-0 flex-1'>
          <p className='truncate text-body-medium text-text-primary' title={email}>
            {email || 'Conta conectada'}
          </p>
          <p className='text-caption-1-regular text-text-tertiary'>Ativa neste navegador</p>
        </div>
        <span className='shrink-0 rounded-full bg-accent-50 px-2 py-0.5 text-caption-1-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-300'>
          Atual
        </span>
      </div>

      <p className='mt-4 text-caption-1-regular text-text-tertiary'>
        {accounts.length} de {ACCOUNT_LIMIT} contas salvas neste navegador.
      </p>

      {otherItems.length > 0 ? (
        <div className='mt-5'>
          <p className='text-caption-1-semibold uppercase tracking-[0.12em] text-text-tertiary'>Trocar conta</p>
          <ul aria-label='Trocar conta' className='mt-2 flex flex-col gap-2'>
            {otherItems.map((account) => (
              <li key={account.uid}>
                <AccountRow
                  email={account.email}
                  loading={switchingAccount === account.uid}
                  busy={!!switchingAccount || formBusy}
                  description='Salva neste navegador'
                  action={
                    <Button
                      size='small'
                      variant='secondary'
                      onClick={() => switchToAccount(account.uid)}
                      disabled={!!switchingAccount || formBusy}
                      aria-busy={switchingAccount === account.uid}
                      aria-label={`Trocar para ${account.email}`}
                    >
                      Trocar
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className='mt-5 border-t border-separator-border pt-4'>
        {adding ? (
          <AddAccountForm
            withTitle
            resetKey={resetForm}
            blocked={!!switchingAccount}
            busy={formBusy}
            onBusy={setFormOcupado}
            onSignedIn={cancelAdd}
            onCancel={cancelAdd}
          />
        ) : (
          <>
            <Button
              variant='secondary'
              leadingIcon={AddCircleLinear}
              onClick={() => setAdicionando(true)}
              disabled={limitReached || !!switchingAccount}
              className='w-full'
            >
              Adicionar conta
            </Button>
            {limitReached ? (
              <p role='status' className='mt-2 text-center text-caption-1-regular text-text-tertiary'>
                Limite de {ACCOUNT_LIMIT} contas. Saia de uma para adicionar outra.
              </p>
            ) : null}
          </>
        )}
      </div>
    </Surface>
  );
}
