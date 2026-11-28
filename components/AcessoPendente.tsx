'use client';

import { useEffect } from 'react';
import { LogoMyWallet } from '@/components/ui/logo';
import { Button } from '@/components/base/buttons/button';
import { Surface } from '@/components/ui/surface';
import { Spinner } from '@/components/ui/spinner';

export function AcessoPendente({ email, status, onVerificar, onSair, saindo }: {
  email: string;
  status: 'pendente' | 'rejeitado';
  onVerificar: () => void;
  onSair: () => void;
  saindo: boolean;
}) {
  useEffect(() => {
    const timer = window.setInterval(onVerificar, 20_000);
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') onVerificar();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', aoVoltar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', aoVoltar);
    };
  }, [onVerificar]);

  const rejeitado = status === 'rejeitado';

  return (
    <div className='flex min-h-dvh w-full items-center justify-center px-4'>
      <div className='w-full max-w-[400px]'>
        <div className='mb-6 flex flex-col items-center text-center'>
          <div className='mb-4 grid size-12 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={24} />
          </div>
          <h1 className='text-title-2-semibold text-text-primary'>
            {rejeitado ? 'Cadastro não aprovado' : 'Cadastro em análise'}
          </h1>
        </div>

        <Surface className='p-6 text-center'>
          <p className='text-body-2-regular text-text-secondary'>
            {rejeitado
              ? 'Seu cadastro não foi aprovado. Fale com o administrador se achar que foi um engano.'
              : 'Assim que um administrador aprovar seu cadastro, você poderá usar a carteira.'}
          </p>
          {email ? <p className='mt-3 text-caption-1-regular text-text-tertiary'>{email}</p> : null}

          <Button className='mt-5 w-full' onClick={onVerificar}>Verificar de novo</Button>
          <Button variant='ghost' className='mt-2 w-full' onClick={onSair} disabled={saindo}>
            {saindo ? <><Spinner className='me-1.5' /> Saindo…</> : 'Sair'}
          </Button>
        </Surface>
      </div>
    </div>
  );
}
