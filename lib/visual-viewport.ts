'use client';

import { useEffect, useState } from 'react';

// Acompanha o viewport visível. Com o teclado virtual aberto, `height` encolhe
// e `offsetTop` muda quando o usuário rola a página; overlays fixos precisam
// usar esses valores, senão o bottom sheet fica atrás do teclado.
type VisibleViewport = {
  height: number;
  offsetTop: number;
};

export function useVisualViewport(): VisibleViewport | null {
  const [viewport, setViewport] = useState<VisibleViewport | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const refresh = () => {
      if (vv.height <= 0) return;
      setViewport({ height: vv.height, offsetTop: vv.offsetTop });
    };
    refresh();
    vv.addEventListener('resize', refresh);
    vv.addEventListener('scroll', refresh);
    return () => {
      vv.removeEventListener('resize', refresh);
      vv.removeEventListener('scroll', refresh);
    };
  }, []);

  return viewport;
}
