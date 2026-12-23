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

    const PENDENTE = 'mywallet:sw-atualizacao';
    const RETOMAR_MS = 60_000;

    const lerPedido = () => {
      try { return Number(window.sessionStorage.getItem(PENDENTE) ?? 0); } catch { return 0; }
    };
    const marcarPedido = () => {
      try { window.sessionStorage.setItem(PENDENTE, String(Date.now())); } catch { /* modo privado */ }
    };
    const limparPedido = () => {
      try { window.sessionStorage.removeItem(PENDENTE); } catch { /* modo privado */ }
    };

    let registro: ServiceWorkerRegistration | null = null;
    let pediuAtualizacao = false;

    const aoTrocarControle = () => {
      // Só recarrega quando foi um pedido nosso; a 1ª instalação também troca
      // de controlador e não deve recarregar a página.
      if (!pediuAtualizacao) return;
      limparPedido();
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', aoTrocarControle);

    // Pede a ativação e retoma uma vez se o worker continuar esperando. Nunca
    // recarrega no braço: recarregar sem ativar deixava o toast voltar em loop.
    const ativar = (alvo: ServiceWorker | null) => {
      if (!alvo) return;
      pediuAtualizacao = true;
      marcarPedido();
      alvo.postMessage({ tipo: 'ativar' });

      window.setTimeout(async () => {
        if (!pediuAtualizacao) return;
        const atual = await navigator.serviceWorker.getRegistration();
        if (atual?.waiting) atual.waiting.postMessage({ tipo: 'ativar' });
      }, 2000);
    };

    const tratarPendente = (registration: ServiceWorkerRegistration) => {
      const alvo = registration.waiting;
      if (!alvo || !navigator.serviceWorker.controller) return;

      // Um pedido recente que não concluiu: retoma a ativação sem repetir o toast.
      const pedidoEm = lerPedido();
      if (pedidoEm && Date.now() - pedidoEm < RETOMAR_MS) {
        ativar(alvo);
        return;
      }

      if (avisado.current) return;
      avisado.current = true;
      mostrar('Nova versão disponível.', 'info', {
        duracao: null,
        acao: {
          rotulo: 'Atualizar',
          onClick: () => ativar(registration.waiting ?? alvo),
        },
      });
    };

    const registrar = async () => {
      try {
        registro = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });

        registro.addEventListener('updatefound', () => {
          const novo = registro?.installing;
          if (!novo || !registro) return;
          const aoMudar = () => {
            if (novo.state !== 'installed') return;
            novo.removeEventListener('statechange', aoMudar);
            if (registro) tratarPendente(registro);
          };
          novo.addEventListener('statechange', aoMudar);
        });

        tratarPendente(registro);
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
