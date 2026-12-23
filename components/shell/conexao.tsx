'use client';

import { useEffect, useState } from 'react';
import { DangerTriangleLinear } from 'solar-icon-set';
import { useToast } from '@/components/ui/toast';
import { atualizarDados } from '@/lib/atualizar';

// Avisa quando o aparelho fica sem internet e quando a conexão volta.
export function Conexao() {
  const { mostrar } = useToast();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const aoFicarOnline = () => {
      setOnline(true);
      mostrar('Conexão restabelecida.', 'sucesso');
      void atualizarDados();
    };
    const aoFicarOffline = () => {
      setOnline(false);
    };

    setOnline(navigator.onLine);
    window.addEventListener('online', aoFicarOnline);
    window.addEventListener('offline', aoFicarOffline);
    return () => {
      window.removeEventListener('online', aoFicarOnline);
      window.removeEventListener('offline', aoFicarOffline);
    };
  }, [mostrar]);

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
