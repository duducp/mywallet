'use client';

import { useEffect, useRef } from 'react';
import { readAssistantAutostart } from '@/lib/assistant-autostart';

/**
 * Preferência deste aparelho: ao abrir o app já mostra o assistente (drawer
 * no desktop, tela cheia no mobile). Vale em qualquer tela menos o próprio
 * assistente e formulários, uma vez por carregamento; navegar depois não
 * reabre. Voltar de um segundo plano longo (5 min) abre de novo, como se
 * tivesse acabado de acessar; o limite evita abrir em trocas rápidas de app.
 */
export function useChatAutostart(pathname: string, inForm: boolean, open: () => void) {
  const hasOpened = useRef(false);
  const openRef = useRef(open);
  openRef.current = open;

  const permitted = () => readAssistantAutostart() && pathname !== '/assistant' && !inForm;

  useEffect(() => {
    if (hasOpened.current) return;
    hasOpened.current = true;
    if (permitted()) openRef.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, inForm]);

  useEffect(() => {
    const LIMIT_MS = 5 * 60_000;
    let hiddenSince: number | null = null;

    const onChanged = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSince = Date.now();
        return;
      }
      if (document.visibilityState !== 'visible') return;
      const since = hiddenSince;
      hiddenSince = null;
      if (since === null || Date.now() - since < LIMIT_MS) return;
      if (permitted()) openRef.current();
    };

    document.addEventListener('visibilitychange', onChanged);
    return () => document.removeEventListener('visibilitychange', onChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, inForm]);
}
