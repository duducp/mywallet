import type { ReactNode } from 'react';
import { LogoMyWallet } from '@/components/ui/logo';

/**
 * Moldura das telas deslogadas (login, contas, redefinir senha, 2FA e cadastro
 * pendente): centraliza o conteúdo, aplica as safe areas e mostra a marca.
 */
export function AccessScreen({ title, description, children }: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className='flex min-h-dvh w-full items-center justify-center px-4 pb-[calc(var(--spacing)*10_+_env(safe-area-inset-bottom))] pt-[calc(var(--spacing)*10_+_env(safe-area-inset-top))]'>
      <div className='w-full max-w-[400px]'>
        <div className='mb-8 flex flex-col items-center text-center'>
          <div className='mb-4 grid size-12 place-items-center rounded-2xl bg-accent-600 text-text-white shadow-sm'>
            <LogoMyWallet size={24} />
          </div>
          <h1 className='text-title-2-semibold text-text-primary'>{title}</h1>
          {description ? <p className='mt-1 text-body-regular text-text-secondary'>{description}</p> : null}
        </div>
        {children}
      </div>
    </div>
  );
}
