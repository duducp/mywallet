'use client';

import { useEffect } from 'react';

const ESPERA_MS = 900;

/**
 * Mantém as barras de rolagem escondidas até que a área seja rolada.
 * O CSS reage ao atributo `data-rolagem="ativa"` no elemento rolado e só
 * esconde as barras quando `html[data-rolagem-auto]` confirma que o observer
 * está ativo; sem JS o navegador mantém as barras nativas.
 */
export function RolagemAutoOculta() {
  useEffect(() => {
    const timers = new WeakMap<HTMLElement, number>();
    // Rastreia timers e elementos marcados para limpar tudo ao desmontar.
    const idsAtivos = new Set<number>();
    const marcados = new Set<HTMLElement>();

    function limparDepois(elemento: HTMLElement) {
      const anterior = timers.get(elemento);
      if (anterior !== undefined) {
        window.clearTimeout(anterior);
        idsAtivos.delete(anterior);
      }
      const id = window.setTimeout(() => {
        delete elemento.dataset.rolagem;
        timers.delete(elemento);
        idsAtivos.delete(id);
        marcados.delete(elemento);
      }, ESPERA_MS);
      timers.set(elemento, id);
      idsAtivos.add(id);
    }

    function aoRolar(evento: Event) {
      const alvo =
        evento.target instanceof Document
          ? document.documentElement
          : evento.target instanceof HTMLElement
            ? evento.target
            : null;
      if (!alvo) return;
      // O ticker rola sozinho; o CSS já o exclui e não precisa do atributo.
      if (alvo.classList.contains('ticker-scroll')) return;
      if (alvo.dataset.rolagem !== 'ativa') alvo.dataset.rolagem = 'ativa';
      marcados.add(alvo);
      limparDepois(alvo);
    }

    document.addEventListener('scroll', aoRolar, { passive: true, capture: true });
    // Só esconde as barras depois que o observer está de fato ativo.
    document.documentElement.dataset.rolagemAuto = 'ativa';
    return () => {
      document.removeEventListener('scroll', aoRolar, { capture: true });
      delete document.documentElement.dataset.rolagemAuto;
      for (const id of idsAtivos) window.clearTimeout(id);
      idsAtivos.clear();
      for (const elemento of marcados) delete elemento.dataset.rolagem;
      marcados.clear();
    };
  }, []);

  return null;
}
