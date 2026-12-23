'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AddCircleLinear, UserCircleLinear } from 'solar-icon-set';
import { useAccounts } from '@/lib/accounts';
import { Button } from '@/components/base/buttons/button';
import { Dialog } from '@/components/ui/dialog';
import { AccountRow } from '@/components/auth/account-list';
import { AddAccountForm } from '@/components/auth/add-account-form';

/** Diálogo “Contas”: troca instantânea, Minha conta e adicionar conta inline. */
export function AccountsDialog({ isOpen, onClose, uid, switchingAccount, onSwitchTo }: {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  switchingAccount: string | null;
  onSwitchTo: (uid: string) => void;
}) {
  const router = useRouter();
  const { accounts } = useAccounts();
  const [adding, setAdicionando] = useState(false);
  const [formBusy, setFormOcupado] = useState(false);
  const [resetForm, setResetForm] = useState(0);

  // Fechar o diálogo descarta o formulário de adicionar conta.
  useEffect(() => {
    if (!isOpen) {
      setAdicionando(false);
      setFormOcupado(false);
      setResetForm((n) => n + 1);
    }
  }, [isOpen]);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={adding ? 'Adicionar conta' : 'Contas'}
      allowClose={!formBusy}
    >
      {adding ? (
        <AddAccountForm
          resetKey={resetForm}
          blocked={!!switchingAccount}
          busy={formBusy}
          onBusy={setFormOcupado}
          onSignedIn={onClose}
          onCancel={() => setAdicionando(false)}
          cancelLabel='Voltar'
        />
      ) : (
        <>
          <p className='mt-1 text-body-2-regular text-text-secondary'>
            Troque de conta sem digitar a senha de novo.
          </p>
          {accounts.length === 0 ? (
            <p className='mt-4 text-body-2-regular text-text-tertiary'>
              Nenhuma conta salva neste navegador ainda.
            </p>
          ) : null}
          <ul className='mt-4 flex flex-col gap-2'>
            {accounts.map((account) => (
              <li key={account.uid}>
                <AccountRow
                  email={account.email}
                  current={account.uid === uid}
                  loading={switchingAccount === account.uid}
                  busy={!!switchingAccount}
                  onSelect={() => onSwitchTo(account.uid)}
                />
              </li>
            ))}
          </ul>
          <p className='mt-3 text-caption-1-regular text-text-tertiary'>
            Clique duas vezes no seu nome na barra lateral para alternar entre as contas.
          </p>
          <div className='mt-4 flex flex-col gap-2'>
            <Button
              variant='secondary'
              className='w-full'
              leadingIcon={UserCircleLinear}
              disabled={!!switchingAccount}
              onClick={() => { onClose(); router.push('/account'); }}
            >
              Minha conta
            </Button>
            <Button
              variant='secondary'
              className='w-full'
              leadingIcon={AddCircleLinear}
              disabled={!!switchingAccount}
              onClick={() => setAdicionando(true)}
            >
              Adicionar conta
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
