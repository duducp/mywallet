'use client';

import { useEffect } from 'react';

// Publica o viewport visível em variáveis CSS para os containers `fixed`
// (chat, overlays de tela secundária). Sem isso, no iOS o layout viewport
// continua atrás do teclado virtual.
export function ViewportVars() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    let focusTimer = 0;
    let resizeTimer = 0;

    const apply = () => {
      if (vv.height <= 0) return;
      const rootEl = document.documentElement;
      rootEl.style.setProperty('--vv-height', `${vv.height}px`);
      rootEl.style.setProperty('--vv-top', `${vv.offsetTop}px`);
      // Diferença entre o layout e o viewport visível. Só conta como teclado
      // acima de um limite para não confundir com a barra de endereço do iOS.
      const leftover = window.innerHeight - vv.height - vv.offsetTop;
      const keyboard = leftover > 120;
      rootEl.style.setProperty('--vv-keyboard', `${keyboard ? leftover : 0}px`);
      // O CSS esconde a barra fixa dos formulários enquanto a pessoa digita.
      if (keyboard) rootEl.dataset.keyboard = 'true';
      else delete rootEl.dataset.keyboard;
    };

    // O overlay do formulário é a área que rola. Com o teclado aberto, o campo
    // focado no fim da tela ficaria atrás dele se o navegador não rolasse.
    const scrollField = () => {
      if (!window.matchMedia('(max-width: 1023px)').matches) return;
      const field = document.activeElement;
      if (!(field instanceof HTMLElement) || !field.matches('input, textarea, select')) return;
      const area = field.closest('.app-screen');
      if (!(area instanceof HTMLElement)) return;

      const fieldBox = field.getBoundingClientRect();
      const areaBox = area.getBoundingClientRect();
      const margin = 24;
      const visible = fieldBox.top >= areaBox.top + margin && fieldBox.bottom <= areaBox.bottom - margin;
      if (visible) return;

      const target = area.scrollTop + (fieldBox.top - areaBox.top) - (area.clientHeight - fieldBox.height) / 2;
      const shrink = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      area.scrollTo({ top: Math.max(0, target), behavior: shrink ? 'auto' : 'smooth' });
    };

    const scheduleScroll = (delay: number) => {
      window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(scrollField, delay);
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches('input, textarea, select')) return;
      if (!target.closest('.app-screen')) return;
      // Espera o teclado terminar de encolher o viewport antes de rolar.
      scheduleScroll(350);
    };

    const onResize = () => {
      apply();
      if (document.documentElement.dataset.keyboard) {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(scrollField, 180);
      }
    };

    apply();
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', apply);
    window.addEventListener('orientationchange', apply);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(resizeTimer);
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', apply);
      window.removeEventListener('orientationchange', apply);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);

  return null;
}
