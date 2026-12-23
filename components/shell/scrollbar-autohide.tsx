'use client';

import { useEffect } from 'react';

const WAIT_MS = 900;

/**
 * Mantém as barras de rolagem escondidas até que a área seja rolada.
 * O CSS reage ao atributo `data-scrolling="active"` no elemento rolado e só
 * esconde as barras quando `html[data-auto-scrollbar]` confirma que o observer
 * está ativo; sem JS o navegador mantém as barras nativas.
 */
export function AutoHideScrollbar() {
  useEffect(() => {
    const timers = new WeakMap<HTMLElement, number>();
    // Rastreia timers e elementos marcados para limpar tudo ao desmontar.
    const assetIds = new Set<number>();
    const checked = new Set<HTMLElement>();

    function clearAfter(element: HTMLElement) {
      const previous = timers.get(element);
      if (previous !== undefined) {
        window.clearTimeout(previous);
        assetIds.delete(previous);
      }
      const id = window.setTimeout(() => {
        delete element.dataset.scrolling;
        timers.delete(element);
        assetIds.delete(id);
        checked.delete(element);
      }, WAIT_MS);
      timers.set(element, id);
      assetIds.add(id);
    }

    function onScrolled(event: Event) {
      const target =
        event.target instanceof Document
          ? document.documentElement
          : event.target instanceof HTMLElement
            ? event.target
            : null;
      if (!target) return;
      // O ticker rola sozinho; o CSS já o exclui e não precisa do atributo.
      if (target.classList.contains('ticker-scroll')) return;
      if (target.dataset.scrolling !== 'active') target.dataset.scrolling = 'active';
      checked.add(target);
      clearAfter(target);
    }

    document.addEventListener('scroll', onScrolled, { passive: true, capture: true });
    // Só esconde as barras depois que o observer está de fato ativo.
    document.documentElement.dataset.autoScrollbar = 'active';
    return () => {
      document.removeEventListener('scroll', onScrolled, { capture: true });
      delete document.documentElement.dataset.autoScrollbar;
      for (const id of assetIds) window.clearTimeout(id);
      assetIds.clear();
      for (const element of checked) delete element.dataset.scrolling;
      checked.clear();
    };
  }, []);

  return null;
}
