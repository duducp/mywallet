'use client';

import { useEffect, useState } from 'react';
import { DangerTriangleLinear } from 'solar-icon-set';
import { useToast } from '@/components/ui/toast';
import { refreshData } from '@/lib/refresh';

// Avisa quando o aparelho fica sem internet e quando a conexão volta.
export function Connection() {
  const { show } = useToast();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const onGoOnline = () => {
      setOnline(true);
      show('Conexão restabelecida.', 'sucesso');
      void refreshData();
    };
    const onGoOffline = () => {
      setOnline(false);
    };

    setOnline(navigator.onLine);
    window.addEventListener('online', onGoOnline);
    window.addEventListener('offline', onGoOffline);
    return () => {
      window.removeEventListener('online', onGoOnline);
      window.removeEventListener('offline', onGoOffline);
    };
  }, [show]);

  if (online) return null;

  return (
    <div
      role='status'
      aria-live='polite'
      className='pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)_+_var(--spacing)*2)] z-[90] flex justify-center px-4 lg:top-4'
    >
      <div className='flex max-w-md items-center gap-2 rounded-full border border-border-error-default bg-background-tertiary-error px-3.5 py-2 text-caption-1-semibold text-text-error-primary shadow-lg backdrop-blur'>
        <DangerTriangleLinear size={16} className='shrink-0' aria-hidden />
        <span>Sem internet — os dados podem estar desatualizados</span>
      </div>
    </div>
  );
}
