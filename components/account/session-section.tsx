'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Logout3Linear } from 'solar-icon-set';
import { signOutAccount, useAccounts } from '@/lib/accounts';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { LoadingLabel } from '@/components/ui/spinner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export function SessionSection() {
  const router = useRouter();
  const { accounts, active } = useAccounts();
  const [signingOut, setSaindo] = useState(false);
  const [signingOutAll, setSaindoTudo] = useState(false);
  const [signOutAllOpen, setSairTudoAberto] = useState(false);

  async function exit() {
    if (signingOut) return;
    setSaindo(true);
    const destination = await signOutAccount(accounts, active);
    router.replace(destination);
  }

  async function signOutEverywhere() {
    if (signingOutAll) return;
    setSaindoTudo(true);
    const destination = await signOutAccount(accounts, active, { everything: true });
    router.replace(destination);
  }

  return (
    <>
      <Surface className='p-6'>
        <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='text-body-medium text-text-primary'>Este aparelho</p>
            <p className='mt-0.5 text-body-2-regular text-text-tertiary'>Encerrar a conta neste navegador.</p>
          </div>
          <Button variant='secondary' leadingIcon={Logout3Linear} onClick={exit} disabled={signingOut}>
            <LoadingLabel loading={signingOut} text='Saindo…'>Sair</LoadingLabel>
          </Button>
        </div>

        <div className='mt-4 flex flex-col gap-4 border-t border-separator-border pt-4 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='text-body-medium text-text-primary'>Todos os aparelhos</p>
            <p className='mt-0.5 text-body-2-regular text-text-tertiary'>Encerra a sessão em todos os lugares, inclusive aqui.</p>
          </div>
          <Button variant='secondary' leadingIcon={Logout3Linear} onClick={() => setSairTudoAberto(true)} disabled={signingOutAll}>
            Sair de todos
          </Button>
        </div>
      </Surface>

      <ConfirmDialog
        isOpen={signOutAllOpen}
        title='Sair de todos os aparelhos?'
        description='Você vai precisar entrar de novo em todos os aparelhos, inclusive neste.'
        actionLabel='Sair de todos'
        loadingLabel='Saindo…'
        loading={signingOutAll}
        onConfirm={signOutEverywhere}
        onClose={() => setSairTudoAberto(false)}
      />
    </>
  );
}
