'use client';

import { useEffect } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { AccessScreen } from '@/components/auth/access-screen';
import { LoadingLabel } from '@/components/ui/spinner';

export function PendingAccess({ email, status, onVerify, onExit, signingOut }: {
  email: string;
  status: 'pendente' | 'rejeitado';
  onVerify: () => void;
  onExit: () => void;
  signingOut: boolean;
}) {
  useEffect(() => {
    const timer = window.setInterval(onVerify, 20_000);
    const onReturn = () => {
      if (document.visibilityState === 'visible') onVerify();
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [onVerify]);

  const rejected = status === 'rejeitado';

  return (
    <AccessScreen title={rejected ? 'Cadastro não aprovado' : 'Cadastro em análise'}>
      <Surface className='p-6 text-center'>
          <p className='text-body-2-regular text-text-secondary'>
            {rejected
              ? 'Seu cadastro não foi aprovado. Fale com o administrador se achar que foi um engano.'
              : 'Assim que um administrador aprovar seu cadastro, você poderá usar a carteira.'}
          </p>
          {email ? <p className='mt-3 text-caption-1-regular text-text-tertiary'>{email}</p> : null}

          <Button className='mt-5 w-full' onClick={onVerify}>Verificar de novo</Button>
          <Button variant='ghost' className='mt-2 w-full' onClick={onExit} disabled={signingOut}>
            <LoadingLabel loading={signingOut} text='Saindo…'>Sair</LoadingLabel>
          </Button>
      </Surface>
    </AccessScreen>
  );
}
