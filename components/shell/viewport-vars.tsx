'use client';

import { useEffect } from 'react';

// Publica o viewport visível em variáveis CSS para os containers `fixed`
// (chat, overlays de tela secundária). Sem isso, no iOS o layout viewport
// continua atrás do teclado virtual.
export function ViewportVars() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    let focoTimer = 0;
    let resizeTimer = 0;

    const aplicar = () => {
      if (vv.height <= 0) return;
      const raiz = document.documentElement;
      raiz.style.setProperty('--vv-height', `${vv.height}px`);
      raiz.style.setProperty('--vv-top', `${vv.offsetTop}px`);
      // Diferença entre o layout e o viewport visível. Só conta como teclado
      // acima de um limite para não confundir com a barra de endereço do iOS.
      const sobra = window.innerHeight - vv.height - vv.offsetTop;
      const teclado = sobra > 120;
      raiz.style.setProperty('--vv-keyboard', `${teclado ? sobra : 0}px`);
      // O CSS esconde a barra fixa dos formulários enquanto a pessoa digita.
      if (teclado) raiz.dataset.keyboard = 'true';
      else delete raiz.dataset.keyboard;
    };

    // O overlay do formulário é a área que rola. Com o teclado aberto, o campo
    // focado no fim da tela ficaria atrás dele se o navegador não rolasse.
    const rolarCampo = () => {
      if (!window.matchMedia('(max-width: 1023px)').matches) return;
      const campo = document.activeElement;
      if (!(campo instanceof HTMLElement) || !campo.matches('input, textarea, select')) return;
      const area = campo.closest('.tela-app');
      if (!(area instanceof HTMLElement)) return;

      const campoBox = campo.getBoundingClientRect();
      const areaBox = area.getBoundingClientRect();
      const margem = 24;
      const visivel = campoBox.top >= areaBox.top + margem && campoBox.bottom <= areaBox.bottom - margem;
      if (visivel) return;

      const alvo = area.scrollTop + (campoBox.top - areaBox.top) - (area.clientHeight - campoBox.height) / 2;
      const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      area.scrollTo({ top: Math.max(0, alvo), behavior: reduzir ? 'auto' : 'smooth' });
    };

    const agendarRolagem = (atraso: number) => {
      window.clearTimeout(focoTimer);
      focoTimer = window.setTimeout(rolarCampo, atraso);
    };

    const aoFocar = (event: FocusEvent) => {
      const alvo = event.target;
      if (!(alvo instanceof HTMLElement) || !alvo.matches('input, textarea, select')) return;
      if (!alvo.closest('.tela-app')) return;
      // Espera o teclado terminar de encolher o viewport antes de rolar.
      agendarRolagem(350);
    };

    const aoRedimensionar = () => {
      aplicar();
      if (document.documentElement.dataset.keyboard) {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(rolarCampo, 180);
      }
    };

    aplicar();
    vv.addEventListener('resize', aoRedimensionar);
    vv.addEventListener('scroll', aplicar);
    window.addEventListener('orientationchange', aplicar);
    document.addEventListener('focusin', aoFocar);
    return () => {
      window.clearTimeout(focoTimer);
      window.clearTimeout(resizeTimer);
      vv.removeEventListener('resize', aoRedimensionar);
      vv.removeEventListener('scroll', aplicar);
      window.removeEventListener('orientationchange', aplicar);
      document.removeEventListener('focusin', aoFocar);
    };
  }, []);

  return null;
}
