'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '@/components/ui/toast';

// Registra o service worker apenas em produção, para não interferir no dev.
export function PwaRegister() {
  const { show } = useToast();
  const warned = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    const PENDING = 'mywallet:sw-atualizacao';
    const RESUME_MS = 60_000;

    const readRequest = () => {
      try { return Number(window.sessionStorage.getItem(PENDING) ?? 0); } catch { return 0; }
    };
    const markRequest = () => {
      try { window.sessionStorage.setItem(PENDING, String(Date.now())); } catch { /* modo privado */ }
    };
    const clearRequest = () => {
      try { window.sessionStorage.removeItem(PENDING); } catch { /* modo privado */ }
    };

    let record: ServiceWorkerRegistration | null = null;
    let requestedUpdate = false;

    const onControllerChange = () => {
      // Só recarrega quando foi um pedido nosso; a 1ª instalação também troca
      // de controlador e não deve recarregar a página.
      if (!requestedUpdate) return;
      clearRequest();
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    // Pede a ativação e retoma uma vez se o worker continuar esperando. Nunca
    // recarrega no braço: recarregar sem ativar deixava o toast voltar em loop.
    const activate = (target: ServiceWorker | null) => {
      if (!target) return;
      requestedUpdate = true;
      markRequest();
      target.postMessage({ tipo: 'ativar' });

      window.setTimeout(async () => {
        if (!requestedUpdate) return;
        const current = await navigator.serviceWorker.getRegistration();
        if (current?.waiting) current.waiting.postMessage({ tipo: 'ativar' });
      }, 2000);
    };

    const handlePending = (registration: ServiceWorkerRegistration) => {
      const target = registration.waiting;
      if (!target || !navigator.serviceWorker.controller) return;

      // Um pedido recente que não concluiu: retoma a ativação sem repetir o toast.
      const requestedAt = readRequest();
      if (requestedAt && Date.now() - requestedAt < RESUME_MS) {
        activate(target);
        return;
      }

      if (warned.current) return;
      warned.current = true;
      show('Nova versão disponível.', 'info', {
        duration: null,
        action: {
          label: 'Atualizar',
          onClick: () => activate(registration.waiting ?? target),
        },
      });
    };

    const register = async () => {
      try {
        record = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });

        record.addEventListener('updatefound', () => {
          const next = record?.installing;
          if (!next || !record) return;
          const onChanged = () => {
            if (next.state !== 'installed') return;
            next.removeEventListener('statechange', onChanged);
            if (record) handlePending(record);
          };
          next.addEventListener('statechange', onChanged);
        });

        handlePending(record);
      } catch {
        // Sem PWA: o app continua funcionando normalmente no navegador.
      }
    };

    const verify = () => {
      record?.update().catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') verify();
    };

    if (document.readyState === 'complete') void register();
    else window.addEventListener('load', register, { once: true });

    window.addEventListener('focus', verify);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('focus', verify);
      document.removeEventListener('visibilitychange', onVisibility);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [show]);

  return null;
}
