'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '@/components/ui/toast';

// Registra o service worker apenas em produção, para não interferir no dev.
export function PwaRegister() {
  const { mostrar } = useToast();
  const avisado = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    let pediuAtualizacao = false;
    const aoTrocarControle = () => {
      // Sempre recarrega quando o usuário pediu; antes o reload dependia de a
      // página já estar sob controle do worker, o que falhava na 1ª instalação.
      if (pediuAtualizacao) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', aoTrocarControle);

    const avisar = (worker: ServiceWorker | null) => {
      if (!worker || !navigator.serviceWorker.controller || avisado.current) return;

      const oferecer = () => {
        if (worker.state !== 'installed' || avisado.current) return;
        avisado.current = true;
        mostrar('Nova versão disponível.', 'info', {
          duracao: null,
          acao: {
            rotulo: 'Atualizar',
            onClick: () => {
              pediuAtualizacao = true;
              worker.postMessage({ tipo: 'ativar' });
              // Fallback: se o navegador não disparar controllerchange (por
              // exemplo, worker sem controle da página), recarrega mesmo assim.
              window.setTimeout(() => {
                if (pediuAtualizacao) window.location.reload();
              }, 1500);
            },
          },
        });
      };

      if (worker.state === 'installed') oferecer();
      else worker.addEventListener('statechange', oferecer);
    };

    let registro: ServiceWorkerRegistration | null = null;

    const registrar = async () => {
      try {
        registro = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
        registro.addEventListener('updatefound', () => avisar(registro?.installing ?? null));
        avisar(registro.waiting);
      } catch {
        // Sem PWA: o app continua funcionando normalmente no navegador.
      }
    };

    const verificar = () => {
      registro?.update().catch(() => {});
    };
    const aoVisibilidade = () => {
      if (document.visibilityState === 'visible') verificar();
    };

    if (document.readyState === 'complete') void registrar();
    else window.addEventListener('load', registrar, { once: true });

    window.addEventListener('focus', verificar);
    document.addEventListener('visibilitychange', aoVisibilidade);

    return () => {
      window.removeEventListener('focus', verificar);
      document.removeEventListener('visibilitychange', aoVisibilidade);
      navigator.serviceWorker.removeEventListener('controllerchange', aoTrocarControle);
    };
  }, [mostrar]);

  return null;
}
