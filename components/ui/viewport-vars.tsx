'use client';

import { useEffect } from 'react';

// Publica o viewport visível em variáveis CSS para os containers `fixed`
// (chat, overlays de tela secundária). Sem isso, no iOS o layout viewport
// continua atrás do teclado virtual.
export function ViewportVars() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const aplicar = () => {
      if (vv.height <= 0) return;
      const raiz = document.documentElement;
      raiz.style.setProperty('--vv-height', `${vv.height}px`);
      raiz.style.setProperty('--vv-top', `${vv.offsetTop}px`);
    };

    aplicar();
    vv.addEventListener('resize', aplicar);
    vv.addEventListener('scroll', aplicar);
    window.addEventListener('orientationchange', aplicar);
    return () => {
      vv.removeEventListener('resize', aplicar);
      vv.removeEventListener('scroll', aplicar);
      window.removeEventListener('orientationchange', aplicar);
    };
  }, []);

  return null;
}
