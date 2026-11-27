'use client';

import { useEffect } from 'react';
import { aplicarTema, CHAVE_TEMA, lerTema } from '@/lib/tema';

// Mantém o `<html>` sincronizado com a preferência salva e com o sistema.
export function TemaProvider() {
  useEffect(() => {
    const aplicar = () => aplicarTema(lerTema());
    aplicar();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', aplicar);

    const aoTrocarEmOutraAba = (e: StorageEvent) => {
      if (e.key === CHAVE_TEMA) aplicar();
    };
    window.addEventListener('storage', aoTrocarEmOutraAba);

    return () => {
      mq.removeEventListener('change', aplicar);
      window.removeEventListener('storage', aoTrocarEmOutraAba);
    };
  }, []);

  return null;
}
