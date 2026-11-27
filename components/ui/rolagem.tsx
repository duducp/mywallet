'use client';

import { useEffect } from 'react';

const ESPERA_MS = 900;

/**
 * Mantém as barras de rolagem escondidas até que a área seja rolada.
 * O CSS reage ao atributo `data-rolagem="ativa"` no elemento rolado.
 */
export function RolagemAutoOculta() {
  useEffect(() => {
    const timers = new WeakMap<HTMLElement, number>();

    function limparDepois(elemento: HTMLElement) {
      const anterior = timers.get(elemento);
      if (anterior) window.clearTimeout(anterior);
      timers.set(
        elemento,
        window.setTimeout(() => {
          delete elemento.dataset.rolagem;
          timers.delete(elemento);
        }, ESPERA_MS),
      );
    }

    function aoRolar(evento: Event) {
      const alvo =
        evento.target instanceof Document
          ? document.documentElement
          : evento.target instanceof HTMLElement
            ? evento.target
            : null;
      if (!alvo) return;
      alvo.dataset.rolagem = 'ativa';
      limparDepois(alvo);
    }

    document.addEventListener('scroll', aoRolar, { passive: true, capture: true });
    return () => document.removeEventListener('scroll', aoRolar, { capture: true });
  }, []);

  return null;
}
